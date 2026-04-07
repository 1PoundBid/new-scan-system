/*
  # Fix Authentication System - Unified Approach

  ## Overview
  This migration completely rebuilds the authentication system with a single,
  clean trigger that handles all signup scenarios without conflicts.

  ## Problem Being Fixed
  - Multiple conflicting triggers causing "Database error saving new user"
  - Special email accounts (neilsen4tools, hiltonhall) not being handled correctly
  - Missing organizations and lifetime plan for special accounts
  - Complex trigger logic with exclusions causing gaps

  ## Solution
  1. Drop all existing conflicting triggers
  2. Create required organizations and lifetime plan
  3. Create ONE unified trigger that handles:
     - Special owner emails → assign to pre-existing organization
     - Regular emails → create new organization with chosen plan
     - All cases → create user profile and initialize tracking

  ## Changes Made

  ### 1. Cleanup - Drop Conflicting Triggers
  Removes all existing auth triggers that cause conflicts

  ### 2. Create Lifetime Subscription Plan
  - Unlimited everything (all limits set to -1)
  - Active status, no billing

  ### 3. Create Special Organizations
  - Neilsen4Tools and Hilton Hall organizations
  - Both assigned to lifetime plan

  ### 4. Unified Signup Trigger Function
  Single function that handles ALL signup logic with comprehensive error handling

  ## Security
  - Function uses SECURITY DEFINER to bypass RLS during provisioning
  - Only triggers on INSERT (new signups)
  - Creates isolation between organizations
*/

-- ============================================================================
-- STEP 1: Drop All Conflicting Triggers and Functions
-- ============================================================================

DROP TRIGGER IF EXISTS auto_create_org_on_signup ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_login ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created_add_to_hiltonhall_org ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created_add_to_neilsen4tools_org ON auth.users;

DROP FUNCTION IF EXISTS auto_create_organization_on_signup() CASCADE;
DROP FUNCTION IF EXISTS create_user_profile() CASCADE;
DROP FUNCTION IF EXISTS update_user_last_login() CASCADE;
DROP FUNCTION IF EXISTS add_hiltonhall_to_organization() CASCADE;
DROP FUNCTION IF EXISTS add_neilsen4tools_to_organization() CASCADE;

-- ============================================================================
-- STEP 2: Create Lifetime Subscription Plan
-- ============================================================================

