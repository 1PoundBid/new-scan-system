/*
  # Add Item Name Column to Items Table

  ## Summary
  Adds item_name column to store the Whatnot product description/name for each item.
  This allows displaying the actual product name alongside the item number and order ID.

  ## Changes
  
  ### Items Table
  - `item_name` (text) - The Whatnot product name/description from the PDF upload
  
  ## Notes
  - Existing items will have NULL item_name (backward compatible)
  - New uploads will populate this field with the product description from PDF
  - Multi-tenant safe: column works with existing org_id isolation
*/

-- ============================================================================
-- Add item_name column to items table
-- ============================================================================

DO $$
BEGIN
  -- Add item_name column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'item_name'
  ) THEN
    ALTER TABLE items ADD COLUMN item_name text;
    COMMENT ON COLUMN items.item_name IS 'Whatnot product name/description from PDF upload';
  END IF;
END $$;
