/*
  # Add PDF/CSV Upload Limits to Subscription System

  ## Overview
  This migration adds PDF/CSV upload tracking and limits to the subscription system.
  It transitions from order-based limits to upload-based limits while maintaining
  backward compatibility with existing order tracking.

  ## Changes Made

  ### 1. Update subscription_plans table
  - Add pdf_uploads_per_month to limits jsonb for all plans
  - Update plan features to reflect upload-based limits

  ### 2. Update pdf_uploads table
  - Add org_id foreign key for multi-tenant tracking
  - Add indexes for efficient querying
  - Update RLS policies for organization boundaries

  ### 3. Create new database function
  - check_pdf_upload_limit: checks if organization can upload more files this month
  - Returns usage information and warning levels

  ### 4. Update usage tracking
  - Add pdf_uploads metric type to track file uploads
  - Initialize tracking for existing organizations

  ### 5. Update views
  - Extend organization_limits view to include PDF upload limits

  ## Security
  - All changes maintain RLS policies
  - Organization boundaries are enforced
  - Authenticated access required for modifications

  ## Notes
  - Upload limits are separate from order limits
  - One PDF/CSV upload may contain multiple orders
  - Free tier: 5 uploads/month
  - Starter tier: 15 uploads/month
  - Professional tier: 35 uploads/month
  - Enterprise tier: Unlimited uploads
*/

-- First, add org_id to pdf_uploads table if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'pdf_uploads' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE pdf_uploads ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Add indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_org_id ON pdf_uploads(org_id);
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_org_created ON pdf_uploads(org_id, created_at DESC);

-- Update existing pdf_uploads to link to legacy organization if they have no org_id
DO $$
DECLARE
  legacy_org_id uuid;
BEGIN
  SELECT id INTO legacy_org_id FROM organizations WHERE slug = 'legacy' LIMIT 1;

  IF legacy_org_id IS NOT NULL THEN
    UPDATE pdf_uploads
    SET org_id = legacy_org_id
    WHERE org_id IS NULL;
  END IF;
END $$;

-- Update RLS policies for pdf_uploads to respect organization boundaries
DROP POLICY IF EXISTS "Public can view uploads" ON pdf_uploads;
DROP POLICY IF EXISTS "Public can insert uploads" ON pdf_uploads;
DROP POLICY IF EXISTS "Public can update uploads" ON pdf_uploads;
DROP POLICY IF EXISTS "Public can delete uploads" ON pdf_uploads;

-- New RLS policies for pdf_uploads
CREATE POLICY "Org members can view their uploads"
  ON pdf_uploads FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Org members can insert uploads"
  ON pdf_uploads FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Org members can update their uploads"
  ON pdf_uploads FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Org members can delete their uploads"
  ON pdf_uploads FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

-- Update subscription plans to include pdf_uploads_per_month in limits
UPDATE subscription_plans
SET
  limits = limits || '{"pdf_uploads_per_month": 5}'::jsonb,
  features = CASE
    WHEN slug = 'free' THEN '["Up to 5 PDF/CSV file uploads per month", "Single user", "Basic scanning features", "Email support", "7-day data retention"]'::jsonb
    ELSE features
  END,
  updated_at = now()
WHERE slug = 'free';

UPDATE subscription_plans
SET
  limits = limits || '{"pdf_uploads_per_month": 15}'::jsonb,
  features = '["14-day free trial", "15 PDF/CSV uploads per month", "Up to 3 users", "Priority email support", "30-day data retention", "Basic analytics"]'::jsonb,
  updated_at = now()
WHERE slug = 'starter';

UPDATE subscription_plans
SET
  limits = limits || '{"pdf_uploads_per_month": 35}'::jsonb,
  features = '["14-day free trial", "35 PDF/CSV uploads per month", "Up to 10 users", "Priority support with live chat", "90-day data retention", "Advanced analytics"]'::jsonb,
  updated_at = now()
WHERE slug = 'professional';