INSERT INTO subscription_plans (
  name,
  slug,
  description,
  price_monthly,
  price_yearly,
  is_active,
  sort_order,
  features,
  limits
)
VALUES (
  'Lifetime',
  'lifetime',
  'Unlimited lifetime access for special owner accounts',
  0.00,
  0.00,
  true,
  999,
  jsonb_build_array(
    'Unlimited orders per month',
    'Unlimited users',
    'Unlimited data retention',
    'Unlimited API calls',
    'Unlimited PDF uploads',
    'All Professional features',
    'All Enterprise features',
    '24/7 Priority support',
    'Lifetime updates',
    'VIP status',
    'Early access to new features'
  ),
  jsonb_build_object(
    'orders_per_month', -1,
    'users', -1,
    'data_retention_days', -1,
    'api_calls_per_day', -1,
    'pdf_uploads_per_month', -1
  )
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  features = EXCLUDED.features,
  limits = EXCLUDED.limits,
  is_active = true,
  updated_at = now();

-- ============================================================================
-- STEP 3: Create Special Organizations
-- ============================================================================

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

INSERT INTO organizations (name, slug, is_legacy, created_at, updated_at)
VALUES (
  'Hilton Hall',
  'hilton-hall',
  false,
  now(),
  now()
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  updated_at = now();

-- Assign lifetime plan to both organizations
DO $$
DECLARE
  neilsen_org_id uuid;
  hilton_org_id uuid;
  lifetime_plan_id uuid;
BEGIN
  SELECT id INTO neilsen_org_id FROM organizations WHERE slug = 'neilsen4tools' LIMIT 1;
  SELECT id INTO hilton_org_id FROM organizations WHERE slug = 'hilton-hall' LIMIT 1;
  SELECT id INTO lifetime_plan_id FROM subscription_plans WHERE slug = 'lifetime' LIMIT 1;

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
      updated_at = now();
  END IF;

  IF hilton_org_id IS NOT NULL AND lifetime_plan_id IS NOT NULL THEN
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
      updated_at = now();
  END IF;

  IF neilsen_org_id IS NOT NULL THEN
    INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end)
    VALUES
      (neilsen_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (neilsen_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (neilsen_org_id, 'pdf_uploads', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (neilsen_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day')
    ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;
  END IF;

  IF hilton_org_id IS NOT NULL THEN
    INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end)
    VALUES
      (hilton_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (hilton_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (hilton_org_id, 'pdf_uploads', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
      (hilton_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day')
    ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;
  END IF;
END $$;

-- ============================================================================
-- STEP 4: Create Unified Signup Trigger Function
-- ============================================================================

CREATE OR REPLACE FUNCTION unified_user_signup_handler()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_org_id uuid;
  target_plan_id uuid;
  selected_plan_slug text;
  new_org_slug text;
  new_org_name text;
  email_prefix text;
  is_special_account boolean;
BEGIN
  IF TG_OP != 'INSERT' THEN
    RETURN NEW;
  END IF;

  BEGIN
    RAISE NOTICE 'Processing signup for email: %', NEW.email;

    -- Create user profile
    INSERT INTO public.user_profiles (user_id, email, full_name, last_login_at)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
      now()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      last_login_at = now();

    RAISE NOTICE 'Created user profile for: %', NEW.email;

    -- Check if special owner account
    is_special_account := NEW.email IN ('neilsen4tools@hotmail.co.uk', 'rb@hiltonhall.co.uk');

    IF is_special_account THEN
      RAISE NOTICE 'Special account detected: %', NEW.email;

      IF NEW.email = 'neilsen4tools@hotmail.co.uk' THEN
        SELECT id INTO target_org_id FROM organizations WHERE slug = 'neilsen4tools' LIMIT 1;
      ELSIF NEW.email = 'rb@hiltonhall.co.uk' THEN
        SELECT id INTO target_org_id FROM organizations WHERE slug = 'hilton-hall' LIMIT 1;
      END IF;

      IF target_org_id IS NULL THEN
        RAISE WARNING 'Special organization not found for email: %', NEW.email;
        RETURN NEW;
      END IF;

      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (target_org_id, NEW.id, 'owner', 'active', now(), now())
      ON CONFLICT (org_id, user_id) DO UPDATE SET
        role = 'owner',
        status = 'active',
        joined_at = now();

      RAISE NOTICE 'Added % as owner of organization %', NEW.email, target_org_id;

    ELSE
      RAISE NOTICE 'Regular account detected: %', NEW.email;

      selected_plan_slug := COALESCE(NEW.raw_user_meta_data->>'selected_plan', 'free');
      RAISE NOTICE 'Selected plan: %', selected_plan_slug;

      SELECT id INTO target_plan_id 
      FROM subscription_plans 
      WHERE slug = selected_plan_slug 
      LIMIT 1;

      IF target_plan_id IS NULL THEN
        RAISE WARNING 'Plan % not found, falling back to free plan', selected_plan_slug;
        SELECT id INTO target_plan_id FROM subscription_plans WHERE slug = 'free' LIMIT 1;
        selected_plan_slug := 'free';
      END IF;

      email_prefix := split_part(NEW.email, '@', 1);
      new_org_name := initcap(replace(email_prefix, '.', ' ')) || '''s Organization';
      new_org_slug := lower(email_prefix || '-' || substring(gen_random_uuid()::text, 1, 8));

      INSERT INTO organizations (name, slug, owner_id, created_at, updated_at)
      VALUES (new_org_name, new_org_slug, NEW.id, now(), now())
      RETURNING id INTO target_org_id;

      RAISE NOTICE 'Created organization % for user %', target_org_id, NEW.email;

      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (target_org_id, NEW.id, 'owner', 'active', now(), now());

      IF target_plan_id IS NOT NULL THEN
        INSERT INTO organization_subscriptions (
          org_id, plan_id, status, billing_cycle,
          current_period_start, current_period_end,
          trial_start, trial_end, cancel_at_period_end,
          created_at, updated_at
        )
        VALUES (
          target_org_id, target_plan_id,
          CASE WHEN selected_plan_slug = 'free' THEN 'active' ELSE 'trialing' END,
          'monthly', now(), now() + interval '1 month',
          CASE WHEN selected_plan_slug = 'free' THEN NULL ELSE now() END,
          CASE WHEN selected_plan_slug = 'free' THEN NULL ELSE now() + interval '14 days' END,
          false, now(), now()
        );
      END IF;

      INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end, created_at, updated_at)
      VALUES
        (target_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'pdf_uploads', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day', now(), now())
      ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;
    END IF;

    RAISE NOTICE 'Signup completed for: %', NEW.email;

  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Error during signup for %: % (SQLSTATE: %)', NEW.email, SQLERRM, SQLSTATE;
  END;

  RETURN NEW;
END;
$$;

CREATE TRIGGER unified_signup_trigger
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION unified_user_signup_handler();

GRANT EXECUTE ON FUNCTION unified_user_signup_handler() TO postgres, service_role;

-- ============================================================================
-- STEP 5: Create Helper Function for Login Updates
-- ============================================================================

CREATE OR REPLACE FUNCTION update_last_login_timestamp()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.last_sign_in_at IS DISTINCT FROM NEW.last_sign_in_at THEN
    UPDATE public.user_profiles
    SET last_login_at = NEW.last_sign_in_at
    WHERE user_id = NEW.id;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Error updating last login for %: %', NEW.email, SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_login_timestamp ON auth.users;
CREATE TRIGGER update_login_timestamp
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  WHEN (OLD.last_sign_in_at IS DISTINCT FROM NEW.last_sign_in_at)
  EXECUTE FUNCTION update_last_login_timestamp();

GRANT EXECUTE ON FUNCTION update_last_login_timestamp() TO postgres, service_role;
