/*
  # Add Sequential Numbering System

  ## Summary
  Adds sequential numbering support for items to enable simple label printing
  and scanning workflow. Users can print labels like #001, #002, giveaway #01
  instead of complex barcodes.

  ## Changes

  ### Items Table
  - `whatnot_order_id` (text) - Original Whatnot Order ID for traceability
  - `sequential_number` (integer) - Sequential number assigned during upload (1, 2, 3...)
  - `is_giveaway` (boolean) - Flag to distinguish giveaway items from sold items
    - false: Sold item, display as "#001", "#002"
    - true: Giveaway item, display as "giveaway #01", "giveaway #02"

  ### Orders Table
  - `whatnot_order_id` (text) - Original Whatnot Order ID for reference

  ### Indexes
  - `idx_items_org_sequential` - Fast lookups by org_id + sequential_number
  - `idx_items_org_whatnot_order` - Fast lookups by org_id + whatnot_order_id
  - `idx_orders_org_whatnot_order` - Fast lookups by org_id + whatnot_order_id

  ## Notes
  - Sequential numbers are unique per organization and per type (sold vs giveaway)
  - Giveaways use their own counter (both can have sequential_number = 1)
  - Backward compatible: existing items without sequential_number still work
  - Multi-tenant safe: all indexes include org_id
*/

-- ============================================================================
-- Add columns to items table
-- ============================================================================

DO $$
BEGIN
  -- Add whatnot_order_id column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'whatnot_order_id'
  ) THEN
    ALTER TABLE items ADD COLUMN whatnot_order_id text;
    COMMENT ON COLUMN items.whatnot_order_id IS 'Original Whatnot Order ID from PDF upload for traceability';
  END IF;

  -- Add sequential_number column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'sequential_number'
  ) THEN
    ALTER TABLE items ADD COLUMN sequential_number integer;
    COMMENT ON COLUMN items.sequential_number IS 'Sequential number (1, 2, 3...) assigned during upload. Display format depends on is_giveaway flag.';
  END IF;

  -- Add is_giveaway column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'is_giveaway'
  ) THEN
    ALTER TABLE items ADD COLUMN is_giveaway boolean DEFAULT false NOT NULL;
    COMMENT ON COLUMN items.is_giveaway IS 'Flag to distinguish giveaway items. false = sold item (#001), true = giveaway (giveaway #01)';
  END IF;
END $$;

-- ============================================================================
-- Add column to orders table
-- ============================================================================

DO $$
BEGIN
  -- Add whatnot_order_id column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'whatnot_order_id'
  ) THEN
    ALTER TABLE orders ADD COLUMN whatnot_order_id text;
    COMMENT ON COLUMN orders.whatnot_order_id IS 'Original Whatnot Order ID from PDF upload for reference';
  END IF;
END $$;

-- ============================================================================
-- Create indexes for efficient lookups
-- ============================================================================

-- Index for fast sequential number lookups (used during scanning)
CREATE INDEX IF NOT EXISTS idx_items_org_sequential
ON items(org_id, sequential_number, is_giveaway)
WHERE sequential_number IS NOT NULL;

-- Index for fast Whatnot Order ID lookups on items
CREATE INDEX IF NOT EXISTS idx_items_org_whatnot_order
ON items(org_id, whatnot_order_id)
WHERE whatnot_order_id IS NOT NULL;

-- Index for fast Whatnot Order ID lookups on orders
CREATE INDEX IF NOT EXISTS idx_orders_org_whatnot_order
ON orders(org_id, whatnot_order_id)
WHERE whatnot_order_id IS NOT NULL;

-- ============================================================================
-- Data validation: Update any NULL is_giveaway to false (for existing rows)
-- ============================================================================

UPDATE items
SET is_giveaway = false
WHERE is_giveaway IS NULL;

-- ============================================================================
-- Comments for documentation
-- ============================================================================

COMMENT ON INDEX idx_items_org_sequential IS 'Fast lookups when scanning sequential labels (#001, giveaway #01). Includes org_id for multi-tenant safety.';
COMMENT ON INDEX idx_items_org_whatnot_order IS 'Fast lookups by original Whatnot Order ID. Used for traceability and debugging.';
COMMENT ON INDEX idx_orders_org_whatnot_order IS 'Fast lookups by original Whatnot Order ID. Used for traceability and debugging.';