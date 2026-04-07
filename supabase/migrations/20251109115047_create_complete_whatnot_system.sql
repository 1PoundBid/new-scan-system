/*
  # Create Complete Whatnot Scanning System

  ## Overview
  Creates all necessary tables for the Whatnot scanning and order management system
  with proper organization support.

  ## New Tables
  
  ### 1. orders
  - Stores customer orders with tray assignments and workflow status
  - Links to organization for multi-tenant support
  
  ### 2. items  
  - Individual items within orders
  - Tracks scanning status and physical location
  
  ### 3. scan_logs
  - Audit trail of all scanning activities
  
  ### 4. item_history
  - Detailed history of item state changes
  
  ### 5. boxes
  - Box/package management for shipping
  
  ### 6. warehouse_locations
  - Physical warehouse location tracking
  
  ## Security
  - RLS enabled on all tables
  - Policies allow authenticated users to access their org's data
  - Public policies for unauthenticated scanning workflows
*/

-- Create orders table with org support
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  customer_number integer NOT NULL,
  box_size text NOT NULL,
  tray_location text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_tray', 'ready_to_box', 'packing', 'complete')),
  tracking_number text,
  tracking_scanned_at timestamptz,
  notes text,
  priority text DEFAULT 'normal' CHECK (priority IN ('normal', 'high', 'urgent')),
  hold_reason text,
  assigned_box text,
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

-- Create unique constraint on customer_number per org
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_org_customer_number 
  ON orders(org_id, customer_number);

-- Create items table with org support
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_number text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_tray', 'packed', 'on_floor')),
  scanned_to_tray_at timestamptz,
  scanned_to_box_at timestamptz,
  is_floor_item boolean DEFAULT false,
  notes text,
  condition text DEFAULT 'good' CHECK (condition IN ('good', 'damaged', 'missing', 'hold')),
  location text,
  last_moved_at timestamptz,
  last_modified_by text,
  created_at timestamptz DEFAULT now()
);

-- Create scan_logs table with org support
CREATE TABLE IF NOT EXISTS scan_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  item_id uuid REFERENCES items(id) ON DELETE SET NULL,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  scan_type text NOT NULL CHECK (scan_type IN ('to_tray', 'to_box')),
  result text NOT NULL CHECK (result IN ('success', 'duplicate', 'wrong_customer', 'not_found')),
  scanned_at timestamptz DEFAULT now()
);

-- Create item_history table with org support
CREATE TABLE IF NOT EXISTS item_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  item_id uuid REFERENCES items(id) ON DELETE CASCADE,
  order_id uuid REFERENCES orders(id) ON DELETE CASCADE,
  action text NOT NULL,
  old_value jsonb,
  new_value jsonb,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Create boxes table with org support
CREATE TABLE IF NOT EXISTS boxes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  box_number text NOT NULL,
  box_type text NOT NULL DEFAULT 'medium' CHECK (box_type IN ('small', 'medium', 'large', 'custom')),
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'packing' CHECK (status IN ('packing', 'sealed', 'shipped')),
  notes text,
  created_at timestamptz DEFAULT now(),
  sealed_at timestamptz,
  shipped_at timestamptz
);

-- Create unique constraint on box_number per org
CREATE UNIQUE INDEX IF NOT EXISTS idx_boxes_org_box_number 
  ON boxes(org_id, box_number);

-- Create warehouse_locations table with org support
CREATE TABLE IF NOT EXISTS warehouse_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  location_code text NOT NULL,
  location_type text NOT NULL DEFAULT 'tray' CHECK (location_type IN ('tray', 'floor', 'shelf', 'other')),
  capacity integer DEFAULT 100,
  current_count integer DEFAULT 0,
  reserved_for text,
  notes text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Create unique constraint on location_code per org
CREATE UNIQUE INDEX IF NOT EXISTS idx_warehouse_locations_org_code 
  ON warehouse_locations(org_id, location_code);

