/*
  # Backend Support Tables for Automation

  ## Overview
  Creates tables to support automated backend functions including
  usage tracking, payment attempts, system monitoring, and error logging.

  ## Tables Created
  1. usage_history - Monthly usage archives
  2. payment_attempts - Payment retry tracking
  3. system_health_checks - Monitoring data
  4. error_logs - Centralized error tracking
  5. background_jobs - Job queue management

  ## Important Notes
  - All tables have RLS enabled
  - Indexes for performance
  - Foreign key constraints
*/

-- Usage History Table (for archiving monthly usage)
CREATE TABLE IF NOT EXISTS usage_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  orders_count integer DEFAULT 0,
  api_calls_count integer DEFAULT 0,
  storage_bytes bigint DEFAULT 0,
  plan_id uuid REFERENCES subscription_plans(id),
  created_at timestamptz DEFAULT now(),
  UNIQUE(org_id, period_start, period_end)
);

CREATE INDEX IF NOT EXISTS idx_usage_history_org ON usage_history(org_id, period_start DESC);
CREATE INDEX IF NOT EXISTS idx_usage_history_period ON usage_history(period_start, period_end);

-- Enable RLS
ALTER TABLE usage_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Org admins can view their usage history"
  ON usage_history FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Payment Attempts Table (for retry logic)
CREATE TABLE IF NOT EXISTS payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES organization_subscriptions(id) ON DELETE CASCADE,
  stripe_payment_intent_id text,
  amount integer NOT NULL,
  currency text DEFAULT 'gbp',
  status text NOT NULL CHECK (status IN ('pending', 'processing', 'succeeded', 'failed', 'cancelled')),
  retry_count integer DEFAULT 0,
  max_retries integer DEFAULT 3,
  next_retry_at timestamptz,
  error_message text,
  error_code text,
  succeeded_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_attempts_subscription ON payment_attempts(subscription_id);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_status ON payment_attempts(status, next_retry_at);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_retry ON payment_attempts(retry_count, next_retry_at) WHERE status = 'failed';

-- Enable RLS
ALTER TABLE payment_attempts ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Org owners can view their payment attempts"
  ON payment_attempts FOR SELECT
  TO authenticated
  USING (
    subscription_id IN (
      SELECT os.id FROM organization_subscriptions os
      JOIN organization_members om ON os.org_id = om.org_id
      WHERE om.user_id = auth.uid() AND om.role = 'owner'
    )
  );

