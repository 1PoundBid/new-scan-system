/*
  # Single Pro Plan Pricing Model - £39.99/month

  ## Overview
  This migration implements a simplified single-tier pricing model:
  - Single "Pro" plan at £39.99 per month
  - 1 month (30 days) free trial
  - Payment method required at signup
  - All features included
  - No free tier

  ## Changes

  ### 1. Deactivate All Existing Plans
  Marks all previous plans (free, starter, professional, enterprise) as inactive
  to prevent new signups on old pricing tiers.

  ### 2. Create/Update Single Pro Plan
  - Name: Pro
  - Price: £39.99/month
  - Trial: 30 days
  - All features included with unlimited or very high limits
  - This is the ONLY active plan for new customers

  ### 3. Features Included
  - Scan2Tray - Scan items into tray locations
  - Scan2Box - Pack items into shipping boxes
  - Item Management - Track all inventory
  - Box Management - Organize shipping boxes
  - Reports & Analytics - Comprehensive insights
  - Warehouse Management - Multi-location support
  - Upload CSV/PDF - Bulk import orders
  - Broadcast Manager - Customer messaging
  - Whatnot Postage - Generate shipping labels
  - Barcode Generator - Create custom barcodes
  - Whatnot Product Lister - Automate listings
  - Unlimited orders and team members
  - Unlimited data retention
  - Priority email support

  ## Important Notes
  - All new signups will be on the Pro plan with 1-month trial
  - Payment method must be collected during signup (via Stripe)
  - After 30 days, subscription automatically converts to paid at £39.99/month
  - No free tier option exists anymore
  - Users must subscribe to use the platform
*/

-- Deactivate ALL existing plans
UPDATE subscription_plans
SET
  is_active = false,
  updated_at = now()
WHERE slug IN ('free', 'starter', 'professional', 'enterprise', 'lifetime');

-- Create or update the single Pro plan
INSERT INTO subscription_plans (
  name,
  slug,
  description,
  price_monthly,
  price_yearly,
  sort_order,
  is_active,
  features,
  limits,
  trial_days
)
VALUES (
  'Pro',
  'pro',
  'Complete scanning solution with everything included. Start with 1 month free trial!',
  39.99,
  NULL, -- No yearly pricing, monthly only
  1,
  true,
  jsonb_build_array(
    'Scan2Tray - Scan items into tray locations',
    'Scan2Box - Pack items into shipping boxes',
    'Item Management - Track all inventory',
    'Box Management - Organize shipping boxes',
    'Reports & Analytics - Comprehensive insights',
    'Warehouse Management - Multi-location support',
    'Upload CSV/PDF - Bulk import orders',
    'Broadcast Manager - Customer messaging',
    'Whatnot Postage - Generate shipping labels',
    'Barcode Generator - Create custom barcodes',
    'Whatnot Product Lister - Automate listings',
    'Unlimited orders and team members',
    'Unlimited data retention',
    'Priority email support'
  ),
  jsonb_build_object(
    'orders_per_month', -1,
    'users', -1,
    'data_retention_days', -1,
    'api_calls_per_day', -1,
    'csv_uploads_per_month', -1,
    'pdf_uploads_per_month', -1,
    'broadcast_messages_per_month', -1,
    'warehouse_locations', -1
  ),
  30 -- 30 days (1 month) free trial
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price_monthly = EXCLUDED.price_monthly,
  price_yearly = EXCLUDED.price_yearly,
  features = EXCLUDED.features,
  limits = EXCLUDED.limits,
  is_active = EXCLUDED.is_active,
  trial_days = EXCLUDED.trial_days,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

-- Create a view for the active plan (should only return Pro plan)
CREATE OR REPLACE VIEW active_subscription_plan AS
SELECT
  id,
  name,
  slug,
  description,
  price_monthly,
  price_yearly,
  features,
  limits,
  trial_days,
  sort_order,
  created_at,
  updated_at
FROM subscription_plans
WHERE is_active = true
  AND slug = 'pro'
ORDER BY sort_order
LIMIT 1;

-- Add comment to the view
COMMENT ON VIEW active_subscription_plan IS 'The single active Pro subscription plan at £39.99/month with 1-month free trial';

-- Add function to get the Pro plan details
CREATE OR REPLACE FUNCTION get_pro_plan()
RETURNS TABLE (
  id uuid,
  name text,
  slug text,
  description text,
  price_monthly numeric,
  trial_days integer,
  features jsonb,
  limits jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    sp.id,
    sp.name,
    sp.slug,
    sp.description,
    sp.price_monthly,
    sp.trial_days,
    sp.features,
    sp.limits
  FROM subscription_plans sp
  WHERE sp.slug = 'pro'
    AND sp.is_active = true
  LIMIT 1;
END;
$$;

COMMENT ON FUNCTION get_pro_plan() IS 'Returns the active Pro plan details for subscription signup';