-- Create performance indexes
CREATE INDEX IF NOT EXISTS idx_orders_org_id ON orders(org_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_customer_number ON orders(customer_number);
CREATE INDEX IF NOT EXISTS idx_items_org_id ON items(org_id);
CREATE INDEX IF NOT EXISTS idx_items_order_id ON items(order_id);
CREATE INDEX IF NOT EXISTS idx_items_item_number ON items(item_number);
CREATE INDEX IF NOT EXISTS idx_items_status ON items(status);
CREATE INDEX IF NOT EXISTS idx_scan_logs_org_id ON scan_logs(org_id);
CREATE INDEX IF NOT EXISTS idx_scan_logs_scanned_at ON scan_logs(scanned_at DESC);
CREATE INDEX IF NOT EXISTS idx_item_history_org_id ON item_history(org_id);
CREATE INDEX IF NOT EXISTS idx_item_history_item_id ON item_history(item_id);
CREATE INDEX IF NOT EXISTS idx_item_history_created_at ON item_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_boxes_org_id ON boxes(org_id);
CREATE INDEX IF NOT EXISTS idx_boxes_order_id ON boxes(order_id);
CREATE INDEX IF NOT EXISTS idx_boxes_status ON boxes(status);
CREATE INDEX IF NOT EXISTS idx_warehouse_locations_org_id ON warehouse_locations(org_id);
CREATE INDEX IF NOT EXISTS idx_warehouse_locations_active ON warehouse_locations(is_active);

-- Enable RLS on all tables
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse_locations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for orders
CREATE POLICY "Users can view their org orders"
  ON orders FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

CREATE POLICY "Users can insert orders in their org"
  ON orders FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

CREATE POLICY "Users can update their org orders"
  ON orders FOR UPDATE
  TO authenticated
  USING (user_is_org_member(org_id));

CREATE POLICY "Users can delete their org orders"
  ON orders FOR DELETE
  TO authenticated
  USING (user_is_org_member(org_id));

-- RLS Policies for items
CREATE POLICY "Users can view their org items"
  ON items FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

CREATE POLICY "Users can insert items in their org"
  ON items FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

CREATE POLICY "Users can update their org items"
  ON items FOR UPDATE
  TO authenticated
  USING (user_is_org_member(org_id));

CREATE POLICY "Users can delete their org items"
  ON items FOR DELETE
  TO authenticated
  USING (user_is_org_member(org_id));

-- RLS Policies for scan_logs
CREATE POLICY "Users can view their org scan logs"
  ON scan_logs FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

CREATE POLICY "Users can insert scan logs in their org"
  ON scan_logs FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

-- RLS Policies for item_history
CREATE POLICY "Users can view their org item history"
  ON item_history FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

CREATE POLICY "Users can insert item history in their org"
  ON item_history FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

-- RLS Policies for boxes
CREATE POLICY "Users can view their org boxes"
  ON boxes FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

CREATE POLICY "Users can insert boxes in their org"
  ON boxes FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

CREATE POLICY "Users can update their org boxes"
  ON boxes FOR UPDATE
  TO authenticated
  USING (user_is_org_member(org_id));

CREATE POLICY "Users can delete their org boxes"
  ON boxes FOR DELETE
  TO authenticated
  USING (user_is_org_member(org_id));

-- RLS Policies for warehouse_locations
CREATE POLICY "Users can view their org warehouse locations"
  ON warehouse_locations FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

CREATE POLICY "Users can insert warehouse locations in their org"
  ON warehouse_locations FOR INSERT
  TO authenticated
  WITH CHECK (user_is_org_member(org_id));

CREATE POLICY "Users can update their org warehouse locations"
  ON warehouse_locations FOR UPDATE
  TO authenticated
  USING (user_is_org_member(org_id));

CREATE POLICY "Users can delete their org warehouse locations"
  ON warehouse_locations FOR DELETE
  TO authenticated
  USING (user_is_org_member(org_id));
