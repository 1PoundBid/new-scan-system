/*
  # Add shipping_name Column to Orders and Items Tables
  
  1. Changes
    - Add `shipping_name` column to orders table (nullable text field)
    - Add `shipping_name` column to items table (nullable text field)
    - Add indexes on shipping_name for improved query performance
  
  2. Purpose
    - Store customer shipping name extracted from postage labels
    - Enable faster lookups and grouping by shipping name
    - Support buy-it-now code generation which uses shipping names
  
  3. Notes
    - Columns are nullable to maintain compatibility with existing data
    - No data migration needed - existing rows will have NULL shipping_name
    - Future uploads will populate this field from PDF extraction
*/

-- Add shipping_name to orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' 
      AND table_name = 'orders' 
      AND column_name = 'shipping_name'
  ) THEN
    ALTER TABLE orders ADD COLUMN shipping_name text;
    RAISE NOTICE 'Added shipping_name column to orders table';
  ELSE
    RAISE NOTICE 'shipping_name column already exists in orders table';
  END IF;
END $$;

-- Add shipping_name to items table for quick reference
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'items' 
      AND column_name = 'shipping_name'
  ) THEN
    ALTER TABLE items ADD COLUMN shipping_name text;
    RAISE NOTICE 'Added shipping_name column to items table';
  ELSE
    RAISE NOTICE 'shipping_name column already exists in items table';
  END IF;
END $$;

-- Create indexes for performance (only if they don't exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' 
      AND tablename = 'orders' 
      AND indexname = 'idx_orders_shipping_name'
  ) THEN
    CREATE INDEX idx_orders_shipping_name ON orders(shipping_name);
    RAISE NOTICE 'Created index idx_orders_shipping_name';
  ELSE
    RAISE NOTICE 'Index idx_orders_shipping_name already exists';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' 
      AND tablename = 'items' 
      AND indexname = 'idx_items_shipping_name'
  ) THEN
    CREATE INDEX idx_items_shipping_name ON items(shipping_name);
    RAISE NOTICE 'Created index idx_items_shipping_name';
  ELSE
    RAISE NOTICE 'Index idx_items_shipping_name already exists';
  END IF;
END $$;
