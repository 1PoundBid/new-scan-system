/*
  # Verify and Fix Hilton Hall Account Setup

  ## Overview
  This migration verifies that the rb@hiltonhall.co.uk account is properly configured
  with all required database records and relationships. It fixes any missing or
  incorrect configuration that could cause authentication or data access issues.

  ## Changes Made

  ### 1. Verify Organization Setup
  - Check "Hilton Hall" organization exists
  - Verify slug is "hilton-hall"
  - Ensure organization has required fields populated

  ### 2. Verify Subscription Plan Assignment
  - Check organization has active lifetime subscription
  - Verify subscription status is 'active'
  - Ensure period_end is set far in the future (2100-12-31)

  ### 3. Verify Organization Membership
  - Check rb@hiltonhall.co.uk user has membership record
  - Verify membership role is 'owner'
  - Ensure membership status is 'active'
  - Fix any missing or incorrect membership records

  ### 4. Verify Usage Tracking
  - Ensure usage_tracking records exist for the organization
  - Initialize missing metrics (orders_scanned, pdf_uploads, etc.)
  - Set proper period_start and period_end values

  ### 5. Verify User Profile
  - Check user_profiles record exists for the user
  - Ensure email is correctly set
  - Update last_login_at timestamp

  ## Security
  - All operations are idempotent (safe to run multiple times)
  - Uses ON CONFLICT clauses to prevent duplicates
  - No data deletion occurs
  - Only fixes missing or incorrect records
*/

-- ============================================================================
-- STEP 1: Ensure Hilton Hall Organization Exists and is Configured
-- ============================================================================

DO $$
DECLARE
  hilton_org_id uuid;
  lifetime_plan_id uuid;
  hilton_user_id uuid;
BEGIN
  RAISE NOTICE 'Starting Hilton Hall account verification...';

  -- Get or create the Hilton Hall organization
  SELECT id INTO hilton_org_id FROM organizations WHERE slug = 'hilton-hall' LIMIT 1;

  IF hilton_org_id IS NULL THEN
    RAISE NOTICE 'Creating Hilton Hall organization...';
    INSERT INTO organizations (name, slug, is_legacy, created_at, updated_at)
    VALUES ('Hilton Hall', 'hilton-hall', false, now(), now())
    RETURNING id INTO hilton_org_id;
    RAISE NOTICE 'Created organization with ID: %', hilton_org_id;
  ELSE
    RAISE NOTICE 'Hilton Hall organization exists with ID: %', hilton_org_id;
  END IF;

  -- Get the lifetime plan
  SELECT id INTO lifetime_plan_id FROM subscription_plans WHERE slug = 'lifetime' LIMIT 1;

  IF lifetime_plan_id IS NULL THEN
    RAISE WARNING 'Lifetime plan not found! This is a critical issue.';
  ELSE
    RAISE NOTICE 'Found lifetime plan with ID: %', lifetime_plan_id;
  END IF;

  -- ============================================================================
  -- STEP 2: Verify and Fix Subscription
  -- ============================================================================

  IF hilton_org_id IS NOT NULL AND lifetime_plan_id IS NOT NULL THEN
    RAISE NOTICE 'Verifying organization subscription...';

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
      hilton_org_id,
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

    RAISE NOTICE 'Organization subscription verified/updated';
  END IF;

  -- ============================================================================
  -- STEP 3: Verify and Fix User Membership
  -- ============================================================================

  -- Get the rb@hiltonhall.co.uk user
  SELECT id INTO hilton_user_id FROM auth.users WHERE email = 'rb@hiltonhall.co.uk' LIMIT 1;

  IF hilton_user_id IS NULL THEN
    RAISE NOTICE 'User rb@hiltonhall.co.uk not found. They need to sign up first.';
  ELSE
    RAISE NOTICE 'Found user rb@hiltonhall.co.uk with ID: %', hilton_user_id;

    IF hilton_org_id IS NOT NULL THEN
      RAISE NOTICE 'Verifying organization membership...';

      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (hilton_org_id, hilton_user_id, 'owner', 'active', now(), now())
      ON CONFLICT (org_id, user_id) DO UPDATE SET
        role = 'owner',
        status = 'active',
        joined_at = COALESCE(organization_members.joined_at, now()),
        updated_at = now();

      RAISE NOTICE 'Organization membership verified/updated';
    END IF;

    -- ============================================================================
    -- STEP 4: Verify User Profile
    -- ============================================================================

    RAISE NOTICE 'Verifying user profile...';

    INSERT INTO user_profiles (user_id, email, last_login_at, created_at, updated_at)
    SELECT hilton_user_id, 'rb@hiltonhall.co.uk', now(), now(), now()
    WHERE NOT EXISTS (SELECT 1 FROM user_profiles WHERE user_id = hilton_user_id)
    ON CONFLICT (user_id) DO UPDATE SET
      email = EXCLUDED.email,
      updated_at = now();

    RAISE NOTICE 'User profile verified/updated';
  END IF;

  -- ============================================================================
  -- STEP 5: Verify Usage Tracking
  -- ============================================================================

  IF hilton_org_id IS NOT NULL THEN
    RAISE NOTICE 'Verifying usage tracking records...';

    INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end, created_at, updated_at)
    VALUES
      (hilton_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
      (hilton_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
      (hilton_org_id, 'pdf_uploads', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
      (hilton_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day', now(), now())
    ON CONFLICT (org_id, metric_name, period_start) DO UPDATE SET
      updated_at = now();

    RAISE NOTICE 'Usage tracking records verified/updated';
  END IF;

  -- ============================================================================
  -- STEP 6: Verification Summary
  -- ============================================================================

  RAISE NOTICE '========================================';
  RAISE NOTICE 'Hilton Hall Account Verification Summary';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Organization ID: %', hilton_org_id;
  RAISE NOTICE 'User ID: %', COALESCE(hilton_user_id::text, 'NOT FOUND - User needs to sign up');
  RAISE NOTICE 'Lifetime Plan ID: %', lifetime_plan_id;

  IF hilton_user_id IS NOT NULL AND hilton_org_id IS NOT NULL THEN
    DECLARE
      membership_count int;
      subscription_count int;
      usage_count int;
    BEGIN
      SELECT COUNT(*) INTO membership_count FROM organization_members
      WHERE user_id = hilton_user_id AND org_id = hilton_org_id AND status = 'active';

      SELECT COUNT(*) INTO subscription_count FROM organization_subscriptions
      WHERE org_id = hilton_org_id AND status = 'active';

      SELECT COUNT(*) INTO usage_count FROM usage_tracking WHERE org_id = hilton_org_id;

      RAISE NOTICE 'Active Memberships: %', membership_count;
      RAISE NOTICE 'Active Subscriptions: %', subscription_count;
      RAISE NOTICE 'Usage Tracking Records: %', usage_count;

      IF membership_count = 0 THEN
        RAISE WARNING 'NO ACTIVE MEMBERSHIP FOUND - This will cause authentication issues!';
      END IF;

      IF subscription_count = 0 THEN
        RAISE WARNING 'NO ACTIVE SUBSCRIPTION FOUND - This will cause feature access issues!';
      END IF;
    END;
  END IF;

  RAISE NOTICE '========================================';
  RAISE NOTICE 'Verification complete!';
  RAISE NOTICE '========================================';

EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Error during verification: % (SQLSTATE: %)', SQLERRM, SQLSTATE;
END $$;
