-- ============================================================================
-- SCAN2TRAY TRANSACTIONAL DATA
-- Exported from OLD database (hpuierheanowsoqecryb)
-- Date: 2025-11-20
-- 
-- WARNING: This file is a TEMPLATE/PLACEHOLDER
-- The actual data is TOO LARGE to export via these tools
--
-- Table Statistics:
-- - orders: 221 rows
-- - items: 1,227 rows
-- - scan_logs: 110 rows
-- - item_history: 107 rows
-- - organization_members: 8 rows
-- - user_profiles: 8 rows
-- - user_preferences: 8 rows
-- - bin_counters: 4 rows
-- - usage_tracking: 32 rows
-- - support_conversations: 2 rows
-- - support_messages: 26 rows
-- - help_tips: 14 rows
-- - chatbot_knowledge_base: 6 rows
-- ============================================================================

-- ============================================================================
-- RECOMMENDED APPROACH: Use pg_dump for large data transfer
-- ============================================================================

-- Option 1: Use pg_dump to export each table individually
-- pg_dump -h hpuierheanowsoqecryb.supabase.co \
--   -U postgres -d postgres \
--   -t orders -t items -t scan_logs -t item_history \
--   --data-only --inserts \
--   -f data-orders-items-full.sql

-- Option 2: Use the Supabase dashboard SQL editor to:
-- 1. SELECT * FROM orders → Export as CSV
-- 2. SELECT * FROM items → Export as CSV  
-- 3. Import CSVs into new database using COPY command

-- Option 3: Use the migration script approach (RECOMMENDED)
-- See: migration-data.json or batch-import.js in project root

-- ============================================================================
-- SAMPLE DATA STRUCTURE (for reference)
-- ============================================================================

-- ORDERS table structure:
-- INSERT INTO orders (id, org_id, user_id, customer_number, box_size, tray_location, status, 
--   tracking_number, shipping_name, priority, assigned_box, hold_reason, notes, 
--   created_at, completed_at) VALUES (...);

-- ITEMS table structure:
-- INSERT INTO items (id, org_id, order_id, item_number, status, condition, location,
--   is_floor_item, item_type, generated_code, shipping_name, customer_initials,
--   notes, last_modified_by, scanned_to_tray_at, scanned_to_box_at, last_moved_at,
--   created_at) VALUES (...);

-- ============================================================================
-- IMPORTANT: Data Integrity Rules
-- ============================================================================

-- 1. Insert in correct order due to foreign keys:
--    organizations → orders → items → scan_logs/item_history

-- 2. Ensure org_id matches between related records

-- 3. Maintain UUID consistency across all tables

-- 4. Preserve all timestamps exactly as they are

-- ============================================================================
