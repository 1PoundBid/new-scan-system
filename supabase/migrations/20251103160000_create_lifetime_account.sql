/*
  # Create Lifetime Account for neilsen4tools@hotmail.co.uk

  ## Overview
  This migration creates a special Lifetime subscription plan and sets up the
  account for neilsen4tools@hotmail.co.uk with unlimited access to all features.

  ## Changes Made

  ### 1. Create Lifetime Subscription Plan
  - Unlimited orders per month
  - Unlimited users
  - Unlimited data retention
  - Unlimited API calls per day
  - Special features indicating lifetime access
  - $0 pricing (no billing)

  ### 2. Create Organization for Lifetime Account
  - Organization name: "Neilsen4Tools"
  - Slug: "neilsen4tools"
  - Marked as non-legacy organization

  ### 3. Assign Lifetime Plan to Organization
  - Active status
  - Billing period set to year 2100 (effectively unlimited)
  - No cancellation or trial dates

  ## Important Notes
  - This account has NO usage limits
  - No billing or payment required
  - Full access to all features permanently
  - User will be created through Supabase Auth UI with email: neilsen4tools@hotmail.co.uk
  - After user signs up, they will be automatically assigned as owner of this organization
*/

-- Create Lifetime subscription plan
INSERT INTO subscription_plans (name, slug, description, price_monthly, price_yearly, sort_order, features, limits)
VALUES (
  'Lifetime',
  'lifetime',
  'Unlimited access to all features forever',
  0.00,
  0.00,
  10,
  '["Unlimited orders", "Unlimited users", "Unlimited data retention", "24/7 priority support", "All Professional features", "All Enterprise features", "Lifetime updates", "No billing ever", "VIP status", "Early access to new features"]'::jsonb,
  '{"orders_per_month": -1, "users": -1, "data_retention_days": -1, "api_calls_per_day": -1}'::jsonb
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  features = EXCLUDED.features,
  limits = EXCLUDED.limits,
  is_active = true;

-- Create organization for the lifetime account
INSERT INTO organizations (name, slug, is_legacy, created_at, updated_at)
VALUES (
  'Neilsen4Tools',
  'neilsen4tools',
  false,
  now(),
  now()
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  updated_at = now();

-- Assign Lifetime plan to the organization
DO $$
DECLARE
  neilsen_org_id uuid;
  lifetime_plan_id uuid;
BEGIN
  -- Get organization ID
  SELECT id INTO neilsen_org_id FROM organizations WHERE slug = 'neilsen4tools' LIMIT 1;

  -- Get lifetime plan ID
  SELECT id INTO lifetime_plan_id FROM subscription_plans WHERE slug = 'lifetime' LIMIT 1;

  -- Create or update subscription for the organization
  IF neilsen_org_id IS NOT NULL AND lifetime_plan_id IS NOT NULL THEN
    INSERT INTO organization_subscriptions (
      org_id,
      plan_id,
      status,
      billing_cycle,
      current_period_start,
      current_period_end,
      cancel_at_period_end,
      created_at,
      updated_at
    )
    VALUES (
      neilsen_org_id,
      lifetime_plan_id,
      'active',
      'yearly',
      now(),
      '2100-12-31 23:59:59'::timestamptz,
      false,
      now(),
      now()
    )
    ON CONFLICT (org_id) DO UPDATE SET
      plan_id = EXCLUDED.plan_id,
      status = 'active',
      current_period_end = '2100-12-31 23:59:59'::timestamptz,
      cancel_at_period_end = false,
      updated_at = now();
  END IF;
END $$;

-- Initialize usage tracking for Neilsen4Tools Organization
DO $$
DECLARE
  neilsen_org_id uuid;
BEGIN
  SELECT id INTO neilsen_org_id FROM organizations WHERE slug = 'neilsen4tools' LIMIT 1;

  IF neilsen_org_id IS NOT NULL THEN
    INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end)
    VALUES
      (neilsen_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (neilsen_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (neilsen_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day')
    ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;
  END IF;
END $$;

-- Create a trigger function to automatically add users with email 'neilsen4tools@hotmail.co.uk' as owner
CREATE OR REPLACE FUNCTION add_neilsen_to_organization()
RETURNS TRIGGER AS $$
DECLARE
  neilsen_org_id uuid;
BEGIN
  -- Check if this is the neilsen4tools email
  IF NEW.email = 'neilsen4tools@hotmail.co.uk' THEN
    -- Get the organization ID
    SELECT id INTO neilsen_org_id FROM organizations WHERE slug = 'neilsen4tools' LIMIT 1;

    -- Add user as owner if organization exists
    IF neilsen_org_id IS NOT NULL THEN
      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (neilsen_org_id, NEW.id, 'owner', 'active', now(), now())
      ON CONFLICT (org_id, user_id) DO UPDATE SET
        role = 'owner',
        status = 'active',
        joined_at = now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users table
DROP TRIGGER IF EXISTS on_auth_user_created_add_to_neilsen_org ON auth.users;
CREATE TRIGGER on_auth_user_created_add_to_neilsen_org
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION add_neilsen_to_organization();

-- Also check and add if user already exists
DO $$
DECLARE
  neilsen_user_id uuid;
  neilsen_org_id uuid;
BEGIN
  -- Try to find existing user
  SELECT id INTO neilsen_user_id FROM auth.users WHERE email = 'neilsen4tools@hotmail.co.uk' LIMIT 1;

  -- Get the organization ID
  SELECT id INTO neilsen_org_id FROM organizations WHERE slug = 'neilsen4tools' LIMIT 1;

  -- If both exist, link them
  IF neilsen_user_id IS NOT NULL AND neilsen_org_id IS NOT NULL THEN
    INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
    VALUES (neilsen_org_id, neilsen_user_id, 'owner', 'active', now(), now())
    ON CONFLICT (org_id, user_id) DO UPDATE SET
      role = 'owner',
      status = 'active',
      joined_at = now();
  END IF;
END $$;
