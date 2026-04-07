/*
  # Usage Limits and Enforcement Functions

  ## Overview
  Creates database functions to check and enforce subscription usage limits
  including order limits, user seats, API calls, and data retention.

  ## Functions Created

  ### check_order_limit(org_uuid)
  Returns whether organization can create more orders this month

  ### check_user_seat_limit(org_uuid)
  Returns whether organization can add more users

  ### get_usage_percentage(org_uuid, limit_type)
  Returns usage percentage for a specific limit type

  ### enforce_data_retention()
  Scheduled function to clean up old data based on plan limits

  ### increment_api_call_count(org_uuid)
  Tracks API calls for rate limiting

  ## Important Notes
  - Functions respect plan limits from subscription_plans table
  - Returns both current usage and limit information
  - Includes warnings for approaching limits (80%, 90%)
*/

-- Function to check if organization can create more orders this month
CREATE OR REPLACE FUNCTION check_order_limit(org_uuid uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_month_start timestamptz;
  current_month_end timestamptz;
  order_count integer;
  order_limit integer;
  result jsonb;
BEGIN
  -- Calculate current month boundaries
  current_month_start := date_trunc('month', CURRENT_TIMESTAMP);
  current_month_end := date_trunc('month', CURRENT_TIMESTAMP) + interval '1 month';

  -- Get order count for current month
  SELECT COUNT(*)
  INTO order_count
  FROM orders
  WHERE org_id = org_uuid
    AND created_at >= current_month_start
    AND created_at < current_month_end;

  -- Get order limit from subscription
  SELECT
    CASE
      WHEN sp.limits->>'orders_per_month' = '-1' THEN -1
      ELSE (sp.limits->>'orders_per_month')::integer
    END
  INTO order_limit
  FROM organization_subscriptions os
  JOIN subscription_plans sp ON os.plan_id = sp.id
  WHERE os.org_id = org_uuid
    AND os.status = 'active'
  LIMIT 1;

  -- If no subscription found, use free tier limit
  IF order_limit IS NULL THEN
    order_limit := 50;
  END IF;

  -- Build result
  result := jsonb_build_object(
    'allowed', (order_limit = -1 OR order_count < order_limit),
    'current_usage', order_count,
    'limit', order_limit,
    'unlimited', (order_limit = -1),
    'percentage', CASE
      WHEN order_limit = -1 THEN 0
      WHEN order_limit = 0 THEN 100
      ELSE ROUND((order_count::numeric / order_limit::numeric) * 100, 2)
    END,
    'warning_level', CASE
      WHEN order_limit = -1 THEN 'none'
      WHEN order_count::numeric / order_limit::numeric >= 1.0 THEN 'exceeded'
      WHEN order_count::numeric / order_limit::numeric >= 0.9 THEN 'critical'
      WHEN order_count::numeric / order_limit::numeric >= 0.8 THEN 'warning'
      ELSE 'ok'
    END
  );

  RETURN result;
END;
$$;

-- Function to check user seat limit
CREATE OR REPLACE FUNCTION check_user_seat_limit(org_uuid uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  user_count integer;
  user_limit integer;
  result jsonb;
BEGIN
  -- Get current user count
  SELECT COUNT(*)
  INTO user_count
  FROM organization_members
  WHERE org_id = org_uuid;

  -- Get user limit from subscription
  SELECT
    CASE
      WHEN sp.limits->>'users' = '-1' THEN -1
      ELSE (sp.limits->>'users')::integer
    END
  INTO user_limit
  FROM organization_subscriptions os
  JOIN subscription_plans sp ON os.plan_id = sp.id
  WHERE os.org_id = org_uuid
    AND os.status = 'active'
  LIMIT 1;

  -- If no subscription found, use free tier limit
  IF user_limit IS NULL THEN
    user_limit := 1;
  END IF;

  -- Build result
  result := jsonb_build_object(
    'allowed', (user_limit = -1 OR user_count < user_limit),
    'current_usage', user_count,
    'limit', user_limit,
    'unlimited', (user_limit = -1),
    'percentage', CASE
      WHEN user_limit = -1 THEN 0
      WHEN user_limit = 0 THEN 100
      ELSE ROUND((user_count::numeric / user_limit::numeric) * 100, 2)
    END,
    'warning_level', CASE
      WHEN user_limit = -1 THEN 'none'
      WHEN user_count >= user_limit THEN 'exceeded'
      WHEN user_count::numeric / user_limit::numeric >= 0.9 THEN 'critical'
      WHEN user_count::numeric / user_limit::numeric >= 0.8 THEN 'warning'
      ELSE 'ok'
    END
  );

  RETURN result;
END;
$$;

-- Function to get general usage percentage
CREATE OR REPLACE FUNCTION get_usage_percentage(
  org_uuid uuid,
  limit_type text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  CASE limit_type
    WHEN 'orders' THEN
      RETURN check_order_limit(org_uuid);
    WHEN 'users' THEN
      RETURN check_user_seat_limit(org_uuid);
    ELSE
      RETURN jsonb_build_object('error', 'Invalid limit type');
  END CASE;
END;
$$;

-- Table to track API call counts
CREATE TABLE IF NOT EXISTS api_call_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  call_date date NOT NULL DEFAULT CURRENT_DATE,
  call_count integer DEFAULT 1,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(org_id, endpoint, call_date)
);

CREATE INDEX IF NOT EXISTS idx_api_call_logs_org_date ON api_call_logs(org_id, call_date);

-- Enable RLS
ALTER TABLE api_call_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Org admins can view their api logs"
  ON api_call_logs FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Function to increment API call count
CREATE OR REPLACE FUNCTION increment_api_call_count(
  org_uuid uuid,
  endpoint_name text DEFAULT 'general'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  daily_limit integer;
  current_count integer;
  result jsonb;
BEGIN
  -- Get API call limit from subscription
  SELECT
    CASE
      WHEN sp.limits->>'api_calls_per_day' = '-1' THEN -1
      ELSE (sp.limits->>'api_calls_per_day')::integer
    END
  INTO daily_limit
  FROM organization_subscriptions os
  JOIN subscription_plans sp ON os.plan_id = sp.id
  WHERE os.org_id = org_uuid
    AND os.status = 'active'
  LIMIT 1;

  -- If no subscription found, use free tier limit
  IF daily_limit IS NULL THEN
    daily_limit := 100;
  END IF;

  -- Insert or update call count
  INSERT INTO api_call_logs (org_id, endpoint, call_date, call_count)
  VALUES (org_uuid, endpoint_name, CURRENT_DATE, 1)
  ON CONFLICT (org_id, endpoint, call_date)
  DO UPDATE SET
    call_count = api_call_logs.call_count + 1,
    updated_at = now();

  -- Get current count
  SELECT call_count
  INTO current_count
  FROM api_call_logs
  WHERE org_id = org_uuid
    AND endpoint = endpoint_name
    AND call_date = CURRENT_DATE;

  -- Build result
  result := jsonb_build_object(
    'allowed', (daily_limit = -1 OR current_count < daily_limit),
    'current_usage', current_count,
    'limit', daily_limit,
    'unlimited', (daily_limit = -1),
    'percentage', CASE
      WHEN daily_limit = -1 THEN 0
      WHEN daily_limit = 0 THEN 100
      ELSE ROUND((current_count::numeric / daily_limit::numeric) * 100, 2)
    END,
    'warning_level', CASE
      WHEN daily_limit = -1 THEN 'none'
      WHEN current_count >= daily_limit THEN 'exceeded'
      WHEN current_count::numeric / daily_limit::numeric >= 0.9 THEN 'critical'
      WHEN current_count::numeric / daily_limit::numeric >= 0.8 THEN 'warning'
      ELSE 'ok'
    END
  );

  RETURN result;
END;
$$;

-- Function to enforce data retention
CREATE OR REPLACE FUNCTION enforce_data_retention()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  org_record RECORD;
  retention_days integer;
  cutoff_date timestamptz;
  deleted_count integer := 0;
  result jsonb;
BEGIN
  -- Loop through all organizations
  FOR org_record IN
    SELECT DISTINCT o.id, o.name,
      CASE
        WHEN sp.limits->>'data_retention_days' = '-1' THEN -1
        ELSE (sp.limits->>'data_retention_days')::integer
      END as retention_days
    FROM organizations o
    LEFT JOIN organization_subscriptions os ON o.id = os.org_id AND os.status = 'active'
    LEFT JOIN subscription_plans sp ON os.plan_id = sp.id
  LOOP
    retention_days := COALESCE(org_record.retention_days, 7);

    -- Skip if unlimited retention
    IF retention_days = -1 THEN
      CONTINUE;
    END IF;

    cutoff_date := CURRENT_TIMESTAMP - (retention_days || ' days')::interval;

    -- Delete old scan logs
    DELETE FROM scan_logs
    WHERE org_id = org_record.id
      AND scanned_at < cutoff_date;

    GET DIAGNOSTICS deleted_count = ROW_COUNT;

    -- Delete old item history
    DELETE FROM item_history
    WHERE org_id = org_record.id
      AND created_at < cutoff_date;

    -- Delete old API call logs
    DELETE FROM api_call_logs
    WHERE org_id = org_record.id
      AND call_date < CURRENT_DATE - retention_days;

  END LOOP;

  result := jsonb_build_object(
    'status', 'success',
    'message', 'Data retention enforced',
    'timestamp', CURRENT_TIMESTAMP
  );

  RETURN result;
END;
$$;

-- Create table for storage tracking
CREATE TABLE IF NOT EXISTS storage_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  usage_type text NOT NULL,
  size_bytes bigint DEFAULT 0,
  item_count integer DEFAULT 0,
  last_calculated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(org_id, usage_type)
);

CREATE INDEX IF NOT EXISTS idx_storage_usage_org ON storage_usage(org_id);

-- Enable RLS
ALTER TABLE storage_usage ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Org members can view their storage usage"
  ON storage_usage FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

-- Function to calculate storage usage
CREATE OR REPLACE FUNCTION calculate_storage_usage(org_uuid uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  orders_count integer;
  items_count integer;
  scans_count integer;
  total_records integer;
  result jsonb;
BEGIN
  -- Count orders
  SELECT COUNT(*) INTO orders_count
  FROM orders WHERE org_id = org_uuid;

  -- Count items
  SELECT COUNT(*) INTO items_count
  FROM items WHERE org_id = org_uuid;

  -- Count scan logs
  SELECT COUNT(*) INTO scans_count
  FROM scan_logs WHERE org_id = org_uuid;

  total_records := orders_count + items_count + scans_count;

  -- Update storage usage table
  INSERT INTO storage_usage (org_id, usage_type, item_count, size_bytes)
  VALUES (org_uuid, 'database', total_records, total_records * 1024)
  ON CONFLICT (org_id, usage_type)
  DO UPDATE SET
    item_count = EXCLUDED.item_count,
    size_bytes = EXCLUDED.size_bytes,
    last_calculated = now(),
    updated_at = now();

  result := jsonb_build_object(
    'orders', orders_count,
    'items', items_count,
    'scans', scans_count,
    'total_records', total_records,
    'estimated_size_mb', ROUND((total_records * 1024)::numeric / 1024 / 1024, 2)
  );

  RETURN result;
END;
$$;

-- Create a view for easy access to all limits
CREATE OR REPLACE VIEW organization_limits AS
SELECT
  o.id as org_id,
  o.name as org_name,
  sp.name as plan_name,
  sp.slug as plan_slug,
  (sp.limits->>'orders_per_month')::integer as order_limit,
  (sp.limits->>'users')::integer as user_limit,
  (sp.limits->>'data_retention_days')::integer as retention_days,
  (sp.limits->>'api_calls_per_day')::integer as api_call_limit,
  os.status as subscription_status,
  os.current_period_end
FROM organizations o
LEFT JOIN organization_subscriptions os ON o.id = os.org_id AND os.status = 'active'
LEFT JOIN subscription_plans sp ON os.plan_id = sp.id;

-- Grant access to the view
GRANT SELECT ON organization_limits TO authenticated;
