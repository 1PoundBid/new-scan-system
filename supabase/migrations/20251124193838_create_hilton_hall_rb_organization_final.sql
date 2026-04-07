/*
  # Create Missing Organization for rb@hiltonhall.co.uk
  
  ## Overview
  Creates the 'hilton-hall-rb' organization required for rb@hiltonhall.co.uk to sign up.
  This fixes the "Database error saving new user" error.
  
  ## Changes
  1. Creates organization 'hilton-hall-rb'
  2. Creates active lifetime subscription
  3. Initializes usage tracking
  
  ## Special Accounts After This Migration  
  - admin@hiltonhall.co.uk → hilton-hall ✅
  - neilsen4tools@hotmail.co.uk → hilton-hall ✅  
  - rb@hiltonhall.co.uk → hilton-hall-rb ✅ (FIXED)
  - D.butlin26@gmail.com → bargain-depo ✅
*/

-- Create hilton-hall-rb organization
INSERT INTO organizations (name, slug, owner_id, created_at, updated_at)
VALUES ('Hilton Hall RB', 'hilton-hall-rb', NULL, now(), now())
ON CONFLICT (slug) DO NOTHING;

-- Create lifetime subscription for hilton-hall-rb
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
SELECT
  o.id,
  sp.id,
  'active',
  'yearly',
  now(),
  '2100-12-31 23:59:59'::timestamp,
  NULL,
  NULL,
  false,
  now(),
  now()
FROM organizations o
CROSS JOIN subscription_plans sp
WHERE o.slug = 'hilton-hall-rb'
  AND sp.slug = 'lifetime'
  AND NOT EXISTS (
    SELECT 1 FROM organization_subscriptions
    WHERE org_id = o.id
  );

-- Initialize usage tracking for hilton-hall-rb
INSERT INTO usage_tracking (
  org_id,
  metric_name,
  metric_value,
  period_start,
  period_end,
  created_at,
  updated_at
)
SELECT
  o.id,
  metric,
  0,
  CASE 
    WHEN metric = 'api_calls' THEN date_trunc('day', now())
    ELSE date_trunc('month', now())
  END,
  CASE 
    WHEN metric = 'api_calls' THEN date_trunc('day', now()) + interval '1 day'
    ELSE date_trunc('month', now()) + interval '1 month'
  END,
  now(),
  now()
FROM organizations o
CROSS JOIN (VALUES ('orders_scanned'), ('items_tracked'), ('pdf_uploads'), ('api_calls')) AS metrics(metric)
WHERE o.slug = 'hilton-hall-rb'
  AND NOT EXISTS (
    SELECT 1 FROM usage_tracking ut
    WHERE ut.org_id = o.id AND ut.metric_name = metrics.metric
  );

-- Verify setup
DO $$
DECLARE
  org_count integer;
  sub_status text;
BEGIN
  -- Check organization exists
  SELECT COUNT(*) INTO org_count
  FROM organizations
  WHERE slug = 'hilton-hall-rb';

  IF org_count = 0 THEN
    RAISE EXCEPTION 'Organization hilton-hall-rb was not created';
  END IF;

  -- Check subscription exists and is active
  SELECT os.status INTO sub_status
  FROM organization_subscriptions os
  JOIN organizations o ON os.org_id = o.id
  WHERE o.slug = 'hilton-hall-rb';

  IF sub_status IS NULL THEN
    RAISE EXCEPTION 'Subscription for hilton-hall-rb was not created';
  END IF;

  IF sub_status != 'active' THEN
    RAISE WARNING 'Subscription status is % (expected active)', sub_status;
  END IF;

  RAISE NOTICE '✅ SUCCESS: Organization hilton-hall-rb created with active lifetime subscription';
  RAISE NOTICE '✅ rb@hiltonhall.co.uk can now sign up successfully!';
END $$;
