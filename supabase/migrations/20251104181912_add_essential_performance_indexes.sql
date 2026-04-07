/*
  # Add Essential Performance Indexes

  1. Indexes Added
    - orders table indexes for common queries
    - items table indexes for lookups and filtering
    - boxes table indexes for status queries
    - warehouse_locations table indexes
    - organization_subscriptions table indexes
    - usage_tracking table indexes
    - product_listings table indexes
    - email and analytics table indexes

  2. Benefits
    - Faster query performance for dashboard
    - Improved filtering and search operations
    - Better performance for reports
    - Optimized join operations

  3. Notes
    - All indexes use IF NOT EXISTS to prevent errors
    - Indexes on frequently queried columns
    - Composite indexes for common patterns
*/

-- Orders table indexes
CREATE INDEX IF NOT EXISTS idx_orders_org_id_status 
  ON orders(org_id, status);

CREATE INDEX IF NOT EXISTS idx_orders_org_id_created_at 
  ON orders(org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_tracking_number 
  ON orders(tracking_number) WHERE tracking_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_user_id 
  ON orders(user_id);

CREATE INDEX IF NOT EXISTS idx_orders_tray_location 
  ON orders(tray_location) WHERE tray_location IS NOT NULL;

-- Items table indexes
CREATE INDEX IF NOT EXISTS idx_items_order_id 
  ON items(order_id);

CREATE INDEX IF NOT EXISTS idx_items_item_number 
  ON items(item_number);

CREATE INDEX IF NOT EXISTS idx_items_status 
  ON items(status);

CREATE INDEX IF NOT EXISTS idx_items_org_id 
  ON items(org_id);

CREATE INDEX IF NOT EXISTS idx_items_location 
  ON items(location) WHERE location IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_items_created_at 
  ON items(created_at DESC);

-- Boxes table indexes
CREATE INDEX IF NOT EXISTS idx_boxes_org_id_status 
  ON boxes(org_id, status);

CREATE INDEX IF NOT EXISTS idx_boxes_org_id_created_at 
  ON boxes(org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_boxes_order_id 
  ON boxes(order_id) WHERE order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_boxes_box_number 
  ON boxes(box_number);

-- Warehouse locations table indexes
CREATE INDEX IF NOT EXISTS idx_warehouse_locations_org_id_active 
  ON warehouse_locations(org_id, is_active);

CREATE INDEX IF NOT EXISTS idx_warehouse_locations_location_code 
  ON warehouse_locations(location_code);

-- Organization subscriptions table indexes
CREATE INDEX IF NOT EXISTS idx_organization_subscriptions_org_id_status 
  ON organization_subscriptions(org_id, status);

CREATE INDEX IF NOT EXISTS idx_organization_subscriptions_stripe_subscription_id 
  ON organization_subscriptions(stripe_subscription_id) WHERE stripe_subscription_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_organization_subscriptions_current_period_end 
  ON organization_subscriptions(current_period_end) WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_organization_subscriptions_trial_end 
  ON organization_subscriptions(trial_end) WHERE trial_end IS NOT NULL;

-- Usage tracking table indexes
CREATE INDEX IF NOT EXISTS idx_usage_tracking_org_id_created 
  ON usage_tracking(org_id, created_at DESC);

-- Organization members table indexes
CREATE INDEX IF NOT EXISTS idx_organization_members_user_id 
  ON organization_members(user_id);

CREATE INDEX IF NOT EXISTS idx_organization_members_org_id_role 
  ON organization_members(org_id, role);

-- User consent preferences table indexes
CREATE INDEX IF NOT EXISTS idx_user_consent_preferences_org_id 
  ON user_consent_preferences(org_id);

-- Product listings table indexes
CREATE INDEX IF NOT EXISTS idx_product_listings_org_id 
  ON product_listings(org_id);

CREATE INDEX IF NOT EXISTS idx_product_listings_barcode 
  ON product_listings(barcode);

CREATE INDEX IF NOT EXISTS idx_product_listings_created_at 
  ON product_listings(created_at DESC);

-- PDF uploads table indexes
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_org_id_status 
  ON pdf_uploads(org_id, status);

CREATE INDEX IF NOT EXISTS idx_pdf_uploads_created_at 
  ON pdf_uploads(created_at DESC);

-- Email queue table indexes
CREATE INDEX IF NOT EXISTS idx_email_queue_status_scheduled 
  ON email_queue(status, scheduled_for);

-- Broadcast emails table indexes
CREATE INDEX IF NOT EXISTS idx_broadcast_emails_org_id_status 
  ON broadcast_emails(org_id, status);