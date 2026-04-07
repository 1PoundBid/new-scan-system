/*
  # Enhanced Buy-It-Now Code Generation System

  1. Schema Changes
    - Add `shipping_name` column to orders table to store customer name from postage label
    - Add `shipping_name` column to items table for quick reference
    - Add indexes for improved query performance on new fields

  2. New Tables
    - `buy_it_now_counters` - Tracks sequential counters per customer for unique code generation
      - Ensures each customer gets unique BIN codes (BIN-001, BIN-002, etc.)
      - Uses customer username as the key
      - Atomically increments counter to prevent duplicates
      - Links to organization for multi-tenant support

  3. Security
    - Enable RLS on buy_it_now_counters table
    - Add policies for authenticated users to manage counters in their organization
    - Ensure counter operations are atomic and thread-safe

  4. Code Generation Logic
    - Format: BIN-[counter]-[word]-[initials]
    - BIN: Buy It Now prefix
    - counter: Sequential number per customer (001, 002, 003...)
    - word: First significant word from product name
    - initials: Customer initials extracted from shipping label name

  5. Notes
    - Shipping name is extracted from postage label, not Whatnot username
    - Counter is per-customer to ensure uniqueness across uploads
    - Original item descriptions are preserved for reference
    - System automatically detects auction vs buy-it-now items during PDF upload
*/

-- Add shipping_name to orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'shipping_name'
  ) THEN
    ALTER TABLE orders ADD COLUMN shipping_name text;
  END IF;
END $$;

-- Add shipping_name to items table for quick reference
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'shipping_name'
  ) THEN
    ALTER TABLE items ADD COLUMN shipping_name text;
  END IF;
END $$;

-- Create buy_it_now_counters table for tracking per-customer sequence numbers
CREATE TABLE IF NOT EXISTS buy_it_now_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_username text NOT NULL,
  customer_shipping_name text,
  counter integer NOT NULL DEFAULT 0,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(customer_username, org_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_orders_shipping_name ON orders(shipping_name);
CREATE INDEX IF NOT EXISTS idx_items_shipping_name ON items(shipping_name);
CREATE INDEX IF NOT EXISTS idx_buy_it_now_counters_customer ON buy_it_now_counters(customer_username, org_id);
CREATE INDEX IF NOT EXISTS idx_buy_it_now_counters_org_id ON buy_it_now_counters(org_id);

-- Enable RLS on buy_it_now_counters
ALTER TABLE buy_it_now_counters ENABLE ROW LEVEL SECURITY;

-- RLS Policies for buy_it_now_counters
CREATE POLICY "Users can view counters in their organization"
  ON buy_it_now_counters FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM user_profiles
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert counters in their organization"
  ON buy_it_now_counters FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM user_profiles
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update counters in their organization"
  ON buy_it_now_counters FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM user_profiles
      WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM user_profiles
      WHERE user_id = auth.uid()
    )
  );

-- Function to atomically get and increment counter for a customer
CREATE OR REPLACE FUNCTION get_next_bin_counter(
  p_customer_username text,
  p_customer_shipping_name text,
  p_org_id uuid
) RETURNS integer AS $$
DECLARE
  v_counter integer;
BEGIN
  -- Try to insert a new counter record, or update existing one
  INSERT INTO buy_it_now_counters (customer_username, customer_shipping_name, counter, org_id)
  VALUES (p_customer_username, p_customer_shipping_name, 1, p_org_id)
  ON CONFLICT (customer_username, org_id)
  DO UPDATE SET
    counter = buy_it_now_counters.counter + 1,
    customer_shipping_name = COALESCE(p_customer_shipping_name, buy_it_now_counters.customer_shipping_name),
    last_updated = now()
  RETURNING counter INTO v_counter;

  RETURN v_counter;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION get_next_bin_counter(text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_next_bin_counter(text, text, uuid) TO anon;
GRANT EXECUTE ON FUNCTION get_next_bin_counter(text, text, uuid) TO service_role;
