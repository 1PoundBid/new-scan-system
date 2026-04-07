/*
  # Create Lifetime Account for D.butlin26@gmail.com

  ## Overview
  This migration creates a special lifetime account setup for D.butlin26@gmail.com
  with unlimited access to all features, following the same pattern as the
  existing lifetime accounts (Neilsen4Tools and Hilton Hall).

  ## Changes Made

  ### 1. Organization Setup
  - Creates organization named "Bargain Depo"
  - Slug: "bargain-depo"
  - Marked as non-legacy organization
  - Timestamps initialized to current time

  ### 2. Link to Lifetime Subscription Plan
  - Uses existing "lifetime" subscription plan (no new plan creation needed)
  - Status: active
  - Billing cycle: yearly (effectively unlimited)
  - Period end: December 31, 2100 (99+ years)
  - No cancellation scheduled
  - Zero pricing (no billing required)

  ### 3. Usage Tracking Initialization
  - orders_scanned: 0 (monthly tracking)
  - items_tracked: 0 (monthly tracking)
  - api_calls: 0 (daily tracking)
  - All with unlimited limits (-1 values from plan)

  ### 4. Automatic User Assignment
  - Trigger function to detect D.butlin26@gmail.com email
  - Automatically assigns owner role on signup
  - Status set to active immediately
  - Fallback check for existing users

  ## Important Notes
  - This account has NO usage limits
  - No billing or payment required
  - Full access to all features permanently
  - User creates account at /signup with email: D.butlin26@gmail.com
  - After signup, automatic assignment to organization occurs
  - Independent from other organizations

  ## Features Included
  - Unlimited orders per month
  - Unlimited users
  - Unlimited data retention
  - Unlimited API calls per day
  - All Professional features
  - All Enterprise features
  - 24/7 priority support
  - Lifetime updates
  - VIP status
  - Early access to new features
*/

-- Create organization for Bargain Depo lifetime account
INSERT INTO organizations (name, slug, is_legacy, created_at, updated_at)
VALUES (
  'Bargain Depo',
  'bargain-depo',
  false,
  now(),
  now()
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  updated_at = now();

-- Assign Lifetime plan to the Bargain Depo organization
DO $$
DECLARE
  bargain_depo_org_id uuid;
  lifetime_plan_id uuid;
BEGIN
  -- Get organization ID
  SELECT id INTO bargain_depo_org_id FROM organizations WHERE slug = 'bargain-depo' LIMIT 1;

  -- Get lifetime plan ID
  SELECT id INTO lifetime_plan_id FROM subscription_plans WHERE slug = 'lifetime' LIMIT 1;

  -- Create or update subscription for the organization
  IF bargain_depo_org_id IS NOT NULL AND lifetime_plan_id IS NOT NULL THEN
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
      bargain_depo_org_id,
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

-- Initialize usage tracking for Bargain Depo Organization
DO $$
DECLARE
  bargain_depo_org_id uuid;
BEGIN
  SELECT id INTO bargain_depo_org_id FROM organizations WHERE slug = 'bargain-depo' LIMIT 1;

  IF bargain_depo_org_id IS NOT NULL THEN
    INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end)
    VALUES
      (bargain_depo_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (bargain_depo_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (bargain_depo_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day')
    ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;
  END IF;
END $$;

-- Create a trigger function to automatically add users with email 'D.butlin26@gmail.com' as owner
CREATE OR REPLACE FUNCTION add_bargain_depo_to_organization()
RETURNS TRIGGER AS $$
DECLARE
  bargain_depo_org_id uuid;
BEGIN
  -- Check if this is the D.butlin26@gmail.com email (case-insensitive)
  IF LOWER(NEW.email) = 'd.butlin26@gmail.com' THEN
    -- Get the organization ID
    SELECT id INTO bargain_depo_org_id FROM organizations WHERE slug = 'bargain-depo' LIMIT 1;

    -- Add user as owner if organization exists
    IF bargain_depo_org_id IS NOT NULL THEN
      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (bargain_depo_org_id, NEW.id, 'owner', 'active', now(), now())
      ON CONFLICT (org_id, user_id) DO UPDATE SET
        role = 'owner',
        status = 'active',
        joined_at = now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users table for Bargain Depo
DROP TRIGGER IF EXISTS on_auth_user_created_add_to_bargain_depo_org ON auth.users;
CREATE TRIGGER on_auth_user_created_add_to_bargain_depo_org
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION add_bargain_depo_to_organization();

-- Also check and add if user already exists
DO $$
DECLARE
  bargain_depo_user_id uuid;
  bargain_depo_org_id uuid;
BEGIN
  -- Try to find existing user (case-insensitive)
  SELECT id INTO bargain_depo_user_id FROM auth.users WHERE LOWER(email) = 'd.butlin26@gmail.com' LIMIT 1;

  -- Get the organization ID
  SELECT id INTO bargain_depo_org_id FROM organizations WHERE slug = 'bargain-depo' LIMIT 1;

  -- If both exist, link them
  IF bargain_depo_user_id IS NOT NULL AND bargain_depo_org_id IS NOT NULL THEN
    INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
    VALUES (bargain_depo_org_id, bargain_depo_user_id, 'owner', 'active', now(), now())
    ON CONFLICT (org_id, user_id) DO UPDATE SET
      role = 'owner',
      status = 'active',
      joined_at = now();
  END IF;
END $$;