/*
  # Add Performance Indexes for Real-Time Progress Calculations

  1. Purpose
    - Optimize queries for real-time progress tracking across the application
    - Improve performance of status-based filtering on orders and items tables
    - Speed up organization-based queries for multi-tenant architecture
    - Enhance scan log retrieval for recent activity displays

  2. New Indexes
    - orders table: Composite indexes on (org_id, status) for fast filtering
    - items table: Composite indexes on (org_id, status) and (org_id, condition)
    - boxes table: Composite index on (org_id, status)
    - scan_logs table: Composite indexes for recent activity queries

  3. Benefits
    - Faster dashboard statistics loading
    - Reduced query latency for progress calculations
    - Improved real-time update performance
    - Better scalability for organizations with large datasets

  4. Notes
    - Indexes created with IF NOT EXISTS to prevent duplication
    - Existing data will benefit immediately from these indexes
    - All indexes support multi-tenant isolation by org_id
*/

CREATE INDEX IF NOT EXISTS idx_orders_org_status
  ON orders(org_id, status);

CREATE INDEX IF NOT EXISTS idx_orders_org_created
  ON orders(org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_items_org_status
  ON items(org_id, status);

CREATE INDEX IF NOT EXISTS idx_items_org_condition
  ON items(org_id, condition);

CREATE INDEX IF NOT EXISTS idx_items_org_status_condition
  ON items(org_id, status, condition);

CREATE INDEX IF NOT EXISTS idx_boxes_org_status
  ON boxes(org_id, status);

CREATE INDEX IF NOT EXISTS idx_scan_logs_org_type_time
  ON scan_logs(org_id, scan_type, scanned_at DESC);

CREATE INDEX IF NOT EXISTS idx_scan_logs_org_time
  ON scan_logs(org_id, scanned_at DESC);

CREATE INDEX IF NOT EXISTS idx_scan_logs_org_result
  ON scan_logs(org_id, result);
