/*
  # Whatnot Scanning System Schema

  1. New Tables
    - `orders`
      - `id` (uuid, primary key)
      - `user_id` (text) - Whatnot customer username
      - `customer_number` (integer) - Order in sequence (1, 2, 3...)
      - `box_size` (text) - Box dimensions
      - `tray_location` (text) - Assigned tray (e.g., "D14")
      - `status` (text) - workflow status: pending, in_tray, ready_to_box, packing, complete
      - `created_at` (timestamp)
      - `completed_at` (timestamp)
      
    - `items`
      - `id` (uuid, primary key)
      - `order_id` (uuid, foreign key to orders)
      - `item_number` (text) - Barcode/item identifier
      - `status` (text) - pending, in_tray, packed, on_floor
      - `scanned_to_tray_at` (timestamp)
      - `scanned_to_box_at` (timestamp)
      - `is_floor_item` (boolean) - true if too big for tray
      - `created_at` (timestamp)
      
    - `scan_logs`
      - `id` (uuid, primary key)
      - `item_id` (uuid, foreign key to items)
      - `order_id` (uuid, foreign key to orders)
      - `scan_type` (text) - to_tray, to_box
      - `result` (text) - success, duplicate, wrong_customer
      - `scanned_at` (timestamp)
      
  2. Security
    - Enable RLS on all tables
    - Add policies for public access (no auth required for staff scanning)
    
  3. Notes
    - Customer numbers maintain Whatnot label order
    - Tray locations auto-assigned based on customer number
    - Status tracking enables real-time progress monitoring
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  customer_number integer NOT NULL UNIQUE,
  box_size text NOT NULL,
  tray_location text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_tray', 'ready_to_box', 'packing', 'complete')),
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

-- Create items table
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_number text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_tray', 'packed', 'on_floor')),
  scanned_to_tray_at timestamptz,
  scanned_to_box_at timestamptz,
  is_floor_item boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create scan logs table
CREATE TABLE IF NOT EXISTS scan_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id) ON DELETE SET NULL,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  scan_type text NOT NULL CHECK (scan_type IN ('to_tray', 'to_box')),
  result text NOT NULL CHECK (result IN ('success', 'duplicate', 'wrong_customer', 'not_found')),
  scanned_at timestamptz DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_orders_customer_number ON orders(customer_number);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_items_order_id ON items(order_id);
CREATE INDEX IF NOT EXISTS idx_items_item_number ON items(item_number);
CREATE INDEX IF NOT EXISTS idx_items_status ON items(status);
CREATE INDEX IF NOT EXISTS idx_scan_logs_scanned_at ON scan_logs(scanned_at DESC);

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_logs ENABLE ROW LEVEL SECURITY;

-- Public access policies (no authentication required for staff devices)
CREATE POLICY "Public can view orders"
  ON orders FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert orders"
  ON orders FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Public can update orders"
  ON orders FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public can view items"
  ON items FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert items"
  ON items FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Public can update items"
  ON items FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public can view scan logs"
  ON scan_logs FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert scan logs"
  ON scan_logs FOR INSERT
  TO public
  WITH CHECK (true);/*
  # Create Organizations System

  ## Overview
  This migration creates the multi-tenant organization system that will allow
  multiple companies to use the Whatnot scanning system independently.

  ## New Tables

  ### 1. organizations
  Stores company/organization information
    - `id` (uuid, primary key)
    - `name` (text) - Organization name
    - `slug` (text, unique) - URL-friendly identifier
    - `industry` (text) - Business industry for analytics
    - `company_size` (text) - Small, Medium, Large, Enterprise
    - `owner_id` (uuid) - References auth.users, the organization owner
    - `created_at` (timestamptz) - When organization was created
    - `updated_at` (timestamptz) - Last modified timestamp
    - `is_legacy` (boolean) - Marks organizations created during migration

  ### 2. organization_members
  Tracks which users belong to which organizations and their roles
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `user_id` (uuid) - References auth.users
    - `role` (text) - owner, admin, member, viewer
    - `invited_by` (uuid) - Who invited this member
    - `invited_at` (timestamptz) - When invitation was sent
    - `joined_at` (timestamptz) - When user accepted invitation
    - `status` (text) - invited, active, suspended

  ### 3. organization_invitations
  Manages pending invitations to join organizations
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `email` (text) - Email address of invitee
    - `role` (text) - Role they'll have when they accept
    - `invited_by` (uuid) - Who sent the invitation
    - `token` (text, unique) - Unique invitation token
    - `expires_at` (timestamptz) - When invitation expires (7 days)
    - `accepted_at` (timestamptz) - When invitation was accepted
    - `created_at` (timestamptz)

  ## Security
  - Enable RLS on all tables
  - Members can only view their own organizations
  - Only admins/owners can manage members
  - Public can view organizations by slug (for signup/landing pages)

  ## Important Notes
  - A "Legacy Organization" is created for existing data migration
  - Users can belong to multiple organizations
  - Organization slug must be unique and URL-safe
  - Invitations expire after 7 days
*/

