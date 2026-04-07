/*
  # Fix Critical Workflow RLS Policies

  1. Problem
    - Items, boxes, and other core workflow tables have RLS but no policies
    - Upload and scanning workflows are blocked
    
  2. Solution
    - Add policies for tables with org_id
    - Service role gets full access
    - Authenticated users access only their organization's data
*/

-- =============================================================================
-- ITEMS TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON items;
DROP POLICY IF EXISTS "Org members can view items" ON items;
DROP POLICY IF EXISTS "Org members can insert items" ON items;
DROP POLICY IF EXISTS "Org members can update items" ON items;
DROP POLICY IF EXISTS "Org members can delete items" ON items;

CREATE POLICY "Service role full access" ON items FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view items" ON items FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can insert items" ON items FOR INSERT TO authenticated
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can update items" ON items FOR UPDATE TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can delete items" ON items FOR DELETE TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- BOXES TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON boxes;
DROP POLICY IF EXISTS "Org members can view boxes" ON boxes;
DROP POLICY IF EXISTS "Org members can insert boxes" ON boxes;
DROP POLICY IF EXISTS "Org members can update boxes" ON boxes;
DROP POLICY IF EXISTS "Org members can delete boxes" ON boxes;

CREATE POLICY "Service role full access" ON boxes FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view boxes" ON boxes FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can insert boxes" ON boxes FOR INSERT TO authenticated
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can update boxes" ON boxes FOR UPDATE TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can delete boxes" ON boxes FOR DELETE TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- ITEM_HISTORY TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON item_history;
DROP POLICY IF EXISTS "Org members can view item_history" ON item_history;
DROP POLICY IF EXISTS "Org members can insert item_history" ON item_history;

CREATE POLICY "Service role full access" ON item_history FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view item_history" ON item_history FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can insert item_history" ON item_history FOR INSERT TO authenticated
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- SCAN_LOGS TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON scan_logs;
DROP POLICY IF EXISTS "Org members can view scan_logs" ON scan_logs;
DROP POLICY IF EXISTS "Org members can insert scan_logs" ON scan_logs;

CREATE POLICY "Service role full access" ON scan_logs FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view scan_logs" ON scan_logs FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can insert scan_logs" ON scan_logs FOR INSERT TO authenticated
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- WAREHOUSE_LOCATIONS TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON warehouse_locations;
DROP POLICY IF EXISTS "Org members can view warehouse_locations" ON warehouse_locations;
DROP POLICY IF EXISTS "Org members can insert warehouse_locations" ON warehouse_locations;
DROP POLICY IF EXISTS "Org members can update warehouse_locations" ON warehouse_locations;
DROP POLICY IF EXISTS "Org members can delete warehouse_locations" ON warehouse_locations;

CREATE POLICY "Service role full access" ON warehouse_locations FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view warehouse_locations" ON warehouse_locations FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can insert warehouse_locations" ON warehouse_locations FOR INSERT TO authenticated
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can update warehouse_locations" ON warehouse_locations FOR UPDATE TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can delete warehouse_locations" ON warehouse_locations FOR DELETE TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- PENDING_BARCODE_LABELS TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON pending_barcode_labels;
DROP POLICY IF EXISTS "Org members can manage pending_barcode_labels" ON pending_barcode_labels;

CREATE POLICY "Service role full access" ON pending_barcode_labels FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can manage pending_barcode_labels" ON pending_barcode_labels FOR ALL TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- BIN_COUNTERS TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON bin_counters;
DROP POLICY IF EXISTS "Org members can manage bin_counters" ON bin_counters;

CREATE POLICY "Service role full access" ON bin_counters FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can manage bin_counters" ON bin_counters FOR ALL TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- BUY_IT_NOW_COUNTERS TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON buy_it_now_counters;
DROP POLICY IF EXISTS "Org members can manage buy_it_now_counters" ON buy_it_now_counters;

CREATE POLICY "Service role full access" ON buy_it_now_counters FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can manage buy_it_now_counters" ON buy_it_now_counters FOR ALL TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- USAGE_TRACKING TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON usage_tracking;
DROP POLICY IF EXISTS "Org members can view usage_tracking" ON usage_tracking;
DROP POLICY IF EXISTS "Org members can insert usage_tracking" ON usage_tracking;
DROP POLICY IF EXISTS "Org members can update usage_tracking" ON usage_tracking;

CREATE POLICY "Service role full access" ON usage_tracking FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view usage_tracking" ON usage_tracking FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can insert usage_tracking" ON usage_tracking FOR INSERT TO authenticated
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

CREATE POLICY "Org members can update usage_tracking" ON usage_tracking FOR UPDATE TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()))
WITH CHECK (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- ORGANIZATION_SUBSCRIPTIONS TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON organization_subscriptions;
DROP POLICY IF EXISTS "Org members can view organization_subscriptions" ON organization_subscriptions;

CREATE POLICY "Service role full access" ON organization_subscriptions FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Org members can view organization_subscriptions" ON organization_subscriptions FOR SELECT TO authenticated
USING (org_id IN (SELECT org_id FROM organization_members WHERE user_id = auth.uid()));

-- =============================================================================
-- USER_PROFILES TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON user_profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;

CREATE POLICY "Service role full access" ON user_profiles FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Users can view own profile" ON user_profiles FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can insert own profile" ON user_profiles FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own profile" ON user_profiles FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- =============================================================================
-- SUBSCRIPTION_PLANS TABLE
-- =============================================================================

DROP POLICY IF EXISTS "Service role full access" ON subscription_plans;
DROP POLICY IF EXISTS "Everyone can view subscription_plans" ON subscription_plans;

CREATE POLICY "Service role full access" ON subscription_plans FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Everyone can view subscription_plans" ON subscription_plans FOR SELECT TO authenticated
USING (true);
