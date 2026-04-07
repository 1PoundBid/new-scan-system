/*
  # Add Bargain Depo Account to Unified Signup Handler

  ## Overview
  Updates the unified_user_signup_handler function to recognize D.butlin26@gmail.com
  as a special lifetime account, preventing conflicts with the automatic organization
  creation trigger.

  ## Changes Made
  - Updates unified_user_signup_handler to include D.butlin26@gmail.com in special accounts list
  - Maps the email to the 'bargain-depo' organization
  - Prevents duplicate organization creation attempts

  ## Background
  The signup was failing because:
  1. unified_signup_trigger was trying to create a new organization for all users
  2. add_bargain_depo_to_organization trigger was also trying to assign the user
  3. These conflicted, causing "Database error saving new user"

  This fix ensures D.butlin26@gmail.com is handled like other lifetime accounts.
*/

-- Update unified signup handler to include Bargain Depo account
CREATE OR REPLACE FUNCTION unified_user_signup_handler()
RETURNS TRIGGER AS $$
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

    -- Check if special owner account (case-insensitive for Bargain Depo)
    is_special_account := NEW.email IN ('neilsen4tools@hotmail.co.uk', 'rb@hiltonhall.co.uk') 
                       OR LOWER(NEW.email) = 'd.butlin26@gmail.com';

    IF is_special_account THEN
      IF NEW.email = 'neilsen4tools@hotmail.co.uk' THEN
        SELECT id INTO target_org_id FROM organizations WHERE slug = 'neilsen4tools' LIMIT 1;
      ELSIF NEW.email = 'rb@hiltonhall.co.uk' THEN
        SELECT id INTO target_org_id FROM organizations WHERE slug = 'hilton-hall' LIMIT 1;
      ELSIF LOWER(NEW.email) = 'd.butlin26@gmail.com' THEN
        SELECT id INTO target_org_id FROM organizations WHERE slug = 'bargain-depo' LIMIT 1;
      END IF;

      IF target_org_id IS NULL THEN
        RETURN NEW;
      END IF;

      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (target_org_id, NEW.id, 'owner', 'active', now(), now())
      ON CONFLICT (org_id, user_id) DO UPDATE SET
        role = 'owner', status = 'active', joined_at = now();

    ELSE
      -- Get Pro plan with trial
      SELECT id, trial_days INTO target_plan_id, pro_plan_trial_days
      FROM subscription_plans WHERE slug = 'pro' LIMIT 1;

      IF target_plan_id IS NULL THEN
        RETURN NEW;
      END IF;

      email_prefix := split_part(NEW.email, '@', 1);
      new_org_name := initcap(replace(email_prefix, '.', ' ')) || '''s Organization';
      new_org_slug := lower(email_prefix || '-' || substring(gen_random_uuid()::text, 1, 8));

      INSERT INTO organizations (name, slug, owner_id, created_at, updated_at)
      VALUES (new_org_name, new_org_slug, NEW.id, now(), now())
      RETURNING id INTO target_org_id;

      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (target_org_id, NEW.id, 'owner', 'active', now(), now());

      INSERT INTO organization_subscriptions (
        org_id, plan_id, status, billing_cycle,
        current_period_start, current_period_end,
        trial_start, trial_end, cancel_at_period_end,
        created_at, updated_at
      )
      VALUES (
        target_org_id, target_plan_id, 'trialing', 'monthly',
        now(), now() + interval '1 month',
        now(), now() + make_interval(days => COALESCE(pro_plan_trial_days, 30)),
        false, now(), now()
      );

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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public';

-- Now we can remove the separate Bargain Depo trigger since it's handled by the unified trigger
DROP TRIGGER IF EXISTS on_auth_user_created_add_to_bargain_depo_org ON auth.users;
DROP FUNCTION IF EXISTS add_bargain_depo_to_organization();