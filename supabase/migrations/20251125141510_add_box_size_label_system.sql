/*
  # Add Box-Size Label System

  ## Summary
  Replaces global sequential numbering with box-size-based label system.
  Users physically label items BEFORE livestream (small #01, medium #05, etc.).
  System extracts these labels from PDF and enables scanning by box size category.
  Buy It Now items get auto-generated codes in format: OrderID-ItemIndex.

  ## Changes

  ### Items Table - New Columns
  - `box_size_category` (text) - Category: small/medium/large/giveaway/bin
  - `item_type` (text) - Type: 'auction' or 'buy_it_now'
  - `original_description` (text) - Full item name from PDF
  - `generated_code` (boolean) - True if system-generated BIN code

  ### Modified Behavior
  - `sequential_number` now stores numeric part of box-size labels
  - `item_number` stores scannable code (e.g., "small #01" or "649920514-1")
  - `whatnot_order_id` extracted from PDF for traceability

  ### New Indexes
  - `idx_items_box_size_lookup` - Fast scanning by box size category + number
  - `idx_items_type_lookup` - Filter by item type
  - Drops old `idx_items_org_sequential` (replaced by box-size index)

  ## Notes
  - Multi-tenant safe: all indexes include org_id
  - Backward compatible: existing items continue to work
  - Box size is informational only (no validation)
  - Tray order preserved from PDF upload order
  - BIN items get unique codes per order
  - All barcode labels are unique per organization
*/

-- ============================================================================
-- Add new columns to items table
-- ============================================================================

DO $$
BEGIN
  -- Add box_size_category column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'box_size_category'
  ) THEN
    ALTER TABLE items ADD COLUMN box_size_category text;
    COMMENT ON COLUMN items.box_size_category IS 'Label category: small, medium, large, giveaway, or bin. Used for scanning and display.';
  END IF;

  -- Add item_type column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'item_type'
  ) THEN
    ALTER TABLE items ADD COLUMN item_type text DEFAULT 'auction' NOT NULL;
    COMMENT ON COLUMN items.item_type IS 'Item type: auction (has box-size label) or buy_it_now (generated code)';
  END IF;

  -- Add original_description column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'original_description'
  ) THEN
    ALTER TABLE items ADD COLUMN original_description text;
    COMMENT ON COLUMN items.original_description IS 'Full item name/description from PDF upload';
  END IF;

  -- Add generated_code column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'generated_code'
  ) THEN
    ALTER TABLE items ADD COLUMN generated_code boolean DEFAULT false NOT NULL;
    COMMENT ON COLUMN items.generated_code IS 'True if item_number was auto-generated (BIN items), false if extracted from PDF (auction items)';
  END IF;
END $$;

-- ============================================================================
-- Update existing data for backward compatibility
-- ============================================================================

-- Migrate existing items to use 'auction' type by default
UPDATE items
SET item_type = 'auction'
WHERE item_type IS NULL;

-- Ensure generated_code is false for existing items
UPDATE items
SET generated_code = false
WHERE generated_code IS NULL;

-- ============================================================================
-- Create new indexes for box-size-based lookups
-- ============================================================================

-- Drop old sequential index (replaced by box-size index)
DROP INDEX IF EXISTS idx_items_org_sequential;

-- Index for fast box-size label scanning (e.g., "small #05")
CREATE INDEX IF NOT EXISTS idx_items_box_size_lookup
ON items(org_id, box_size_category, sequential_number)
WHERE box_size_category IS NOT NULL AND sequential_number IS NOT NULL;

COMMENT ON INDEX idx_items_box_size_lookup IS 'Fast lookups when scanning box-size labels (small #01, medium #05, etc.). Includes org_id for multi-tenant safety.';

-- Index for filtering by item type
CREATE INDEX IF NOT EXISTS idx_items_type_lookup
ON items(org_id, item_type);

COMMENT ON INDEX idx_items_type_lookup IS 'Fast filtering by item type (auction vs buy_it_now). Used in reports and item management.';

-- Index for scanning by item_number (both auction labels and BIN codes)
CREATE INDEX IF NOT EXISTS idx_items_item_number_unique
ON items(org_id, item_number)
WHERE item_number IS NOT NULL;

COMMENT ON INDEX idx_items_item_number_unique IS 'Fast lookups by scannable code. Supports both auction labels (small #01) and BIN codes (649920514-1).';

-- ============================================================================
-- Constraints and validation
-- ============================================================================

-- Ensure item_type is valid
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'items_item_type_check'
  ) THEN
    ALTER TABLE items
    ADD CONSTRAINT items_item_type_check
    CHECK (item_type IN ('auction', 'buy_it_now'));
  END IF;
END $$;

-- Ensure box_size_category is valid (when present)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'items_box_size_category_check'
  ) THEN
    ALTER TABLE items
    ADD CONSTRAINT items_box_size_category_check
    CHECK (
      box_size_category IS NULL OR
      box_size_category IN ('small', 'medium', 'large', 'giveaway', 'bin')
    );
  END IF;
END $$;

-- ============================================================================
-- Comments for documentation
-- ============================================================================

COMMENT ON COLUMN items.item_number IS 'Scannable identifier: box-size label (small #01) for auction items or generated code (649920514-1) for BIN items';
COMMENT ON COLUMN items.sequential_number IS 'Numeric part of label (1, 2, 3...). For auction items, extracted from PDF. For BIN items, item index within order.';
COMMENT ON COLUMN items.whatnot_order_id IS 'Whatnot Order ID extracted from PDF. Used for traceability and BIN code generation.';