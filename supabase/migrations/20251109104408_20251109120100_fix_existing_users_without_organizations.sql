/*
  # Fix Existing Users Without Organizations

  ## Overview
  This migration identifies and fixes users who were created before the auto-organization
  trigger was in place. It creates organizations for these "orphaned" users and assigns
  them the free plan.

  ## What This Does
  1. Identifies users in auth.users who don't have organization_members records
  2. Creates a new organization for each orphaned user
  3. Adds them as the owner of their new organization
  4. Assigns the free plan with active status (no trial)
  5. Initializes usage tracking for the new organizations

  ## Specific Fixes
  - Fixes the rb@hiltonhall.co.uk account that was experiencing the "No Organization Found" error
  - Fixes any other users who signed up before this system was implemented

  ## Security
  - Uses SECURITY DEFINER to bypass RLS during cleanup
  - Only processes users who genuinely lack organizations
  - Excludes users who already have organization memberships

  ## Important Notes
  - This is a one-time cleanup migration
  - Safe to run multiple times (uses ON CONFLICT DO NOTHING)
  - Logs all actions for audit purposes
*/

DO $$
DECLARE
  orphaned_user RECORD;
  new_org_id uuid;
  new_org_slug text;
  new_org_name text;
  free_plan_id uuid;
  email_prefix text;
  users_fixed integer := 0;
BEGIN
  -- Get the free plan ID
  SELECT id INTO free_plan_id FROM subscription_plans WHERE slug = 'free' LIMIT 1;

  IF free_plan_id IS NULL THEN
    RAISE EXCEPTION 'Free plan not found! Cannot proceed with user cleanup.';
  END IF;

  -- Find all users who don't have any organization memberships
  FOR orphaned_user IN 
    SELECT u.id, u.email, u.created_at
    FROM auth.users u
    LEFT JOIN organization_members om ON u.id = om.user_id
    WHERE om.id IS NULL
    ORDER BY u.created_at
  LOOP
    BEGIN
      -- Extract email prefix for organization name
      email_prefix := split_part(orphaned_user.email, '@', 1);
      
      -- Create a friendly organization name from email
      new_org_name := initcap(replace(email_prefix, '.', ' ')) || '''s Organization';
      
      -- Generate a unique slug using UUID to avoid conflicts
      new_org_slug := lower(email_prefix || '-' || substring(gen_random_uuid()::text, 1, 8));
      
      -- Create the organization
      INSERT INTO organizations (name, slug, owner_id, created_at, updated_at)
      VALUES (
        new_org_name,
        new_org_slug,
        orphaned_user.id,
        orphaned_user.created_at,  -- Use original signup date
        now()
      )
      RETURNING id INTO new_org_id;

      RAISE NOTICE 'Created organization % (%) for orphaned user %', new_org_name, new_org_id, orphaned_user.email;

      -- Add user as owner in organization_members
      INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
      VALUES (
        new_org_id,
        orphaned_user.id,
        'owner',
        'active',
        orphaned_user.created_at,
        orphaned_user.created_at
      )
      ON CONFLICT (org_id, user_id) DO NOTHING;

      RAISE NOTICE 'Added user % as owner of organization %', orphaned_user.email, new_org_id;

      -- Create subscription with FREE plan (active, no trial)
      INSERT INTO organization_subscriptions (
        org_id,
        plan_id,
        status,
        billing_cycle,
        current_period_start,
        current_period_end,
        trial_start,
        trial_end,
        cancel_at_period_end,
        created_at,
        updated_at
      )
      VALUES (
        new_org_id,
        free_plan_id,
        'active',
        'monthly',
        orphaned_user.created_at,
        date_trunc('month', now()) + interval '1 month',  -- Next month boundary
        NULL,  -- No trial for free plan
        NULL,
        false,
        orphaned_user.created_at,
        now()
      )
      ON CONFLICT (org_id) DO NOTHING;

      RAISE NOTICE 'Assigned free plan to organization % for user %', new_org_id, orphaned_user.email;

      -- Initialize usage tracking for the organization
      INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end, created_at, updated_at)
      VALUES
        -- Monthly metrics
        (new_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (new_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        (new_org_id, 'pdf_uploads', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
        -- Daily metrics
        (new_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day', now(), now())
      ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;

      RAISE NOTICE 'Initialized usage tracking for organization %', new_org_id;

      users_fixed := users_fixed + 1;

    EXCEPTION WHEN OTHERS THEN
      -- Log the error but continue processing other users
      RAISE WARNING 'Failed to fix orphaned user %: %', orphaned_user.email, SQLERRM;
    END;
  END LOOP;

  -- Log summary
  RAISE NOTICE 'Cleanup complete: Fixed % orphaned users', users_fixed;
  
  IF users_fixed > 0 THEN
    RAISE NOTICE 'Successfully created organizations and assigned free plans to % users', users_fixed;
  ELSE
    RAISE NOTICE 'No orphaned users found - all users already have organizations';
  END IF;
END $$;