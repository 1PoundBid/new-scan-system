/*
  # Whatnot Scanning System Schema

  1. New Tables
    - `orders`
      - `id` (uuid, primary key)
      - `user_id` (text) - Whatnot customer username
      - `customer_number` (integer) - Order in sequence (1, 2, 3...)
      - `box_size` (text) - Box dimensions
      - `tray_location` (text) - Assigned tray (e.g., "D14")
      - `status` (text) - workflow status: pending, in_tray, ready_to_box, packing, complete
      - `created_at` (timestamp)
      - `completed_at` (timestamp)
      
    - `items`
      - `id` (uuid, primary key)
      - `order_id` (uuid, foreign key to orders)
      - `item_number` (text) - Barcode/item identifier
      - `status` (text) - pending, in_tray, packed, on_floor
      - `scanned_to_tray_at` (timestamp)
      - `scanned_to_box_at` (timestamp)
      - `is_floor_item` (boolean) - true if too big for tray
      - `created_at` (timestamp)
      
    - `scan_logs`
      - `id` (uuid, primary key)
      - `item_id` (uuid, foreign key to items)
      - `order_id` (uuid, foreign key to orders)
      - `scan_type` (text) - to_tray, to_box
      - `result` (text) - success, duplicate, wrong_customer
      - `scanned_at` (timestamp)
      
  2. Security
    - Enable RLS on all tables
    - Add policies for public access (no auth required for staff scanning)
    
  3. Notes
    - Customer numbers maintain Whatnot label order
    - Tray locations auto-assigned based on customer number
    - Status tracking enables real-time progress monitoring
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  customer_number integer NOT NULL UNIQUE,
  box_size text NOT NULL,
  tray_location text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_tray', 'ready_to_box', 'packing', 'complete')),
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

-- Create items table
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_number text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_tray', 'packed', 'on_floor')),
  scanned_to_tray_at timestamptz,
  scanned_to_box_at timestamptz,
  is_floor_item boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create scan logs table
CREATE TABLE IF NOT EXISTS scan_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id) ON DELETE SET NULL,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  scan_type text NOT NULL CHECK (scan_type IN ('to_tray', 'to_box')),
  result text NOT NULL CHECK (result IN ('success', 'duplicate', 'wrong_customer', 'not_found')),
  scanned_at timestamptz DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_orders_customer_number ON orders(customer_number);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_items_order_id ON items(order_id);
CREATE INDEX IF NOT EXISTS idx_items_item_number ON items(item_number);
CREATE INDEX IF NOT EXISTS idx_items_status ON items(status);
CREATE INDEX IF NOT EXISTS idx_scan_logs_scanned_at ON scan_logs(scanned_at DESC);

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_logs ENABLE ROW LEVEL SECURITY;

-- Public access policies (no authentication required for staff devices)
CREATE POLICY "Public can view orders"
  ON orders FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert orders"
  ON orders FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Public can update orders"
  ON orders FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public can view items"
  ON items FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert items"
  ON items FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Public can update items"
  ON items FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public can view scan logs"
  ON scan_logs FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Public can insert scan logs"
  ON scan_logs FOR INSERT
  TO public
  WITH CHECK (true);