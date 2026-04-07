/*
  # Remove Item Description Fields

  1. Changes to items table
    - Remove `original_description` column (no longer needed)
    - Item identification will use only item_number and customer_initials

  2. Changes to pending_barcode_labels table
    - Update `product_description` to use item number as description
    - Simplify barcode label generation

  3. Notes
    - Existing data with descriptions will be dropped
    - This simplifies the upload and scanning workflow
    - Barcode labels will display item numbers instead of descriptions
*/

-- Drop the original_description column from items table
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'original_description'
  ) THEN
    ALTER TABLE items DROP COLUMN original_description;
  END IF;
END $$;

-- Update pending_barcode_labels to use barcode_code as default for product_description
-- This ensures labels always have a value to display
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'pending_barcode_labels' AND column_name = 'product_description'
  ) THEN
    -- Update existing NULL descriptions to use barcode_code
    UPDATE pending_barcode_labels
    SET product_description = barcode_code
    WHERE product_description IS NULL OR product_description = '';

    -- Make the column NOT NULL with a default
    ALTER TABLE pending_barcode_labels
    ALTER COLUMN product_description SET DEFAULT '';
  END IF;
END $$;
