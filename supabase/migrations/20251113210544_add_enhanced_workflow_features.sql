/*
  # Enhanced Workflow Features

  ## New Tables
  
  ### 1. `item_history`
  - `id` (uuid, primary key)
  - `item_id` (uuid, foreign key to items)
  - `order_id` (uuid, foreign key to orders)
  - `action` (text) - Action performed (scanned_to_tray, scanned_to_box, moved, edited, deleted, etc.)
  - `old_value` (jsonb) - Previous state
  - `new_value` (jsonb) - New state
  - `notes` (text) - Optional notes/comments
  - `created_at` (timestamp)
  
  ### 2. `boxes`
  - `id` (uuid, primary key)
  - `box_number` (text, unique) - Box identifier
  - `box_type` (text) - small, medium, large, custom
  - `order_id` (uuid, foreign key to orders)
  - `status` (text) - packing, sealed, shipped
  - `notes` (text) - Box notes
  - `created_at` (timestamp)
  - `sealed_at` (timestamp)
  - `shipped_at` (timestamp)
  
  ### 3. `warehouse_locations`
  - `id` (uuid, primary key)
  - `location_code` (text, unique) - Location identifier (e.g., "D14")
  - `location_type` (text) - tray, floor, shelf, other
  - `capacity` (integer) - Max items
  - `current_count` (integer) - Current item count
  - `reserved_for` (text) - Reserved customer
  - `notes` (text)
  - `is_active` (boolean)
  - `created_at` (timestamp)

  ## Enhanced Columns for Existing Tables
  
  ### orders table additions:
  - `notes` (text) - Order notes
  - `priority` (text) - normal, high, urgent
  - `hold_reason` (text) - If order on hold
  - `assigned_box` (text) - Box number assigned
  
  ### items table additions:
  - `notes` (text) - Item notes
  - `condition` (text) - good, damaged, missing
  - `location` (text) - Current physical location
  - `last_moved_at` (timestamp)
  - `last_modified_by` (text) - Last action performer
  
  ## Indexes
  - Add indexes for new foreign keys and frequently queried columns
  
  ## Security
  - Enable RLS on all new tables
  - Add public access policies for warehouse operations
*/

-- Add new columns to orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'notes'
  ) THEN
    ALTER TABLE orders ADD COLUMN notes text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'priority'
  ) THEN
    ALTER TABLE orders ADD COLUMN priority text DEFAULT 'normal' CHECK (priority IN ('normal', 'high', 'urgent'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'hold_reason'
  ) THEN
    ALTER TABLE orders ADD COLUMN hold_reason text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'assigned_box'
  ) THEN
    ALTER TABLE orders ADD COLUMN assigned_box text;
  END IF;
END $$;

-- Add new columns to items table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'notes'
  ) THEN
    ALTER TABLE items ADD COLUMN notes text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'condition'
  ) THEN
    ALTER TABLE items ADD COLUMN condition text DEFAULT 'good' CHECK (condition IN ('good', 'damaged', 'missing', 'hold'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'location'
  ) THEN
    ALTER TABLE items ADD COLUMN location text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'last_moved_at'
  ) THEN
    ALTER TABLE items ADD COLUMN last_moved_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'last_modified_by'
  ) THEN
    ALTER TABLE items ADD COLUMN last_modified_by text;
  END IF;
END $$;

-- Create item_history table
CREATE TABLE IF NOT EXISTS item_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id) ON DELETE CASCADE,
  order_id uuid REFERENCES orders(id) ON DELETE CASCADE,
  action text NOT NULL,
  old_value jsonb,
  new_value jsonb,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Create boxes table
CREATE TABLE IF NOT EXISTS boxes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  box_number text UNIQUE NOT NULL,
  box_type text NOT NULL DEFAULT 'medium' CHECK (box_type IN ('small', 'medium', 'large', 'custom')),
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'packing' CHECK (status IN ('packing', 'sealed', 'shipped')),
  notes text,
  created_at timestamptz DEFAULT now(),
  sealed_at timestamptz,
  shipped_at timestamptz
);

-- Create warehouse_locations table
CREATE TABLE IF NOT EXISTS warehouse_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_code text UNIQUE NOT NULL,
  location_type text NOT NULL DEFAULT 'tray' CHECK (location_type IN ('tray', 'floor', 'shelf', 'other')),
  capacity integer DEFAULT 100,
  current_count integer DEFAULT 0,
  reserved_for text,
  notes text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_item_history_item_id ON item_history(item_id);
CREATE INDEX IF NOT EXISTS idx_item_history_order_id ON item_history(order_id);
CREATE INDEX IF NOT EXISTS idx_item_history_created_at ON item_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_boxes_order_id ON boxes(order_id);
CREATE INDEX IF NOT EXISTS idx_boxes_status ON boxes(status);
CREATE INDEX IF NOT EXISTS idx_warehouse_locations_type ON warehouse_locations(location_type);
CREATE INDEX IF NOT EXISTS idx_warehouse_locations_active ON warehouse_locations(is_active);

-- Enable RLS
ALTER TABLE item_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse_locations ENABLE ROW LEVEL SECURITY;

-- Public access policies for item_history
CREATE POLICY "Public can view item history"
  ON item_history FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert item history"
  ON item_history FOR INSERT
  TO public
  WITH CHECK (true);

-- Public access policies for boxes
CREATE POLICY "Public can view boxes"
  ON boxes FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert boxes"
  ON boxes FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Public can update boxes"
  ON boxes FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public can delete boxes"
  ON boxes FOR DELETE
  TO public
  USING (true);

-- Public access policies for warehouse_locations
CREATE POLICY "Public can view warehouse locations"
  ON warehouse_locations FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert warehouse locations"
  ON warehouse_locations FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Public can update warehouse locations"
  ON warehouse_locations FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public can delete warehouse locations"
  ON warehouse_locations FOR DELETE
  TO public
  USING (true);