/*
  # Restore Pending Payment Signup Flow
  
  1. Changes
    - Drops old handle_user_signup_consolidated trigger
    - Restores unified_user_signup_handler that creates 'pending_payment' status
    - Users must complete Stripe checkout before accessing dashboard
  
  2. Flow
    - Signup → 'pending_payment' status
    - Complete Stripe checkout → webhook updates to 'trialing' or 'active'
    - Access dashboard
*/

-- Drop the old trigger and function
DROP TRIGGER IF EXISTS on_auth_user_signup ON auth.users;
DROP FUNCTION IF EXISTS handle_user_signup_consolidated() CASCADE;

-- Create the correct signup handler that requires payment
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

  BEGIN
    -- Create user profile
    INSERT INTO public.user_profiles (user_id, email, full_name, last_login_at)
    VALUES (
      NEW.id, NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
      now()
    )
    ON CONFLICT (user_id) DO UPDATE SET last_login_at = now();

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
        RAISE WARNING 'Special account org not found for %', NEW.email;
        RETURN NEW;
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

      -- Create PENDING subscription (requires payment before access)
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

      -- Initialize usage tracking
      INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end, created_at, updated_at)
      VALUES
        (target_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'pdf_uploads', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (target_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day', now(), now())
      ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;
    END IF;

    -- Create email preferences
    INSERT INTO user_email_preferences (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;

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

COMMENT ON FUNCTION unified_user_signup_handler() IS 'Creates organization and pending subscription for new users - requires payment to activate trial';
