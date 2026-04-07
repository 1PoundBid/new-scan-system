-- ============================================================================
-- ALL DATABASE FUNCTIONS FOR SCAN2TRAY
-- Run this in Supabase SQL Editor if functions are missing
-- ============================================================================

-- ============================================================================
-- 1. SIGNUP AND USER MANAGEMENT
-- ============================================================================

-- Function: Handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_org_id uuid;
  pro_plan_id uuid;
BEGIN
  -- Create user profile
  INSERT INTO public.user_profiles (user_id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  );

  -- Create organization
  INSERT INTO public.organizations (name, slug, owner_id)
  VALUES (
    COALESCE(NEW.raw_user_meta_data->>'company_name', NEW.email || '''s Organization'),
    lower(regexp_replace(COALESCE(NEW.raw_user_meta_data->>'company_name', NEW.email), '[^a-zA-Z0-9]', '-', 'g')),
    NEW.id
  )
  RETURNING id INTO new_org_id;

  -- Add user as organization owner
  INSERT INTO public.organization_members (org_id, user_id, role, joined_at, status)
  VALUES (new_org_id, NEW.id, 'owner', NOW(), 'active');

  -- Get Pro plan ID
  SELECT id INTO pro_plan_id
  FROM public.subscription_plans
  WHERE slug = 'pro'
  LIMIT 1;

  -- Create trial subscription
  IF pro_plan_id IS NOT NULL THEN
    INSERT INTO public.organization_subscriptions (
      org_id,
      plan_id,
      status,
      billing_cycle,
      current_period_start,
      current_period_end,
      trial_start,
      trial_end
    )
    VALUES (
      new_org_id,
      pro_plan_id,
      'trialing',
      'monthly',
      NOW(),
      NOW() + INTERVAL '7 days',
      NOW(),
      NOW() + INTERVAL '7 days'
    );
  END IF;

  -- Create user preferences
  INSERT INTO public.user_preferences (org_id, user_id)
  VALUES (new_org_id, NEW.id);

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Error in handle_new_user: %', SQLERRM;
    RETURN NEW;
END;
$$;

-- Drop and recreate trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 2. ORGANIZATION MEMBERSHIP HELPER
-- ============================================================================

-- Function: Check if user is member of organization (takes user_id parameter)
CREATE OR REPLACE FUNCTION public.is_org_member(check_org_id uuid, check_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE org_id = check_org_id
      AND user_id = check_user_id
      AND status = 'active'
  );
$$;

-- Function: Check if CURRENT user is member of organization (used in RLS policies)
CREATE OR REPLACE FUNCTION public.user_is_org_member(org_uuid uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE org_id = org_uuid
      AND user_id = auth.uid()
      AND status = 'active'
  );
END;
$$;

COMMENT ON FUNCTION public.user_is_org_member(uuid) IS 'Checks if the current user is an active member of the specified organization';

GRANT EXECUTE ON FUNCTION public.user_is_org_member(uuid) TO authenticated, anon;

-- ============================================================================
-- 3. USAGE TRACKING FUNCTIONS
-- ============================================================================

-- Function: Track usage metric
CREATE OR REPLACE FUNCTION public.track_usage(
  p_org_id uuid,
  p_metric_name text,
  p_increment integer DEFAULT 1
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_period_start timestamptz;
  v_period_end timestamptz;
BEGIN
  -- Get current billing period
  v_period_start := date_trunc('month', NOW());
  v_period_end := v_period_start + INTERVAL '1 month';

  -- Insert or update usage
  INSERT INTO public.usage_tracking (
    org_id,
    metric_name,
    metric_value,
    period_start,
    period_end
  )
  VALUES (
    p_org_id,
    p_metric_name,
    p_increment,
    v_period_start,
    v_period_end
  )
  ON CONFLICT (org_id, metric_name, period_start)
  DO UPDATE SET
    metric_value = usage_tracking.metric_value + p_increment,
    updated_at = NOW();
END;
$$;

-- Function: Check if organization is within usage limits
CREATE OR REPLACE FUNCTION public.check_usage_limit(
  p_org_id uuid,
  p_metric_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current_usage integer;
  v_limit integer;
  v_plan_limits jsonb;
  v_result jsonb;
BEGIN
  -- Get current period usage
  SELECT COALESCE(metric_value, 0)
  INTO v_current_usage
  FROM public.usage_tracking
  WHERE org_id = p_org_id
    AND metric_name = p_metric_name
    AND period_start = date_trunc('month', NOW());

  -- Get plan limits
  SELECT sp.limits
  INTO v_plan_limits
  FROM public.organization_subscriptions os
  JOIN public.subscription_plans sp ON os.plan_id = sp.id
  WHERE os.org_id = p_org_id
    AND os.status IN ('active', 'trialing');

  -- Extract specific limit
  v_limit := (v_plan_limits->>p_metric_name)::integer;

  -- Build result
  v_result := jsonb_build_object(
    'current_usage', v_current_usage,
    'limit', v_limit,
    'within_limit', (v_limit IS NULL OR v_current_usage < v_limit),
    'percentage', CASE
      WHEN v_limit IS NULL OR v_limit = 0 THEN 0
      ELSE (v_current_usage::numeric / v_limit * 100)::integer
    END
  );

  RETURN v_result;
END;
$$;

-- ============================================================================
-- 4. BUY IT NOW (BIN) CODE GENERATION
-- ============================================================================

-- Function: Generate next BIN code
CREATE OR REPLACE FUNCTION public.generate_next_bin_code(p_org_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_counter integer;
  v_code text;
BEGIN
  -- Get and increment counter
  INSERT INTO public.bin_counters (org_id, counter)
  VALUES (p_org_id, 1)
  ON CONFLICT (org_id)
  DO UPDATE SET
    counter = bin_counters.counter + 1,
    updated_at = NOW()
  RETURNING counter INTO v_counter;

  -- Generate code: BIN-0001, BIN-0002, etc.
  v_code := 'BIN-' || LPAD(v_counter::text, 4, '0');

  RETURN v_code;
END;
$$;

-- Function: Reset BIN counter for new upload
CREATE OR REPLACE FUNCTION public.reset_bin_counter(p_org_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.bin_counters
  SET counter = 0, updated_at = NOW()
  WHERE org_id = p_org_id;

  IF NOT FOUND THEN
    INSERT INTO public.bin_counters (org_id, counter)
    VALUES (p_org_id, 0);
  END IF;
END;
$$;

-- ============================================================================
-- 5. ADMIN FUNCTIONS
-- ============================================================================

-- Function: Check if user is super admin
CREATE OR REPLACE FUNCTION public.is_super_admin(check_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (SELECT is_super_admin FROM public.user_profiles WHERE user_id = check_user_id),
    false
  );
$$;

-- Function: Admin delete customer (super admin only)
CREATE OR REPLACE FUNCTION public.admin_delete_customer(
  p_admin_user_id uuid,
  p_customer_org_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_is_admin boolean;
  v_deleted_data jsonb;
BEGIN
  -- Check if user is super admin
  SELECT is_super_admin INTO v_is_admin
  FROM public.user_profiles
  WHERE user_id = p_admin_user_id;

  IF NOT COALESCE(v_is_admin, false) THEN
    RAISE EXCEPTION 'Unauthorized: User is not a super admin';
  END IF;

  -- Collect data before deletion
  v_deleted_data := jsonb_build_object(
    'organization_id', p_customer_org_id,
    'deleted_at', NOW()
  );

  -- Delete organization (CASCADE will delete all related data)
  DELETE FROM public.organizations
  WHERE id = p_customer_org_id;

  -- Log the action
  INSERT INTO public.admin_audit_log (
    admin_user_id,
    action_type,
    details
  )
  VALUES (
    p_admin_user_id,
    'delete_customer',
    v_deleted_data
  );

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Customer organization deleted successfully',
    'deleted_data', v_deleted_data
  );
END;
$$;

-- ============================================================================
-- 6. UPDATED_AT TRIGGERS
-- ============================================================================

-- Function: Update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Apply to tables that have updated_at
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND column_name = 'updated_at'
      AND table_name IN (
        'organizations',
        'organization_subscriptions',
        'usage_tracking',
        'subscription_plans',
        'user_profiles',
        'user_preferences',
        'bin_counters',
        'buy_it_now_counters',
        'stripe_payment_methods',
        'stripe_invoices',
        'help_tips',
        'chatbot_knowledge_base',
        'chatbot_settings'
      )
  LOOP
    EXECUTE format('
      DROP TRIGGER IF EXISTS update_%I_updated_at ON %I;
      CREATE TRIGGER update_%I_updated_at
        BEFORE UPDATE ON %I
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
    ', t, t, t, t);
  END LOOP;
END;
$$;

-- ============================================================================
-- 7. SECURITY FUNCTIONS
-- ============================================================================

-- Function: Get user's organization ID
CREATE OR REPLACE FUNCTION public.get_user_org_id(check_user_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT org_id
  FROM public.organization_members
  WHERE user_id = check_user_id
    AND status = 'active'
  LIMIT 1;
$$;

-- Function: Check if user owns organization
CREATE OR REPLACE FUNCTION public.is_org_owner(check_org_id uuid, check_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE org_id = check_org_id
      AND user_id = check_user_id
      AND role = 'owner'
      AND status = 'active'
  );
$$;

-- ============================================================================
-- VERIFICATION
-- ============================================================================

-- Check that all functions are created
DO $$
DECLARE
  function_count integer;
BEGIN
  SELECT COUNT(*)
  INTO function_count
  FROM pg_proc
  WHERE pronamespace = 'public'::regnamespace
    AND proname IN (
      'handle_new_user',
      'is_org_member',
      'user_is_org_member',
      'track_usage',
      'check_usage_limit',
      'generate_next_bin_code',
      'reset_bin_counter',
      'is_super_admin',
      'admin_delete_customer',
      'update_updated_at_column',
      'get_user_org_id',
      'is_org_owner'
    );

  RAISE NOTICE 'Database functions created: % out of 12 expected', function_count;
END;
$$;