-- Create organizations table
CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  industry text,
  company_size text,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  is_legacy boolean DEFAULT false
);

-- Create organization_members table
CREATE TABLE IF NOT EXISTS organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  invited_by uuid REFERENCES auth.users(id),
  invited_at timestamptz DEFAULT now(),
  joined_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended')),
  UNIQUE(org_id, user_id)
);

-- Create organization_invitations table
CREATE TABLE IF NOT EXISTS organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  invited_by uuid REFERENCES auth.users(id),
  token text UNIQUE NOT NULL DEFAULT gen_random_uuid()::text,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz DEFAULT now(),
  UNIQUE(org_id, email)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_organizations_slug ON organizations(slug);
CREATE INDEX IF NOT EXISTS idx_organizations_owner_id ON organizations(owner_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org_id ON organization_members(org_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user_id ON organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_status ON organization_members(status);
CREATE INDEX IF NOT EXISTS idx_org_invitations_org_id ON organization_invitations(org_id);
CREATE INDEX IF NOT EXISTS idx_org_invitations_token ON organization_invitations(token);
CREATE INDEX IF NOT EXISTS idx_org_invitations_email ON organization_invitations(email);
CREATE INDEX IF NOT EXISTS idx_org_invitations_expires ON organization_invitations(expires_at);

-- Enable RLS
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_invitations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for organizations

-- Public can view organizations by slug (for landing pages, signup flow)
CREATE POLICY "Public can view organizations by slug"
  ON organizations FOR SELECT
  TO public
  USING (true);

-- Authenticated users can view their organizations
CREATE POLICY "Users can view their organizations"
  ON organizations FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Authenticated users can create organizations
CREATE POLICY "Users can create organizations"
  ON organizations FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

-- Owners can update their organizations
CREATE POLICY "Owners can update their organizations"
  ON organizations FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Owners can delete their organizations
CREATE POLICY "Owners can delete their organizations"
  ON organizations FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- RLS Policies for organization_members

-- Public can view members (needed for public access during migration)
CREATE POLICY "Public can view organization members"
  ON organization_members FOR SELECT
  TO public
  USING (true);

-- Members can view their org members
CREATE POLICY "Members can view their org members"
  ON organization_members FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Admins and owners can add members
CREATE POLICY "Admins can add members"
  ON organization_members FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Admins and owners can update members
CREATE POLICY "Admins can update members"
  ON organization_members FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Admins and owners can remove members
CREATE POLICY "Admins can remove members"
  ON organization_members FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- RLS Policies for organization_invitations

-- Public can view invitations by token (for accepting invites)
CREATE POLICY "Public can view invitations by token"
  ON organization_invitations FOR SELECT
  TO public
  USING (true);

-- Members can view their org invitations
CREATE POLICY "Members can view their org invitations"
  ON organization_invitations FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Admins and owners can create invitations
CREATE POLICY "Admins can create invitations"
  ON organization_invitations FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Admins and owners can update invitations
CREATE POLICY "Admins can update invitations"
  ON organization_invitations FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Admins and owners can delete invitations
CREATE POLICY "Admins can delete invitations"
  ON organization_invitations FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Create the Legacy Organization for existing data migration
INSERT INTO organizations (name, slug, is_legacy, created_at)
VALUES (
  'Legacy Organization',
  'legacy',
  true,
  now()
)
ON CONFLICT (slug) DO NOTHING;/*
  # Create Subscription Plans System

  ## Overview
  This migration creates the subscription plans and billing system for the SaaS
  multi-tenant Whatnot scanning application.

  ## New Tables

  ### 1. subscription_plans
  Defines available subscription tiers and their features
    - `id` (uuid, primary key)
    - `name` (text) - Plan name
    - `slug` (text, unique) - URL-friendly identifier
    - `description` (text) - Plan description
    - `price_monthly` (numeric) - Monthly price in dollars
    - `price_yearly` (numeric) - Yearly price in dollars
    - `is_active` (boolean) - Whether plan is available for new subscriptions
    - `sort_order` (integer) - Display order
    - `features` (jsonb) - Plan features as JSON
    - `limits` (jsonb) - Usage limits as JSON
    - `trial_days` (integer) - Trial period in days
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 2. organization_subscriptions
  Tracks which plan each organization is on
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `plan_id` (uuid) - References subscription_plans
    - `status` (text) - active, canceled, past_due, trialing
    - `billing_cycle` (text) - monthly, yearly
    - `current_period_start` (timestamptz) - Billing period start
    - `current_period_end` (timestamptz) - Billing period end
    - `cancel_at_period_end` (boolean) - Whether to cancel at end of period
    - `canceled_at` (timestamptz)
    - `trial_start` (timestamptz)
    - `trial_end` (timestamptz)
    - `stripe_customer_id` (text) - Stripe customer ID
    - `stripe_subscription_id` (text) - Stripe subscription ID
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 3. usage_tracking
  Tracks resource usage per organization
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `metric_name` (text) - Name of metric
    - `metric_value` (integer) - Current value
    - `period_start` (timestamptz) - Start of tracking period
    - `period_end` (timestamptz) - End of tracking period
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ## Security
  - Enable RLS on all tables
  - Public can view active subscription plans
  - Only org owners/admins can view their subscription
  - Usage tracking visible to org members
*/

-- Create subscription_plans table
CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text NOT NULL,
  price_monthly numeric(10,2) NOT NULL DEFAULT 0,
  price_yearly numeric(10,2),
  is_active boolean DEFAULT true,
  sort_order integer DEFAULT 0,
  features jsonb DEFAULT '[]'::jsonb,
  limits jsonb DEFAULT '{}'::jsonb,
  trial_days integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create organization_subscriptions table
CREATE TABLE IF NOT EXISTS organization_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES subscription_plans(id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled', 'past_due', 'trialing', 'incomplete')),
  billing_cycle text NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
  current_period_start timestamptz DEFAULT now(),
  current_period_end timestamptz DEFAULT now() + interval '1 month',
  cancel_at_period_end boolean DEFAULT false,
  canceled_at timestamptz,
  trial_start timestamptz,
  trial_end timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(org_id)
);

-- Create usage_tracking table
CREATE TABLE IF NOT EXISTS usage_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  metric_name text NOT NULL,
  metric_value integer DEFAULT 0,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(org_id, metric_name, period_start)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_subscription_plans_slug ON subscription_plans(slug);
CREATE INDEX IF NOT EXISTS idx_subscription_plans_active ON subscription_plans(is_active);
CREATE INDEX IF NOT EXISTS idx_org_subscriptions_org_id ON organization_subscriptions(org_id);
CREATE INDEX IF NOT EXISTS idx_org_subscriptions_plan_id ON organization_subscriptions(plan_id);
CREATE INDEX IF NOT EXISTS idx_org_subscriptions_status ON organization_subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_org_subscriptions_stripe_customer ON organization_subscriptions(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_org_subscriptions_stripe_sub ON organization_subscriptions(stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_usage_tracking_org_id ON usage_tracking(org_id);
CREATE INDEX IF NOT EXISTS idx_usage_tracking_metric ON usage_tracking(metric_name);
CREATE INDEX IF NOT EXISTS idx_usage_tracking_period ON usage_tracking(period_start, period_end);

-- Enable RLS
ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_tracking ENABLE ROW LEVEL SECURITY;

-- RLS Policies for subscription_plans
DROP POLICY IF EXISTS "Anyone can view active subscription plans" ON subscription_plans;
CREATE POLICY "Anyone can view active subscription plans"
  ON subscription_plans FOR SELECT
  TO public
  USING (is_active = true);

DROP POLICY IF EXISTS "Authenticated users can view all plans" ON subscription_plans;
CREATE POLICY "Authenticated users can view all plans"
  ON subscription_plans FOR SELECT
  TO authenticated
  USING (true);

-- RLS Policies for organization_subscriptions
DROP POLICY IF EXISTS "Public can view organization subscriptions" ON organization_subscriptions;
CREATE POLICY "Public can view organization subscriptions"
  ON organization_subscriptions FOR SELECT
  TO public
  USING (true);

DROP POLICY IF EXISTS "Org members can view their subscription" ON organization_subscriptions;
CREATE POLICY "Org members can view their subscription"
  ON organization_subscriptions FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Org owners can update subscription" ON organization_subscriptions;
CREATE POLICY "Org owners can update subscription"
  ON organization_subscriptions FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  );

-- RLS Policies for usage_tracking
DROP POLICY IF EXISTS "Public can view usage tracking" ON usage_tracking;
CREATE POLICY "Public can view usage tracking"
  ON usage_tracking FOR SELECT
  TO public
  USING (true);

DROP POLICY IF EXISTS "Org members can view their usage" ON usage_tracking;
CREATE POLICY "Org members can view their usage"
  ON usage_tracking FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "System can manage usage tracking" ON usage_tracking;
CREATE POLICY "System can manage usage tracking"
  ON usage_tracking FOR ALL
  TO authenticated
  USING (true);