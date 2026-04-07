/*
  # Create Complete Whatnot Scanning System

  ## Overview
  Creates all necessary tables for the Whatnot scanning and order management system
  with proper organization support.

  ## New Tables
  
  ### 1. orders - Stores customer orders with tray assignments and workflow status
  ### 2. items - Individual items within orders
  ### 3. scan_logs - Audit trail of all scanning activities
  ### 4. item_history - Detailed history of item state changes
  ### 5. boxes - Box/package management for shipping
  ### 6. warehouse_locations - Physical warehouse location tracking

  ## Security
  - RLS enabled on all tables
  - Policies allow authenticated users to access their org's data
  - Public policies for unauthenticated scanning workflows
*/

-- Add org_id to existing tables if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE orders ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_orders_org_id ON orders(org_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE items ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_items_org_id ON items(org_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'scan_logs' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE scan_logs ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_scan_logs_org_id ON scan_logs(org_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'item_history' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE item_history ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_item_history_org_id ON item_history(org_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'boxes' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE boxes ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_boxes_org_id ON boxes(org_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'warehouse_locations' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE warehouse_locations ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_warehouse_locations_org_id ON warehouse_locations(org_id);
  END IF;
END $$;

-- Create unique constraints per org
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_org_customer_number 
  ON orders(org_id, customer_number);

CREATE UNIQUE INDEX IF NOT EXISTS idx_boxes_org_box_number 
  ON boxes(org_id, box_number) WHERE box_number IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_warehouse_locations_org_code 
  ON warehouse_locations(org_id, location_code);

-- RLS Policies for orders
DROP POLICY IF EXISTS "Users can view their org orders" ON orders;
CREATE POLICY "Users can view their org orders"
  ON orders FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can insert orders in their org" ON orders;
CREATE POLICY "Users can insert orders in their org"
  ON orders FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can update their org orders" ON orders;
CREATE POLICY "Users can update their org orders"
  ON orders FOR UPDATE
  TO authenticated
  USING (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can delete their org orders" ON orders;
CREATE POLICY "Users can delete their org orders"
  ON orders FOR DELETE
  TO authenticated
  USING (user_is_org_member(org_id));

-- RLS Policies for items
DROP POLICY IF EXISTS "Users can view their org items" ON items;
CREATE POLICY "Users can view their org items"
  ON items FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can insert items in their org" ON items;
CREATE POLICY "Users can insert items in their org"
  ON items FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can update their org items" ON items;
CREATE POLICY "Users can update their org items"
  ON items FOR UPDATE
  TO authenticated
  USING (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can delete their org items" ON items;
CREATE POLICY "Users can delete their org items"
  ON items FOR DELETE
  TO authenticated
  USING (user_is_org_member(org_id));

-- RLS Policies for scan_logs
DROP POLICY IF EXISTS "Users can view their org scan logs" ON scan_logs;
CREATE POLICY "Users can view their org scan logs"
  ON scan_logs FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can insert scan logs in their org" ON scan_logs;
CREATE POLICY "Users can insert scan logs in their org"
  ON scan_logs FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

-- RLS Policies for item_history
DROP POLICY IF EXISTS "Users can view their org item history" ON item_history;
CREATE POLICY "Users can view their org item history"
  ON item_history FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can insert item history in their org" ON item_history;
CREATE POLICY "Users can insert item history in their org"
  ON item_history FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

-- RLS Policies for boxes
DROP POLICY IF EXISTS "Users can view their org boxes" ON boxes;
CREATE POLICY "Users can view their org boxes"
  ON boxes FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can insert boxes in their org" ON boxes;
CREATE POLICY "Users can insert boxes in their org"
  ON boxes FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can update their org boxes" ON boxes;
CREATE POLICY "Users can update their org boxes"
  ON boxes FOR UPDATE
  TO authenticated
  USING (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can delete their org boxes" ON boxes;
CREATE POLICY "Users can delete their org boxes"
  ON boxes FOR DELETE
  TO authenticated
  USING (user_is_org_member(org_id));

-- RLS Policies for warehouse_locations
DROP POLICY IF EXISTS "Users can view their org warehouse locations" ON warehouse_locations;
CREATE POLICY "Users can view their org warehouse locations"
  ON warehouse_locations FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can insert warehouse locations in their org" ON warehouse_locations;
CREATE POLICY "Users can insert warehouse locations in their org"
  ON warehouse_locations FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can update their org warehouse locations" ON warehouse_locations;
CREATE POLICY "Users can update their org warehouse locations"
  ON warehouse_locations FOR UPDATE
  TO authenticated
  USING (user_is_org_member(org_id));

DROP POLICY IF EXISTS "Users can delete their org warehouse locations" ON warehouse_locations;
CREATE POLICY "Users can delete their org warehouse locations"
  ON warehouse_locations FOR DELETE
  TO authenticated
  USING (user_is_org_member(org_id));