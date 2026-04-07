-- =====================================================
-- SCAN2TRAY DATABASE MIGRATION - RLS POLICIES
-- =====================================================
-- This file contains all Row Level Security policies
-- Run AFTER schema creation (01-complete-schema.sql)
-- =====================================================

-- Enable RLS on all tables (already done in schema, but ensures it)
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- Note: RLS policies are already included in the complete schema file
-- This file serves as a reference and can be used to re-apply policies if needed

-- For full policy definitions, see: 01-complete-schema.sql
-- The schema file contains all CREATE POLICY statements

