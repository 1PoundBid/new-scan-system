/*
  # Fix Signup Trigger Error Handling
  
  1. Changes
    - Remove the overly broad EXCEPTION handler that swallows all errors
    - Allow errors to propagate so we can see what's failing
    - Keep individual error handling for non-critical operations
  
  2. Purpose
    - Make signup failures visible instead of silent
    - Ensure organizations are actually created
*/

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
BEGIN
  IF TG_OP != 'INSERT' THEN
    RETURN NEW;
  END IF;

  -- Create user profile (allow this to fail gracefully)
  BEGIN
    INSERT INTO public.user_profiles (user_id, email, full_name, last_login_at)
    VALUES (
      NEW.id, NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
      now()
    )
    ON CONFLICT (user_id) DO UPDATE SET last_login_at = now();
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Failed to create user profile for %: %', NEW.email, SQLERRM;
  END;

  -- Check if special owner account (lifetime accounts)
  is_special_account := NEW.email IN ('neilsen4tools@hotmail.co.uk', 'rb@hiltonhall.co.uk', 'admin@hiltonhall.co.uk');

  IF is_special_account THEN
    -- Special accounts: assign to pre-existing organization with active subscription
    IF NEW.email = 'neilsen4tools@hotmail.co.uk' OR NEW.email = 'admin@hiltonhall.co.uk' THEN
      SELECT id INTO target_org_id FROM organizations WHERE slug = 'hilton-hall' LIMIT 1;
    ELSIF NEW.email = 'rb@hiltonhall.co.uk' THEN
      SELECT id INTO target_org_id FROM organizations WHERE slug = 'hilton-hall-rb' LIMIT 1;
    END IF;

    IF target_org_id IS NULL THEN
      RAISE EXCEPTION 'Special account org not found for %', NEW.email;
    END IF;

    INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
    VALUES (target_org_id, NEW.id, 'owner', 'active', now(), now())
    ON CONFLICT (org_id, user_id) DO UPDATE SET
      role = 'owner', status = 'active', joined_at = now();

  ELSE
    -- Regular signup: create new organization with PENDING subscription
    -- Get Pro plan
    SELECT id INTO target_plan_id
    FROM subscription_plans WHERE slug = 'pro' LIMIT 1;

    IF target_plan_id IS NULL THEN
      RAISE EXCEPTION 'Pro plan not found';
    END IF;

    -- Generate organization name and slug from email
    email_prefix := split_part(NEW.email, '@', 1);
    new_org_name := initcap(replace(email_prefix, '.', ' ')) || '''s Organization';
    new_org_slug := lower(email_prefix || '-' || substring(gen_random_uuid()::text, 1, 8));

    -- Create organization (MUST succeed)
    INSERT INTO organizations (name, slug, owner_id, created_at, updated_at)
    VALUES (new_org_name, new_org_slug, NEW.id, now(), now())
    RETURNING id INTO target_org_id;

    IF target_org_id IS NULL THEN
      RAISE EXCEPTION 'Failed to create organization for %', NEW.email;
    END IF;

    -- Add user as owner (MUST succeed)
    INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
    VALUES (target_org_id, NEW.id, 'owner', 'active', now(), now());

    -- Create PENDING subscription (MUST succeed)
    INSERT INTO organization_subscriptions (
      org_id, plan_id, status, billing_cycle,
      current_period_start, current_period_end,
      cancel_at_period_end,
      created_at, updated_at
    )
    VALUES (
      target_org_id, target_plan_id, 'pending_payment', 'monthly',
      now(), now() + interval '1 month',
      false, now(), now()
    );

    -- Initialize usage tracking (allow to fail gracefully)
    BEGIN
      INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end, created_at, updated_at)
      VALUES
        (target_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'pdf_uploads', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day', now(), now())
      ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Failed to initialize usage tracking for %: %', NEW.email, SQLERRM;
    END;
  END IF;

  -- Create email preferences (allow to fail gracefully)
  BEGIN
    INSERT INTO user_email_preferences (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Failed to create email preferences for %: %', NEW.email, SQLERRM;
  END;

  RETURN NEW;
END;
$$;

-- Ensure the trigger exists
DROP TRIGGER IF EXISTS unified_signup_trigger ON auth.users;
CREATE TRIGGER unified_signup_trigger
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION unified_user_signup_handler();

COMMENT ON FUNCTION unified_user_signup_handler() IS 'Creates organization and pending subscription for new users - with proper error propagation';
