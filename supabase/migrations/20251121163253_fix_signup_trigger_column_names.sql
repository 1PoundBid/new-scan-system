/*
  # Fix Signup Trigger Column Names
  
  1. Updates
    - Fix `handle_user_signup_consolidated` function to use correct column names
    - organization_members uses: joined_at, status (not created_at, updated_at)
    - user_profiles doesn't require created_at, updated_at
    - Remove usage_tracking ON CONFLICT clause (no unique constraint)
  
  2. Changes
    - Updated INSERT statements to match actual table structures
    - Fixed email_queue insert to handle missing columns gracefully
*/

CREATE OR REPLACE FUNCTION handle_user_signup_consolidated()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  target_org_id uuid;
  target_plan_id uuid;
  org_name text;
  org_slug text;
  pro_plan_trial_days integer := 14;
  is_lifetime_user boolean := false;
  user_display_name text;
BEGIN
  -- Check if this is a lifetime access user
  IF NEW.email IN ('admin@hiltonhall.co.uk', 'rb@hiltonhall.co.uk', 'neilsen4tools@hotmail.co.uk') THEN
    is_lifetime_user := true;
    RAISE NOTICE 'Lifetime user detected: %', NEW.email;
  END IF;

  -- Extract display name from email
  user_display_name := split_part(NEW.email, '@', 1);

  -- For lifetime users, use special org name and lifetime plan
  IF is_lifetime_user THEN
    IF NEW.email = 'admin@hiltonhall.co.uk' THEN
      org_name := 'Hilton Hall';
      org_slug := 'hilton-hall';
    ELSIF NEW.email = 'neilsen4tools@hotmail.co.uk' THEN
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

  -- Create user profile (no created_at/updated_at columns)
  INSERT INTO user_profiles (user_id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (user_id) DO NOTHING;

  -- Add user as organization owner (use joined_at and status)
  INSERT INTO organization_members (
    org_id, user_id, role, status, joined_at
  )
  VALUES (
    target_org_id, NEW.id, 'owner', 'active', now()
  )
  ON CONFLICT (org_id, user_id) DO UPDATE
  SET role = 'owner', status = 'active', joined_at = now();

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

  -- Queue welcome email (if email_queue table exists)
  BEGIN
    INSERT INTO email_queue (
      user_id,
      org_id,
      template_name,
      to_email,
      template_data,
      scheduled_for,
      priority,
      status
    )
    VALUES (
      NEW.id,
      target_org_id,
      'welcome',
      NEW.email,
      json_build_object(
        'user_name', user_display_name,
        'dashboard_url', coalesce(current_setting('app.url', true), 'https://yourdomain.com') || '/dashboard',
        'docs_url', coalesce(current_setting('app.url', true), 'https://yourdomain.com') || '/docs',
        'video_url', coalesce(current_setting('app.url', true), 'https://yourdomain.com') || '/tutorials',
        'support_url', coalesce(current_setting('app.url', true), 'https://yourdomain.com') || '/support'
      ),
      now() + interval '30 seconds',
      1,
      'pending'
    );

    RAISE NOTICE 'Queued welcome email for user: %', NEW.email;
  EXCEPTION
    WHEN OTHERS THEN
      RAISE WARNING 'Failed to queue welcome email for %: %', NEW.email, SQLERRM;
  END;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Error in handle_user_signup_consolidated for %: %', NEW.email, SQLERRM;
    RETURN NEW;
END;
$$;
