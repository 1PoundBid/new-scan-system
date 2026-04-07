/*
  # Add Usage Tracking Functions and Triggers

  ## Overview
  This migration creates database functions and triggers to automatically track
  usage when actions are performed. This ensures usage limits are enforced at
  the database level.

  ## New Functions

  ### 1. increment_usage_metric
  Increments a usage metric for an organization
  - Parameters: org_id, metric_name, increment_value
  - Creates tracking record if it doesn't exist
  - Updates existing record if it does

  ### 2. check_usage_limit
  Checks if an organization can perform an action based on their plan limits
  - Parameters: org_id, action_type ('order', 'user', 'api')
  - Returns boolean indicating if action is allowed

  ### 3. get_current_usage
  Gets current usage for an organization for the current period
  - Parameters: org_id, metric_name
  - Returns current usage value

  ## Triggers

  ### auto_increment_order_usage
  Automatically increments orders_scanned when a new order is created

  ### auto_increment_item_usage
  Automatically increments items_tracked when a new item is created

  ## Important Notes
  - Functions use current period (month for orders, day for API calls)
  - Limits of -1 mean unlimited
  - Usage resets at start of new period
*/

-- Function to increment usage metrics
CREATE OR REPLACE FUNCTION increment_usage_metric(
  p_org_id uuid,
  p_metric_name text,
  p_increment_value integer DEFAULT 1
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_existing_id uuid;
BEGIN
  -- Determine period based on metric type
  IF p_metric_name = 'api_calls' THEN
    v_period_start := date_trunc('day', now());
    v_period_end := v_period_start + interval '1 day';
  ELSE
    v_period_start := date_trunc('month', now());
    v_period_end := date_trunc('month', now()) + interval '1 month';
  END IF;

  -- Check if record exists
  SELECT id INTO v_existing_id
  FROM usage_tracking
  WHERE org_id = p_org_id
    AND metric_name = p_metric_name
    AND period_start = v_period_start;

  IF v_existing_id IS NOT NULL THEN
    -- Update existing record
    UPDATE usage_tracking
    SET metric_value = metric_value + p_increment_value,
        updated_at = now()
    WHERE id = v_existing_id;
  ELSE
    -- Insert new record
    INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end)
    VALUES (p_org_id, p_metric_name, p_increment_value, v_period_start, v_period_end);
  END IF;
END;
$$;

-- Function to check if action is allowed based on limits
CREATE OR REPLACE FUNCTION check_usage_limit(
  p_org_id uuid,
  p_action_type text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_plan_limits jsonb;
  v_current_usage integer;
  v_limit integer;
  v_metric_name text;
  v_period_start timestamptz;
BEGIN
  -- Get plan limits
  SELECT sp.limits INTO v_plan_limits
  FROM organization_subscriptions os
  JOIN subscription_plans sp ON os.plan_id = sp.id
  WHERE os.org_id = p_org_id AND os.status = 'active'
  LIMIT 1;

  IF v_plan_limits IS NULL THEN
    RETURN false;
  END IF;

  -- Determine metric and limit based on action type
  IF p_action_type = 'order' THEN
    v_metric_name := 'orders_scanned';
    v_limit := (v_plan_limits->>'orders_per_month')::integer;
    v_period_start := date_trunc('month', now());
  ELSIF p_action_type = 'api' THEN
    v_metric_name := 'api_calls';
    v_limit := (v_plan_limits->>'api_calls_per_day')::integer;
    v_period_start := date_trunc('day', now());
  ELSIF p_action_type = 'user' THEN
    v_limit := (v_plan_limits->>'users')::integer;
    SELECT COUNT(*) INTO v_current_usage
    FROM organization_members
    WHERE org_id = p_org_id AND status = 'active';

    IF v_limit = -1 THEN
      RETURN true;
    END IF;

    RETURN v_current_usage < v_limit;
  ELSE
    RETURN false;
  END IF;

  -- Check if limit is unlimited
  IF v_limit = -1 THEN
    RETURN true;
  END IF;

  -- Get current usage
  SELECT COALESCE(metric_value, 0) INTO v_current_usage
  FROM usage_tracking
  WHERE org_id = p_org_id
    AND metric_name = v_metric_name
    AND period_start = v_period_start;

  -- Return whether usage is under limit
  RETURN COALESCE(v_current_usage, 0) < v_limit;
END;
$$;

-- Function to get current usage
CREATE OR REPLACE FUNCTION get_current_usage(
  p_org_id uuid,
  p_metric_name text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_period_start timestamptz;
  v_usage integer;
BEGIN
  -- Determine period based on metric type
  IF p_metric_name = 'api_calls' THEN
    v_period_start := date_trunc('day', now());
  ELSE
    v_period_start := date_trunc('month', now());
  END IF;

  -- Get usage
  SELECT COALESCE(metric_value, 0) INTO v_usage
  FROM usage_tracking
  WHERE org_id = p_org_id
    AND metric_name = p_metric_name
    AND period_start = v_period_start;

  RETURN COALESCE(v_usage, 0);
END;
$$;

-- Trigger function to auto-increment order usage
CREATE OR REPLACE FUNCTION auto_increment_order_usage()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.org_id IS NOT NULL THEN
    PERFORM increment_usage_metric(NEW.org_id, 'orders_scanned', 1);
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger function to auto-increment item usage
CREATE OR REPLACE FUNCTION auto_increment_item_usage()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.org_id IS NOT NULL THEN
    PERFORM increment_usage_metric(NEW.org_id, 'items_tracked', 1);
  END IF;
  RETURN NEW;
END;
$$;

-- Create triggers for automatic usage tracking
DROP TRIGGER IF EXISTS trigger_auto_increment_order_usage ON orders;
CREATE TRIGGER trigger_auto_increment_order_usage
  AFTER INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION auto_increment_order_usage();

DROP TRIGGER IF EXISTS trigger_auto_increment_item_usage ON items;
CREATE TRIGGER trigger_auto_increment_item_usage
  AFTER INSERT ON items
  FOR EACH ROW
  EXECUTE FUNCTION auto_increment_item_usage();

-- Grant execute permissions on functions
GRANT EXECUTE ON FUNCTION increment_usage_metric TO authenticated, anon;
GRANT EXECUTE ON FUNCTION check_usage_limit TO authenticated, anon;
GRANT EXECUTE ON FUNCTION get_current_usage TO authenticated, anon;
