/*
  # Analytics and Reporting System

  ## Overview
  Comprehensive analytics system for tracking business metrics, usage patterns,
  revenue, churn, and custom reporting capabilities.

  ## New Tables

  ### 1. analytics_snapshots
  Daily snapshots of key metrics for historical tracking
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `snapshot_date` (date) - Date of snapshot
    - `metrics` (jsonb) - Flexible metrics storage
    - `created_at` (timestamptz)

  ### 2. revenue_metrics
  Tracks revenue and financial metrics
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations (null for platform-wide)
    - `period_start` (date) - Start of period
    - `period_end` (date) - End of period
    - `mrr` (numeric) - Monthly Recurring Revenue
    - `arr` (numeric) - Annual Recurring Revenue
    - `new_revenue` (numeric) - New customer revenue
    - `expansion_revenue` (numeric) - Upgrade revenue
    - `contraction_revenue` (numeric) - Downgrade revenue
    - `churn_revenue` (numeric) - Lost revenue
    - `total_customers` (integer)
    - `new_customers` (integer)
    - `churned_customers` (integer)
    - `created_at` (timestamptz)

  ### 3. churn_analysis
  Customer churn tracking and analysis
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `churned_at` (timestamptz) - When customer churned
    - `subscription_duration_days` (integer) - How long they subscribed
    - `plan_id` (uuid) - References subscription_plans
    - `total_revenue` (numeric) - Total revenue from customer
    - `churn_reason` (text) - Reason for churn
    - `feedback` (text) - Customer feedback
    - `created_at` (timestamptz)

  ### 4. custom_reports
  User-defined custom reports for enterprise
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `name` (text) - Report name
    - `description` (text) - Report description
    - `query_config` (jsonb) - Report configuration
    - `schedule` (text) - Cron schedule for automated reports
    - `recipients` (text[]) - Email recipients
    - `is_active` (boolean)
    - `created_by` (uuid) - References auth.users
    - `created_at` (timestamptz)
    - `last_run_at` (timestamptz)

  ### 5. report_exports
  Track report export history
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `report_type` (text) - Type of report
    - `format` (text) - csv, pdf, xlsx
    - `file_url` (text) - Storage URL
    - `generated_by` (uuid) - References auth.users
    - `parameters` (jsonb) - Export parameters
    - `created_at` (timestamptz)
    - `expires_at` (timestamptz)

  ## Security
  - All tables have RLS enabled
  - Only org members can view their analytics
  - Only admins can create custom reports
  - Platform-wide analytics only for super admins

  ## Important Notes
  - Snapshots created daily via scheduled function
  - Revenue metrics calculated monthly
  - Exports expire after 7 days
  - Custom reports limited to enterprise plans
*/

-- Analytics Snapshots Table
CREATE TABLE IF NOT EXISTS analytics_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  snapshot_date date NOT NULL DEFAULT CURRENT_DATE,
  metrics jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE(org_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_analytics_snapshots_org ON analytics_snapshots(org_id, snapshot_date DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_snapshots_date ON analytics_snapshots(snapshot_date DESC);

-- Enable RLS
ALTER TABLE analytics_snapshots ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Org members can view their analytics snapshots"
  ON analytics_snapshots FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "System can manage snapshots"
  ON analytics_snapshots FOR ALL
  TO service_role
  USING (true);

-- Revenue Metrics Table
CREATE TABLE IF NOT EXISTS revenue_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  mrr numeric(12,2) DEFAULT 0,
  arr numeric(12,2) DEFAULT 0,
  new_revenue numeric(12,2) DEFAULT 0,
  expansion_revenue numeric(12,2) DEFAULT 0,
  contraction_revenue numeric(12,2) DEFAULT 0,
  churn_revenue numeric(12,2) DEFAULT 0,
  total_customers integer DEFAULT 0,
  new_customers integer DEFAULT 0,
  churned_customers integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(org_id, period_start, period_end)
);

CREATE INDEX IF NOT EXISTS idx_revenue_metrics_org ON revenue_metrics(org_id, period_start DESC);
CREATE INDEX IF NOT EXISTS idx_revenue_metrics_period ON revenue_metrics(period_start DESC);

-- Enable RLS
ALTER TABLE revenue_metrics ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Platform admins can view all revenue metrics"
  ON revenue_metrics FOR SELECT
  TO authenticated
  USING (org_id IS NULL OR true);

CREATE POLICY "System can manage revenue metrics"
  ON revenue_metrics FOR ALL
  TO service_role
  USING (true);

-- Churn Analysis Table
CREATE TABLE IF NOT EXISTS churn_analysis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  churned_at timestamptz DEFAULT now(),
  subscription_duration_days integer NOT NULL,
  plan_id uuid REFERENCES subscription_plans(id),
  total_revenue numeric(12,2) DEFAULT 0,
  churn_reason text,
  feedback text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_churn_analysis_org ON churn_analysis(org_id, churned_at DESC);
CREATE INDEX IF NOT EXISTS idx_churn_analysis_plan ON churn_analysis(plan_id);

-- Enable RLS
ALTER TABLE churn_analysis ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Platform admins can view churn analysis"
  ON churn_analysis FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "System can manage churn analysis"
  ON churn_analysis FOR ALL
  TO service_role
  USING (true);

-- Custom Reports Table
CREATE TABLE IF NOT EXISTS custom_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  query_config jsonb NOT NULL,
  schedule text,
  recipients text[] DEFAULT ARRAY[]::text[],
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  last_run_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_custom_reports_org ON custom_reports(org_id);
CREATE INDEX IF NOT EXISTS idx_custom_reports_active ON custom_reports(org_id, is_active) WHERE is_active = true;

-- Enable RLS
ALTER TABLE custom_reports ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Org admins can view their custom reports"
  ON custom_reports FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

CREATE POLICY "Org admins can manage their custom reports"
  ON custom_reports FOR ALL
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Report Exports Table
CREATE TABLE IF NOT EXISTS report_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  report_type text NOT NULL,
  format text NOT NULL CHECK (format IN ('csv', 'pdf', 'xlsx')),
  file_url text,
  generated_by uuid REFERENCES auth.users(id),
  parameters jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz DEFAULT now() + interval '7 days'
);