UPDATE subscription_plans
SET
  limits = limits || '{"pdf_uploads_per_month": -1}'::jsonb,
  features = '["14-day free trial", "Unlimited PDF/CSV uploads per month", "Unlimited users", "24/7 phone support", "Unlimited data retention", "Custom analytics", "White-label options"]'::jsonb,
  updated_at = now()
WHERE slug = 'enterprise';

-- Create function to check PDF upload limit
CREATE OR REPLACE FUNCTION check_pdf_upload_limit(org_uuid uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_month_start timestamptz;
  current_month_end timestamptz;
  upload_count integer;
  upload_limit integer;
  result jsonb;
BEGIN
  -- Calculate current month boundaries
  current_month_start := date_trunc('month', CURRENT_TIMESTAMP);
  current_month_end := date_trunc('month', CURRENT_TIMESTAMP) + interval '1 month';

  -- Get upload count for current month
  SELECT COUNT(*)
  INTO upload_count
  FROM pdf_uploads
  WHERE org_id = org_uuid
    AND created_at >= current_month_start
    AND created_at < current_month_end
    AND status IN ('completed', 'processing');

  -- Get upload limit from subscription
  SELECT
    CASE
      WHEN sp.limits->>'pdf_uploads_per_month' = '-1' THEN -1
      WHEN sp.limits->>'pdf_uploads_per_month' IS NULL THEN 5
      ELSE (sp.limits->>'pdf_uploads_per_month')::integer
    END
  INTO upload_limit
  FROM organization_subscriptions os
  JOIN subscription_plans sp ON os.plan_id = sp.id
  WHERE os.org_id = org_uuid
    AND os.status IN ('active', 'trialing')
  LIMIT 1;

  -- If no subscription found, use free tier limit
  IF upload_limit IS NULL THEN
    upload_limit := 5;
  END IF;

  -- Build result
  result := jsonb_build_object(
    'allowed', (upload_limit = -1 OR upload_count < upload_limit),
    'current_usage', upload_count,
    'limit', upload_limit,
    'unlimited', (upload_limit = -1),
    'percentage', CASE
      WHEN upload_limit = -1 THEN 0
      WHEN upload_limit = 0 THEN 100
      ELSE ROUND((upload_count::numeric / upload_limit::numeric) * 100, 2)
    END,
    'warning_level', CASE
      WHEN upload_limit = -1 THEN 'none'
      WHEN upload_count::numeric / upload_limit::numeric >= 1.0 THEN 'exceeded'
      WHEN upload_count::numeric / upload_limit::numeric >= 0.9 THEN 'critical'
      WHEN upload_count::numeric / upload_limit::numeric >= 0.8 THEN 'warning'
      ELSE 'ok'
    END
  );

  RETURN result;
END;
$$;

-- Initialize PDF upload tracking for existing organizations
DO $$
DECLARE
  org_record RECORD;
BEGIN
  FOR org_record IN
    SELECT id FROM organizations
  LOOP
    INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end)
    VALUES (
      org_record.id,
      'pdf_uploads',
      0,
      date_trunc('month', now()),
      date_trunc('month', now()) + interval '1 month'
    )
    ON CONFLICT (org_id, metric_name, period_start) DO NOTHING;
  END LOOP;
END $$;

-- Update organization_limits view to include PDF upload limits
DROP VIEW IF EXISTS organization_limits;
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
  (sp.limits->>'pdf_uploads_per_month')::integer as pdf_upload_limit,
  os.status as subscription_status,
  os.current_period_end
FROM organizations o
LEFT JOIN organization_subscriptions os ON o.id = os.org_id AND os.status IN ('active', 'trialing')
LEFT JOIN subscription_plans sp ON os.plan_id = sp.id;

-- Grant access to the view
GRANT SELECT ON organization_limits TO authenticated;

-- Add comment explaining the relationship between uploads and orders
COMMENT ON FUNCTION check_pdf_upload_limit IS 'Checks if organization can upload more PDF/CSV files this month. Note: One upload may contain multiple orders. This tracks file uploads, not individual orders.';
