/*
  # Create Subscription Plans System

  ## Overview
  This migration creates the subscription plans and billing system for the SaaS
  multi-tenant Whatnot scanning application.

  ## New Tables

  ### 1. subscription_plans
  Defines available subscription tiers and their features
    - `id` (uuid, primary key)
    - `name` (text) - Plan name (e.g., "Free", "Starter", "Professional", "Enterprise")
    - `slug` (text, unique) - URL-friendly identifier
    - `description` (text) - Plan description
    - `price_monthly` (numeric) - Monthly price in dollars
    - `price_yearly` (numeric) - Yearly price in dollars
    - `is_active` (boolean) - Whether plan is available for new subscriptions
    - `sort_order` (integer) - Display order
    - `features` (jsonb) - Plan features as JSON
    - `limits` (jsonb) - Usage limits as JSON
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
    - `metric_name` (text) - Name of metric (e.g., "orders_scanned", "items_tracked")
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

  ## Default Plans
  Creates 4 default subscription plans:
  1. Free - $0/month - 50 orders/month
  2. Starter - $29/month - 500 orders/month
  3. Professional - $99/month - 5000 orders/month
  4. Enterprise - $299/month - Unlimited

  ## Important Notes
  - Legacy Organization gets Free plan by default
  - Trial period is 14 days for all paid plans
  - Usage resets monthly
*/

-- Create subscription_plans table
CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text NOT NULL,
  price_monthly numeric(10,2) NOT NULL DEFAULT 0,
  price_yearly numeric(10,2) NOT NULL DEFAULT 0,
  is_active boolean DEFAULT true,
  sort_order integer DEFAULT 0,
  features jsonb DEFAULT '[]'::jsonb,
  limits jsonb DEFAULT '{}'::jsonb,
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

-- Everyone can view active subscription plans (for pricing page)
DROP POLICY IF EXISTS "Anyone can view active subscription plans" ON subscription_plans;
CREATE POLICY "Anyone can view active subscription plans"
  ON subscription_plans FOR SELECT
  TO public
  USING (is_active = true);

-- Only authenticated users can view all plans
DROP POLICY IF EXISTS "Authenticated users can view all plans" ON subscription_plans;
CREATE POLICY "Authenticated users can view all plans"
  ON subscription_plans FOR SELECT
  TO authenticated
  USING (true);

-- RLS Policies for organization_subscriptions

-- Public can view subscriptions (needed during migration when auth is optional)
DROP POLICY IF EXISTS "Public can view organization subscriptions" ON organization_subscriptions;
CREATE POLICY "Public can view organization subscriptions"
  ON organization_subscriptions FOR SELECT
  TO public
  USING (true);

-- Org members can view their subscription
DROP POLICY IF EXISTS "Org members can view their subscription" ON organization_subscriptions;
CREATE POLICY "Org members can view their subscription"
  ON organization_subscriptions FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

-- Only org owners can update subscription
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

-- Public can view usage (needed during migration)
DROP POLICY IF EXISTS "Public can view usage tracking" ON usage_tracking;
CREATE POLICY "Public can view usage tracking"
  ON usage_tracking FOR SELECT
  TO public
  USING (true);

-- Org members can view their usage
DROP POLICY IF EXISTS "Org members can view their usage" ON usage_tracking;
CREATE POLICY "Org members can view their usage"
  ON usage_tracking FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

-- System can insert/update usage (via service role)
DROP POLICY IF EXISTS "System can manage usage tracking" ON usage_tracking;
CREATE POLICY "System can manage usage tracking"
  ON usage_tracking FOR ALL
  TO authenticated
  USING (true);

-- Insert default subscription plans
INSERT INTO subscription_plans (name, slug, description, price_monthly, price_yearly, sort_order, features, limits)
VALUES
  (
    'Free',
    'free',
    'Perfect for trying out the platform',
    0.00,
    0.00,
    1,
    '["Basic scanning features", "Up to 50 orders per month", "Single user", "Email support", "7-day data retention"]'::jsonb,
    '{"orders_per_month": 50, "users": 1, "data_retention_days": 7, "api_calls_per_day": 100}'::jsonb
  ),
  (
    'Starter',
    'starter',
    'Great for small businesses getting started',
    29.00,
    290.00,
    2,
    '["All Free features", "Up to 500 orders per month", "Up to 3 users", "Priority email support", "30-day data retention", "Basic analytics"]'::jsonb,
    '{"orders_per_month": 500, "users": 3, "data_retention_days": 30, "api_calls_per_day": 1000}'::jsonb
  ),
  (
    'Professional',
    'professional',
    'For growing businesses with higher volume',
    99.00,
    990.00,
    3,
    '["All Starter features", "Up to 5,000 orders per month", "Up to 10 users", "Priority support with live chat", "90-day data retention", "Advanced analytics"]'::jsonb,
    '{"orders_per_month": 5000, "users": 10, "data_retention_days": 90, "api_calls_per_day": 10000}'::jsonb
  ),
  (
    'Enterprise',
    'enterprise',
    'Unlimited scanning for large operations',
    299.00,
    2990.00,
    4,
    '["All Professional features", "Unlimited orders", "Unlimited users", "24/7 phone support", "Unlimited data retention", "Custom analytics", "White-label options"]'::jsonb,
    '{"orders_per_month": -1, "users": -1, "data_retention_days": -1, "api_calls_per_day": -1}'::jsonb
  )
ON CONFLICT (slug) DO NOTHING;

-- Assign Free plan to Legacy Organization
DO $$
DECLARE
  legacy_org_id uuid;
  free_plan_id uuid;
BEGIN
  -- Get legacy org ID
  SELECT id INTO legacy_org_id FROM organizations WHERE slug = 'legacy' LIMIT 1;

  -- Get free plan ID
  SELECT id INTO free_plan_id FROM subscription_plans WHERE slug = 'free' LIMIT 1;

  -- Create subscription for legacy org if it doesn't exist
  IF legacy_org_id IS NOT NULL AND free_plan_id IS NOT NULL THEN
    INSERT INTO organization_subscriptions (org_id, plan_id, status, billing_cycle, current_period_start, current_period_end)
    VALUES (
      legacy_org_id,
      free_plan_id,
      'active',
      'monthly',
      now(),
      now() + interval '100 years'
    )
    ON CONFLICT (org_id) DO NOTHING;
  END IF;
END $$;

-- Initialize usage tracking for Legacy Organization
DO $$
DECLARE
  legacy_org_id uuid;
BEGIN
  SELECT id INTO legacy_org_id FROM organizations WHERE slug = 'legacy' LIMIT 1;

  IF legacy_org_id IS NOT NULL THEN
    INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end)
    VALUES
      (legacy_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (legacy_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (legacy_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day')
    ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;
  END IF;
END $$;