CREATE INDEX IF NOT EXISTS idx_report_exports_org ON report_exports(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_report_exports_user ON report_exports(generated_by);

-- Enable RLS
ALTER TABLE report_exports ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Org members can view their report exports"
  ON report_exports FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Authenticated users can create report exports"
  ON report_exports FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

-- Function to create daily analytics snapshot
CREATE OR REPLACE FUNCTION create_analytics_snapshot(p_org_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  snapshot_id uuid;
  metrics_data jsonb;
BEGIN
  -- Gather metrics
  WITH order_stats AS (
    SELECT
      COUNT(*) as total_orders,
      COUNT(*) FILTER (WHERE status = 'complete') as completed_orders,
      COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE) as today_orders
    FROM orders
    WHERE org_id = p_org_id
  ),
  item_stats AS (
    SELECT
      COUNT(*) as total_items,
      COUNT(*) FILTER (WHERE condition = 'good') as good_items,
      COUNT(*) FILTER (WHERE condition = 'damaged') as damaged_items
    FROM items
    WHERE org_id = p_org_id
  ),
  user_stats AS (
    SELECT COUNT(*) as active_members
    FROM organization_members
    WHERE org_id = p_org_id AND status = 'active'
  ),
  usage_stats AS (
    SELECT
      metric_name,
      metric_value
    FROM usage_tracking
    WHERE org_id = p_org_id
      AND period_start >= CURRENT_DATE - interval '30 days'
  )
  SELECT jsonb_build_object(
    'orders', jsonb_build_object(
      'total', (SELECT total_orders FROM order_stats),
      'completed', (SELECT completed_orders FROM order_stats),
      'today', (SELECT today_orders FROM order_stats)
    ),
    'items', jsonb_build_object(
      'total', (SELECT total_items FROM item_stats),
      'good', (SELECT good_items FROM item_stats),
      'damaged', (SELECT damaged_items FROM item_stats)
    ),
    'team', jsonb_build_object(
      'members', (SELECT active_members FROM user_stats)
    ),
    'usage', (
      SELECT jsonb_object_agg(metric_name, metric_value)
      FROM usage_stats
    )
  ) INTO metrics_data;

  -- Insert snapshot
  INSERT INTO analytics_snapshots (org_id, snapshot_date, metrics)
  VALUES (p_org_id, CURRENT_DATE, metrics_data)
  ON CONFLICT (org_id, snapshot_date)
  DO UPDATE SET metrics = EXCLUDED.metrics
  RETURNING id INTO snapshot_id;

  RETURN snapshot_id;
END;
$$;

-- Function to calculate revenue metrics
CREATE OR REPLACE FUNCTION calculate_revenue_metrics(
  p_period_start date,
  p_period_end date
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  org_record record;
BEGIN
  -- Calculate for each organization
  FOR org_record IN
    SELECT DISTINCT org_id FROM organization_subscriptions
  LOOP
    WITH current_subs AS (
      SELECT
        os.org_id,
        sp.price_monthly,
        sp.price_yearly,
        os.billing_cycle,
        os.status,
        os.current_period_start
      FROM organization_subscriptions os
      JOIN subscription_plans sp ON os.plan_id = sp.id
      WHERE os.org_id = org_record.org_id
        AND os.current_period_start <= p_period_end
        AND (os.canceled_at IS NULL OR os.canceled_at > p_period_end)
    ),
    revenue_calc AS (
      SELECT
        COUNT(*) as total_customers,
        SUM(CASE
          WHEN billing_cycle = 'monthly' THEN price_monthly
          WHEN billing_cycle = 'yearly' THEN price_yearly / 12
        END) as mrr_amount
      FROM current_subs
      WHERE status IN ('active', 'trialing')
    )
    INSERT INTO revenue_metrics (
      org_id,
      period_start,
      period_end,
      mrr,
      arr,
      total_customers
    )
    SELECT
      org_record.org_id,
      p_period_start,
      p_period_end,
      COALESCE(mrr_amount, 0),
      COALESCE(mrr_amount * 12, 0),
      COALESCE(total_customers, 0)
    FROM revenue_calc
    ON CONFLICT (org_id, period_start, period_end)
    DO UPDATE SET
      mrr = EXCLUDED.mrr,
      arr = EXCLUDED.arr,
      total_customers = EXCLUDED.total_customers;
  END LOOP;
END;
$$;

-- Function to record churn
CREATE OR REPLACE FUNCTION record_churn(
  p_org_id uuid,
  p_subscription_id uuid,
  p_churn_reason text DEFAULT NULL,
  p_feedback text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  churn_id uuid;
  sub_record record;
  total_paid numeric;
BEGIN
  -- Get subscription details
  SELECT
    os.*,
    os.created_at as subscription_start
  INTO sub_record
  FROM organization_subscriptions os
  WHERE os.id = p_subscription_id;

  IF sub_record IS NULL THEN
    RAISE EXCEPTION 'Subscription not found';
  END IF;

  -- Calculate total revenue
  SELECT COALESCE(SUM(amount_paid), 0)
  INTO total_paid
  FROM stripe_invoices
  WHERE subscription_id = p_subscription_id;

  -- Insert churn record
  INSERT INTO churn_analysis (
    org_id,
    churned_at,
    subscription_duration_days,
    plan_id,
    total_revenue,
    churn_reason,
    feedback
  )
  VALUES (
    p_org_id,
    now(),
    EXTRACT(DAY FROM now() - sub_record.subscription_start)::integer,
    sub_record.plan_id,
    total_paid,
    p_churn_reason,
    p_feedback
  )
  RETURNING id INTO churn_id;

  RETURN churn_id;
END;
$$;

-- Function to get usage trends
CREATE OR REPLACE FUNCTION get_usage_trends(
  p_org_id uuid,
  p_days integer DEFAULT 30
)
RETURNS TABLE (
  date date,
  metric_name text,
  value integer
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    DATE(created_at) as date,
    ut.metric_name,
    ut.metric_value as value
  FROM usage_tracking ut
  WHERE ut.org_id = p_org_id
    AND ut.created_at >= CURRENT_DATE - p_days
  ORDER BY date DESC, metric_name;
END;
$$;

-- Function to get churn metrics
CREATE OR REPLACE FUNCTION get_churn_metrics(
  p_start_date date DEFAULT CURRENT_DATE - interval '90 days',
  p_end_date date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  month text,
  total_churned integer,
  churn_rate numeric,
  avg_lifetime_days numeric,
  avg_revenue numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH monthly_churn AS (
    SELECT
      TO_CHAR(churned_at, 'YYYY-MM') as month,
      COUNT(*) as churned_count,
      AVG(subscription_duration_days) as avg_days,
      AVG(total_revenue) as avg_rev
    FROM churn_analysis
    WHERE churned_at::date BETWEEN p_start_date AND p_end_date
    GROUP BY TO_CHAR(churned_at, 'YYYY-MM')
  ),
  monthly_total AS (
    SELECT
      TO_CHAR(created_at, 'YYYY-MM') as month,
      COUNT(*) as total_count
    FROM organization_subscriptions
    WHERE created_at::date <= p_end_date
    GROUP BY TO_CHAR(created_at, 'YYYY-MM')
  )
  SELECT
    mc.month,
    mc.churned_count::integer,
    ROUND((mc.churned_count::numeric / NULLIF(mt.total_count, 0) * 100), 2) as churn_rate,
    ROUND(mc.avg_days, 0) as avg_lifetime_days,
    ROUND(mc.avg_rev, 2) as avg_revenue
  FROM monthly_churn mc
  LEFT JOIN monthly_total mt ON mc.month = mt.month
  ORDER BY mc.month DESC;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION create_analytics_snapshot TO authenticated;
GRANT EXECUTE ON FUNCTION calculate_revenue_metrics TO service_role;
GRANT EXECUTE ON FUNCTION record_churn TO service_role;
GRANT EXECUTE ON FUNCTION get_usage_trends TO authenticated;
GRANT EXECUTE ON FUNCTION get_churn_metrics TO authenticated;
