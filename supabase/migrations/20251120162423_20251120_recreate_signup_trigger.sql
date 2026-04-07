/*
  # Recreate Signup Trigger - Critical Fix
  
  ## Problem
  The unified_user_signup_handler trigger was not created in the database.
  This causes new signups to fail because no organization or membership is created.
  
  ## Solution
  Recreate the trigger function and trigger that automatically:
  - Creates user profile
  - Creates organization for new users
  - Adds user as owner to organization
  - Sets up trial subscription
  - Initializes usage tracking
  
  ## Security
  - Function runs as SECURITY DEFINER with proper error handling
  - Only affects new user insertions
*/

-- Drop existing if any
DROP TRIGGER IF EXISTS unified_signup_trigger ON auth.users;
DROP FUNCTION IF EXISTS unified_user_signup_handler() CASCADE;

-- Create Unified Signup Trigger Function
CREATE OR REPLACE FUNCTION unified_user_signup_handler()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_org_id uuid;
  target_plan_id uuid;
  new_org_slug text;
  new_org_name text;
  email_prefix text;
  is_special_account boolean;
  pro_plan_trial_days integer;
BEGIN
  IF TG_OP != 'INSERT' THEN
    RETURN NEW;
  END IF;

  BEGIN
    -- Create user profile
    INSERT INTO public.user_profiles (user_id, email, full_name, last_login_at)
    VALUES (
      NEW.id, NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
      now()
    )
    ON CONFLICT (user_id) DO UPDATE SET last_login_at = now();

    -- Check if special owner account
    is_special_account := NEW.email IN ('neilsen4tools@hotmail.co.uk', 'rb@hiltonhall.co.uk');

    IF is_special_account THEN
      -- Assign to pre-existing organization
      IF NEW.email = 'neilsen4tools@hotmail.co.uk' THEN
        SELECT id INTO target_org_id FROM organizations WHERE slug = 'neilsen4tools' LIMIT 1;
      ELSIF NEW.email = 'rb@hiltonhall.co.uk' THEN
        SELECT id INTO target_org_id FROM organizations WHERE slug = 'hilton-hall' LIMIT 1;
      END IF;

      IF target_org_id IS NULL THEN
        RAISE WARNING 'Special account org not found for %', NEW.email;
        RETURN NEW;
      END IF;

      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (target_org_id, NEW.id, 'owner', 'active', now(), now())
      ON CONFLICT (org_id, user_id) DO UPDATE SET
        role = 'owner', status = 'active', joined_at = now();

    ELSE
      -- Regular signup: create new organization
      -- Get Pro plan with trial
      SELECT id, trial_days INTO target_plan_id, pro_plan_trial_days
      FROM subscription_plans WHERE slug = 'pro' LIMIT 1;

      IF target_plan_id IS NULL THEN
        RAISE WARNING 'Pro plan not found for %', NEW.email;
        RETURN NEW;
      END IF;

      -- Generate organization name and slug from email
      email_prefix := split_part(NEW.email, '@', 1);
      new_org_name := initcap(replace(email_prefix, '.', ' ')) || '''s Organization';
      new_org_slug := lower(email_prefix || '-' || substring(gen_random_uuid()::text, 1, 8));

      -- Create organization
      INSERT INTO organizations (name, slug, owner_id, created_at, updated_at)
      VALUES (new_org_name, new_org_slug, NEW.id, now(), now())
      RETURNING id INTO target_org_id;

      -- Add user as owner
      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (target_org_id, NEW.id, 'owner', 'active', now(), now());

      -- Create trial subscription (NO payment required until trial ends)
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

      -- Initialize usage tracking
      INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end, created_at, updated_at)
      VALUES
        (target_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'pdf_uploads', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day', now(), now())
      ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;
    END IF;

  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Error during signup for %: % (SQLSTATE: %)', NEW.email, SQLERRM, SQLSTATE;
  END;

  RETURN NEW;
END;
$$;

-- Create the trigger
CREATE TRIGGER unified_signup_trigger
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION unified_user_signup_handler();

-- Grant permissions
GRANT EXECUTE ON FUNCTION unified_user_signup_handler() TO postgres, service_role;

COMMENT ON FUNCTION unified_user_signup_handler() IS 'Automatically creates organization, membership, subscription and usage tracking for new users';
