/*
  # Fix Duplicate Auth Triggers

  ## Overview
  Consolidates all user signup logic into a single trigger to prevent conflicts.

  ## Problem
  Multiple triggers on auth.users were causing transaction conflicts:
  - on_auth_user_created_complete (handle_user_signup)
  - on_auth_user_created_email_prefs (create_default_email_preferences)
  - unified_signup_trigger (unified_user_signup_handler)

  ## Solution
  1. Drop all existing signup triggers
  2. Create one unified handler that does everything:
     - Creates user profile
     - Creates organization
     - Adds user to organization_members
     - Creates subscription (trial or lifetime)
     - Creates email preferences
     - Initializes usage tracking

  ## Important Notes
  - Handles both regular users and lifetime users (admin@hiltonhall.co.uk, rb@hiltonhall.co.uk)
  - All operations in single transaction
  - Proper error handling
*/

-- Drop all existing auth.users triggers
DROP TRIGGER IF EXISTS on_auth_user_created_complete ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created_email_prefs ON auth.users;
DROP TRIGGER IF EXISTS unified_signup_trigger ON auth.users;

-- Create consolidated signup handler
CREATE OR REPLACE FUNCTION handle_user_signup_consolidated()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  target_org_id uuid;
  target_plan_id uuid;
  org_name text;
  org_slug text;
  pro_plan_trial_days integer := 14;
  is_lifetime_user boolean := false;
BEGIN
  -- Check if this is a lifetime access user
  IF NEW.email IN ('admin@hiltonhall.co.uk', 'rb@hiltonhall.co.uk') THEN
    is_lifetime_user := true;
    RAISE NOTICE 'Lifetime user detected: %', NEW.email;
  END IF;

  -- For lifetime users, use special org name and lifetime plan
  IF is_lifetime_user THEN
    IF NEW.email = 'admin@hiltonhall.co.uk' THEN
      org_name := 'Hilton Hall';
      org_slug := 'hilton-hall';
    ELSE
      org_name := 'Hilton Hall RB';
      org_slug := 'hilton-hall-rb';
    END IF;
    
    -- Get or create organization for lifetime user
    SELECT id INTO target_org_id
    FROM organizations
    WHERE slug = org_slug
    LIMIT 1;

    IF target_org_id IS NULL THEN
      INSERT INTO organizations (name, slug, owner_id, created_at, updated_at)
      VALUES (org_name, org_slug, NEW.id, now(), now())
      RETURNING id INTO target_org_id;
      RAISE NOTICE 'Created organization % with ID: %', org_name, target_org_id;
    ELSE
      -- Update owner_id if org already exists
      UPDATE organizations
      SET owner_id = NEW.id, updated_at = now()
      WHERE id = target_org_id;
      RAISE NOTICE 'Updated existing organization % with new owner', org_name;
    END IF;

    -- Get lifetime plan
    SELECT id INTO target_plan_id
    FROM subscription_plans
    WHERE slug = 'lifetime'
    LIMIT 1;

    IF target_plan_id IS NULL THEN
      RAISE EXCEPTION 'Lifetime plan not found';
    END IF;

  ELSE
    -- Regular user - create organization with their email as name
    org_name := split_part(NEW.email, '@', 1);
    org_slug := lower(regexp_replace(org_name, '[^a-zA-Z0-9]+', '-', 'g'));
    
    -- Ensure slug is unique
    WHILE EXISTS (SELECT 1 FROM organizations WHERE slug = org_slug) LOOP
      org_slug := org_slug || '-' || substr(md5(random()::text), 1, 6);
    END LOOP;
    
    INSERT INTO organizations (name, slug, owner_id, created_at, updated_at)
    VALUES (org_name, org_slug, NEW.id, now(), now())
    RETURNING id INTO target_org_id;

    -- Get Pro plan
    SELECT id INTO target_plan_id
    FROM subscription_plans
    WHERE slug = 'pro'
    LIMIT 1;

    IF target_plan_id IS NULL THEN
      RAISE EXCEPTION 'Pro plan not found';
    END IF;
  END IF;

  -- Create user profile
  INSERT INTO user_profiles (
    user_id, email, role, is_super_admin,
    created_at, updated_at
  )
  VALUES (
    NEW.id, NEW.email, 'owner', false,
    now(), now()
  )
  ON CONFLICT (user_id) DO NOTHING;

  -- Add user as organization owner
  INSERT INTO organization_members (
    org_id, user_id, role,
    created_at, updated_at
  )
  VALUES (
    target_org_id, NEW.id, 'owner',
    now(), now()
  )
  ON CONFLICT (org_id, user_id) DO UPDATE
  SET role = 'owner', updated_at = now();

  -- Create subscription based on user type
  IF is_lifetime_user THEN
    -- Lifetime subscription - active immediately, no trial
    INSERT INTO organization_subscriptions (
      org_id, plan_id, status, billing_cycle,
      current_period_start, current_period_end,
      trial_start, trial_end, cancel_at_period_end,
      created_at, updated_at
    )
    VALUES (
      target_org_id, target_plan_id, 'active', 'lifetime',
      now(), now() + interval '100 years',
      null, null,
      false, now(), now()
    )
    ON CONFLICT (org_id) DO UPDATE
    SET 
      plan_id = target_plan_id,
      status = 'active',
      billing_cycle = 'lifetime',
      current_period_start = now(),
      current_period_end = now() + interval '100 years',
      trial_start = null,
      trial_end = null,
      updated_at = now();

    RAISE NOTICE 'Created lifetime subscription for org: %', target_org_id;
  ELSE
    -- Regular trial subscription
    INSERT INTO organization_subscriptions (
      org_id, plan_id, status, billing_cycle,
      current_period_start, current_period_end,
      trial_start, trial_end, cancel_at_period_end,
      created_at, updated_at
    )
    VALUES (
      target_org_id, target_plan_id, 'trialing', 'monthly',
      now(), now() + interval '1 month',
      now(), now() + make_interval(days => COALESCE(pro_plan_trial_days, 14)),
      false, now(), now()
    );

    RAISE NOTICE 'Created trial subscription for org: %', target_org_id;
  END IF;

  -- Create email preferences for user
  INSERT INTO user_email_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  -- Initialize usage tracking
  INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end, created_at, updated_at)
  VALUES
    (target_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
    (target_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
    (target_org_id, 'api_calls', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now())
  ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Error in handle_user_signup_consolidated for %: %', NEW.email, SQLERRM;
    RETURN NEW;
END;
$$;

-- Create single consolidated trigger
CREATE TRIGGER on_auth_user_signup
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_user_signup_consolidated();
