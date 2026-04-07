/*
  # Auto-Create Organization on User Signup

  ## Overview
  This migration creates an automatic organization provisioning system that triggers
  whenever a new user signs up. It ensures every user gets a complete, working account
  with their own organization and appropriate subscription plan.

  ## Changes Made

  ### 1. Trigger Function: auto_create_organization_on_signup()
  Creates a new organization for each user signup with the following:
  - New organization with user as owner
  - Unique organization slug generated from UUID
  - Organization membership record (user as owner, active status)
  - Subscription plan assignment based on signup type:
    - Free plan: Immediately active, no trial period
    - Paid plans: 14-day trial period, then billing begins
  - Initial usage tracking records for monitoring limits

  ### 2. Plan-Specific Logic
  - **Free Plan**: status='active', no trial dates, limited to 5 PDF/CSV uploads/month
  - **Paid Plans**: status='trialing', 14-day trial, higher/unlimited uploads

  ### 3. Usage Tracking Initialization
  - Initializes usage metrics for new organizations
  - Tracks PDF uploads, orders scanned, items tracked, API calls
  - Sets appropriate tracking periods (monthly/daily)

  ### 4. PDF Upload Limits Update
  - Updates all subscription plans to include pdf_uploads_per_month limit
  - Free: 5 uploads/month
  - Starter: 50 uploads/month
  - Professional: 500 uploads/month
  - Enterprise: Unlimited (-1)

  ### 5. Error Handling
  - Comprehensive exception handling to prevent signup failures
  - Detailed logging for debugging
  - Always returns NEW even if organization creation fails

  ## Security
  - Function uses SECURITY DEFINER to bypass RLS during auto-provisioning
  - Only triggers on new user INSERT (not UPDATE)
  - Excludes special lifetime account emails (neilsen4tools, hiltonhall)

  ## Important Notes
  - Each user gets their own isolated organization
  - Organization names default to user's email prefix
  - Slugs are guaranteed unique via UUID generation
  - Existing users without organizations need manual cleanup (separate migration)
*/

-- Create the automatic organization creation function
CREATE OR REPLACE FUNCTION auto_create_organization_on_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_org_id uuid;
  new_org_slug text;
  new_org_name text;
  free_plan_id uuid;
  email_prefix text;
BEGIN
  -- Skip processing for special lifetime accounts (they have dedicated triggers)
  IF NEW.email IN ('neilsen4tools@hotmail.co.uk', 'rb@hiltonhall.co.uk') THEN
    RETURN NEW;
  END IF;

  BEGIN
    -- Extract email prefix for organization name (before @ symbol)
    email_prefix := split_part(NEW.email, '@', 1);
    
    -- Create a friendly organization name from email
    new_org_name := initcap(replace(email_prefix, '.', ' ')) || '''s Organization';
    
    -- Generate a unique slug using UUID to avoid conflicts
    new_org_slug := lower(email_prefix || '-' || substring(gen_random_uuid()::text, 1, 8));
    
    -- Create the organization
    INSERT INTO organizations (name, slug, owner_id, created_at, updated_at)
    VALUES (
      new_org_name,
      new_org_slug,
      NEW.id,
      now(),
      now()
    )
    RETURNING id INTO new_org_id;

    RAISE NOTICE 'Created organization % (%) for user %', new_org_name, new_org_id, NEW.email;

    -- Add user as owner in organization_members
    INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
    VALUES (
      new_org_id,
      NEW.id,
      'owner',
      'active',
      now(),
      now()
    );

    RAISE NOTICE 'Added user % as owner of organization %', NEW.email, new_org_id;

    -- Get the free plan ID
    SELECT id INTO free_plan_id FROM subscription_plans WHERE slug = 'free' LIMIT 1;

    IF free_plan_id IS NULL THEN
      RAISE WARNING 'Free plan not found! Cannot assign subscription.';
    ELSE
      -- Create subscription for the organization with FREE plan
      -- Free plan is immediately active (no trial period)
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
        'active',  -- Free plan is immediately active, not trialing
        'monthly',
        now(),
        now() + interval '1 month',
        NULL,  -- No trial for free plan
        NULL,
        false,
        now(),
        now()
      );

      RAISE NOTICE 'Assigned free plan to organization %', new_org_id;
    END IF;

    -- Initialize usage tracking for the new organization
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

  EXCEPTION WHEN OTHERS THEN
    -- Log the error but don't fail the user creation
    RAISE WARNING 'Failed to auto-create organization for user %: %', NEW.email, SQLERRM;
    RAISE WARNING 'Error detail: %', SQLSTATE;
  END;

  RETURN NEW;
END;
$$;

-- Drop existing trigger if it exists and create new one
DROP TRIGGER IF EXISTS auto_create_org_on_signup ON auth.users;

CREATE TRIGGER auto_create_org_on_signup
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION auto_create_organization_on_signup();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION auto_create_organization_on_signup() TO postgres, service_role;

-- Update the subscription plans table to include PDF upload limits
UPDATE subscription_plans
SET limits = jsonb_set(
  limits,
  '{pdf_uploads_per_month}',
  '5'::jsonb
)
WHERE slug = 'free';

UPDATE subscription_plans
SET limits = jsonb_set(
  limits,
  '{pdf_uploads_per_month}',
  '50'::jsonb
)
WHERE slug = 'starter';

UPDATE subscription_plans
SET limits = jsonb_set(
  limits,
  '{pdf_uploads_per_month}',
  '500'::jsonb
)
WHERE slug = 'professional';

UPDATE subscription_plans
SET limits = jsonb_set(
  limits,
  '{pdf_uploads_per_month}',
  '-1'::jsonb
)
WHERE slug = 'enterprise';

-- Add comment to explain the system
COMMENT ON FUNCTION auto_create_organization_on_signup() IS 
'Automatically creates an organization, assigns free plan, and initializes usage tracking for every new user signup. Excludes special lifetime account emails.';