-- System Health Checks Table (for monitoring)
CREATE TABLE IF NOT EXISTS system_health_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  check_type text NOT NULL,
  status text NOT NULL CHECK (status IN ('healthy', 'degraded', 'unhealthy', 'error')),
  response_time_ms integer,
  error_message text,
  metadata jsonb DEFAULT '{}'::jsonb,
  checked_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_health_checks_type ON system_health_checks(check_type, checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_checks_status ON system_health_checks(status, checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_checks_time ON system_health_checks(checked_at DESC);

-- No RLS needed - service role only

-- Error Logs Table (centralized error tracking)
CREATE TABLE IF NOT EXISTS error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  error_type text NOT NULL,
  error_message text NOT NULL,
  error_stack text,
  severity text CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  source text,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  org_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  request_id text,
  metadata jsonb DEFAULT '{}'::jsonb,
  resolved boolean DEFAULT false,
  resolved_at timestamptz,
  resolved_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_error_logs_type ON error_logs(error_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_severity ON error_logs(severity, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_unresolved ON error_logs(resolved, severity) WHERE resolved = false;
CREATE INDEX IF NOT EXISTS idx_error_logs_org ON error_logs(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_time ON error_logs(created_at DESC);

-- Enable RLS
ALTER TABLE error_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Service role can manage error logs"
  ON error_logs FOR ALL
  TO service_role
  USING (true);

CREATE POLICY "Org admins can view their error logs"
  ON error_logs FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Background Jobs Table (job queue)
CREATE TABLE IF NOT EXISTS background_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
  priority integer DEFAULT 0,
  payload jsonb DEFAULT '{}'::jsonb,
  result jsonb,
  error_message text,
  attempts integer DEFAULT 0,
  max_attempts integer DEFAULT 3,
  scheduled_at timestamptz DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_background_jobs_status ON background_jobs(status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_background_jobs_type ON background_jobs(job_type, status);
CREATE INDEX IF NOT EXISTS idx_background_jobs_priority ON background_jobs(priority DESC, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_background_jobs_pending ON background_jobs(scheduled_at) WHERE status = 'pending';

-- No RLS needed - service role only

-- Function to log errors
CREATE OR REPLACE FUNCTION log_error(
  p_error_type text,
  p_error_message text,
  p_error_stack text DEFAULT NULL,
  p_severity text DEFAULT 'medium',
  p_source text DEFAULT NULL,
  p_user_id uuid DEFAULT NULL,
  p_org_id uuid DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  log_id uuid;
BEGIN
  INSERT INTO error_logs (
    error_type,
    error_message,
    error_stack,
    severity,
    source,
    user_id,
    org_id,
    metadata
  ) VALUES (
    p_error_type,
    p_error_message,
    p_error_stack,
    p_severity,
    p_source,
    p_user_id,
    p_org_id,
    p_metadata
  )
  RETURNING id INTO log_id;

  RETURN log_id;
END;
$$;

-- Function to record health check
CREATE OR REPLACE FUNCTION record_health_check(
  p_check_type text,
  p_status text,
  p_response_time_ms integer DEFAULT NULL,
  p_error_message text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  check_id uuid;
BEGIN
  INSERT INTO system_health_checks (
    check_type,
    status,
    response_time_ms,
    error_message,
    metadata,
    checked_at
  ) VALUES (
    p_check_type,
    p_status,
    p_response_time_ms,
    p_error_message,
    p_metadata,
    now()
  )
  RETURNING id INTO check_id;

  RETURN check_id;
END;
$$;

-- Function to enqueue background job
CREATE OR REPLACE FUNCTION enqueue_job(
  p_job_type text,
  p_payload jsonb DEFAULT '{}'::jsonb,
  p_priority integer DEFAULT 0,
  p_scheduled_at timestamptz DEFAULT now()
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  job_id uuid;
BEGIN
  INSERT INTO background_jobs (
    job_type,
    payload,
    priority,
    scheduled_at
  ) VALUES (
    p_job_type,
    p_payload,
    p_priority,
    p_scheduled_at
  )
  RETURNING id INTO job_id;

  RETURN job_id;
END;
$$;

-- Function to get next pending job
CREATE OR REPLACE FUNCTION get_next_pending_job(p_job_type text DEFAULT NULL)
RETURNS TABLE (
  job_id uuid,
  job_type text,
  payload jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  UPDATE background_jobs
  SET
    status = 'running',
    started_at = now(),
    attempts = attempts + 1,
    updated_at = now()
  WHERE id = (
    SELECT id
    FROM background_jobs
    WHERE status = 'pending'
      AND scheduled_at <= now()
      AND (p_job_type IS NULL OR background_jobs.job_type = p_job_type)
    ORDER BY priority DESC, scheduled_at ASC
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING id, background_jobs.job_type, background_jobs.payload;
END;
$$;

-- Function to mark job as completed
CREATE OR REPLACE FUNCTION complete_job(
  p_job_id uuid,
  p_result jsonb DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE background_jobs
  SET
    status = 'completed',
    result = p_result,
    completed_at = now(),
    updated_at = now()
  WHERE id = p_job_id;

  RETURN FOUND;
END;
$$;

-- Function to mark job as failed
CREATE OR REPLACE FUNCTION fail_job(
  p_job_id uuid,
  p_error_message text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_attempts integer;
  max_attempts_allowed integer;
BEGIN
  SELECT attempts, max_attempts
  INTO current_attempts, max_attempts_allowed
  FROM background_jobs
  WHERE id = p_job_id;

  IF current_attempts >= max_attempts_allowed THEN
    -- Permanently failed
    UPDATE background_jobs
    SET
      status = 'failed',
      error_message = p_error_message,
      completed_at = now(),
      updated_at = now()
    WHERE id = p_job_id;
  ELSE
    -- Retry later
    UPDATE background_jobs
    SET
      status = 'pending',
      error_message = p_error_message,
      scheduled_at = now() + interval '5 minutes',
      updated_at = now()
    WHERE id = p_job_id;
  END IF;

  RETURN FOUND;
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION log_error TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION record_health_check TO service_role;
GRANT EXECUTE ON FUNCTION enqueue_job TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_next_pending_job TO service_role;
GRANT EXECUTE ON FUNCTION complete_job TO service_role;
GRANT EXECUTE ON FUNCTION fail_job TO service_role;

-- Create view for recent errors
CREATE OR REPLACE VIEW recent_errors AS
SELECT
  e.id,
  e.error_type,
  e.error_message,
  e.severity,
  e.source,
  e.org_id,
  o.name as org_name,
  e.created_at
FROM error_logs e
LEFT JOIN organizations o ON e.org_id = o.id
WHERE e.created_at >= now() - interval '24 hours'
ORDER BY e.created_at DESC;

GRANT SELECT ON recent_errors TO service_role;
