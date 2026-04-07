/*
  # Simplify Pricing to Single Tier Subscription Model

  ## Overview
  This migration simplifies the subscription pricing from a 4-tier system 
  (Free, Starter, Professional, Enterprise) to a single subscription plan at £39.99/month 
  with a 1-month free trial. All features are included in this single tier.

  ## Changes

  ### 1. New Subscription Plan
  Creates a new "Pro" plan with:
    - Price: £39.99 per month (no yearly option needed)
    - Trial: 30 days (1 month) free
    - Features: All 10 premium features included:
      * Scan2Tray - Scan items into tray locations
      * Scan2Box - Scan items into boxes
      * Item Management - Track and manage all items
      * Box Management - Organize shipping boxes
      * Reports & Analytics - Comprehensive reporting
      * Warehouse Management - Multi-location support
      * Upload CSV/PDF - Bulk order imports
      * Broadcast Manager - Customer messaging system
      * Whatnot Postage - Integrated shipping labels
      * Barcode Generator - Generate custom barcodes
      * Whatnot Product Lister - Product listing automation
    - Limits: Generous/unlimited for all features

  ### 2. Legacy Plans
  - Marks existing 4-tier plans (Free, Starter, Professional, Enterprise) as inactive
  - Existing subscriptions remain intact for grandfathered customers
  - No new signups allowed for old plans

  ## Important Notes
  - Existing customers on old plans are NOT migrated automatically
  - Lifetime plan holders remain unaffected
  - Trial period is automatically applied via Stripe
  - All new signups after this migration get the Pro plan with 1-month trial
*/

-- Add the new single-tier "Pro" subscription plan
INSERT INTO subscription_plans (
  name, 
  slug, 
  description, 
  price_monthly, 
  price_yearly, 
  sort_order, 
  is_active,
  features, 
  limits
)
VALUES (
  'Pro',
  'pro',
  'Complete scanning solution with all features included. Start with 1 month free!',
  39.99,
  39.99,
  5,
  true,
  jsonb_build_array(
    'Scan2Tray - Scan items into tray locations',
    'Scan2Box - Pack items into shipping boxes',
    'Item Management - Track and organize all inventory',
    'Box Management - Manage shipping boxes efficiently',
    'Reports & Analytics - Comprehensive insights and data',
    'Warehouse Management - Multi-location warehouse support',
    'Upload CSV/PDF - Bulk import orders from files',
    'Broadcast Manager - Send messages to customers',
    'Whatnot Postage - Generate shipping labels instantly',
    'Barcode Number Generator - Create custom barcodes',
    'Whatnot Product Lister - Automate product listings'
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
  )
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price_monthly = EXCLUDED.price_monthly,
  price_yearly = EXCLUDED.price_yearly,
  features = EXCLUDED.features,
  limits = EXCLUDED.limits,
  is_active = EXCLUDED.is_active,
  updated_at = now();

-- Mark old 4-tier plans as inactive (but preserve for existing customers)
UPDATE subscription_plans
SET 
  is_active = false,
  updated_at = now()
WHERE slug IN ('free', 'starter', 'professional', 'enterprise');

-- Keep lifetime plan active (for special/grandfathered accounts)
UPDATE subscription_plans
SET 
  is_active = true,
  updated_at = now()
WHERE slug = 'lifetime';

-- Create a view for easy plan retrieval
CREATE OR REPLACE VIEW active_subscription_plans AS
SELECT 
  id,
  name,
  slug,
  description,
  price_monthly,
  price_yearly,
  features,
  limits,
  sort_order,
  created_at,
  updated_at
FROM subscription_plans
WHERE is_active = true
ORDER BY sort_order;

-- Add comment to the view
COMMENT ON VIEW active_subscription_plans IS 'Shows only active subscription plans available for new signups';
