/*
  # Create Lifetime Account for dlg_07999535899@hotmail.com

  ## Overview
  This migration creates a special lifetime account setup for dlg_07999535899@hotmail.com
  with unlimited access to all features, following the same pattern as the
  existing lifetime accounts.

  ## Changes Made

  ### 1. Organization Setup
  - Creates organization named "DLG Organization"
  - Slug: "dlg-org"
  - Marked as non-legacy organization
  - Timestamps initialized to current time

  ### 2. Link to Lifetime Subscription Plan
  - Uses existing "lifetime" subscription plan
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
  - Trigger function to detect dlg_07999535899@hotmail.com email
  - Automatically assigns owner role on signup
  - Status set to active immediately
  - Fallback check for existing users

  ## Important Notes
  - This account has NO usage limits
  - No billing or payment required
  - Full access to all features permanently
  - User creates account at /signup with email: dlg_07999535899@hotmail.com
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

-- Create organization for DLG lifetime account
INSERT INTO organizations (name, slug, is_legacy, created_at, updated_at)
VALUES (
  'DLG Organization',
  'dlg-org',
  false,
  now(),
  now()
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  updated_at = now();

-- Assign Lifetime plan to the DLG organization
DO $$
DECLARE
  dlg_org_id uuid;
  lifetime_plan_id uuid;
BEGIN
  -- Get organization ID
  SELECT id INTO dlg_org_id FROM organizations WHERE slug = 'dlg-org' LIMIT 1;

  -- Get lifetime plan ID
  SELECT id INTO lifetime_plan_id FROM subscription_plans WHERE slug = 'lifetime' LIMIT 1;

  -- Create or update subscription for the organization
  IF dlg_org_id IS NOT NULL AND lifetime_plan_id IS NOT NULL THEN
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
      dlg_org_id,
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

-- Create a trigger function to automatically add users with email 'dlg_07999535899@hotmail.com' as owner
CREATE OR REPLACE FUNCTION add_dlg_to_organization()
RETURNS TRIGGER AS $$
DECLARE
  dlg_org_id uuid;
BEGIN
  -- Check if this is the dlg_07999535899@hotmail.com email (case-insensitive)
  IF LOWER(NEW.email) = 'dlg_07999535899@hotmail.com' THEN
    -- Get the organization ID
    SELECT id INTO dlg_org_id FROM organizations WHERE slug = 'dlg-org' LIMIT 1;

    -- Add user as owner if organization exists
    IF dlg_org_id IS NOT NULL THEN
      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (dlg_org_id, NEW.id, 'owner', 'active', now(), now())
      ON CONFLICT (org_id, user_id) DO UPDATE SET
        role = 'owner',
        status = 'active',
        joined_at = now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users table for DLG
DROP TRIGGER IF EXISTS on_auth_user_created_add_to_dlg_org ON auth.users;
CREATE TRIGGER on_auth_user_created_add_to_dlg_org
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION add_dlg_to_organization();

-- Also check and add if user already exists
DO $$
DECLARE
  dlg_user_id uuid;
  dlg_org_id uuid;
BEGIN
  -- Try to find existing user (case-insensitive)
  SELECT id INTO dlg_user_id FROM auth.users WHERE LOWER(email) = 'dlg_07999535899@hotmail.com' LIMIT 1;

  -- Get the organization ID
  SELECT id INTO dlg_org_id FROM organizations WHERE slug = 'dlg-org' LIMIT 1;

  -- If both exist, link them
  IF dlg_user_id IS NOT NULL AND dlg_org_id IS NOT NULL THEN
    INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
    VALUES (dlg_org_id, dlg_user_id, 'owner', 'active', now(), now())
    ON CONFLICT (org_id, user_id) DO UPDATE SET
      role = 'owner',
      status = 'active',
      joined_at = now();
  END IF;
END $$;
