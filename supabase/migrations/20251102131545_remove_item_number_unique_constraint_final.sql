/*
  # Remove unique constraint from item_number

  1. Changes
    - Drop the UNIQUE constraint on items.item_number to allow the same item number to appear in multiple orders
    
  2. Reasoning
    - The same physical item (with same barcode/item_number) can be sold to multiple customers
    - Each row in items table represents an item in a specific order, not a unique physical item
    - The UUID primary key already ensures row uniqueness
*/

-- Drop the unique constraint on item_number if it exists
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'items_item_number_key'
  ) THEN
    ALTER TABLE items DROP CONSTRAINT items_item_number_key;
  END IF;
END $$;
