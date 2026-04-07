/*
  # Remove Automatic Subscription Creation on Signup

  ## Overview
  This migration updates the signup trigger to NOT create a subscription automatically.
  Instead, subscriptions will only be created after the user completes Stripe checkout
  and provides their payment method.

  ## Changes
  - Updates unified_user_signup_handler to skip subscription creation
  - Subscriptions are now created by Stripe webhook after checkout completion
  - Organizations are still created immediately
  - Usage tracking is still initialized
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
  selected_plan_slug text;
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
      IF NEW.email = 'neilsen4tools@hotmail.co.uk' THEN
        SELECT id INTO target_org_id FROM organizations WHERE slug = 'neilsen4tools' LIMIT 1;
      ELSIF NEW.email = 'rb@hiltonhall.co.uk' THEN
        SELECT id INTO target_org_id FROM organizations WHERE slug = 'hilton-hall' LIMIT 1;
      END IF;

      IF target_org_id IS NULL THEN
        RETURN NEW;
      END IF;

      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (target_org_id, NEW.id, 'owner', 'active', now(), now())
      ON CONFLICT (org_id, user_id) DO UPDATE SET
        role = 'owner', status = 'active', joined_at = now();

    ELSE
      -- Regular user - create organization but NO subscription yet
      -- Subscription will be created by Stripe webhook after checkout
      
      email_prefix := split_part(NEW.email, '@', 1);
      new_org_name := initcap(replace(email_prefix, '.', ' ')) || '''s Organization';
      new_org_slug := lower(email_prefix || '-' || substring(gen_random_uuid()::text, 1, 8));

      INSERT INTO organizations (name, slug, owner_id, created_at, updated_at)
      VALUES (new_org_name, new_org_slug, NEW.id, now(), now())
      RETURNING id INTO target_org_id;

      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (target_org_id, NEW.id, 'owner', 'active', now(), now());

      -- Initialize usage tracking (no subscription yet)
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

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION unified_user_signup_handler() TO postgres, service_role;

-- Add comment explaining the change
COMMENT ON FUNCTION unified_user_signup_handler() IS 'Creates user profile and organization on signup. Subscription is created by Stripe webhook after checkout, not here.';
