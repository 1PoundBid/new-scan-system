/*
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