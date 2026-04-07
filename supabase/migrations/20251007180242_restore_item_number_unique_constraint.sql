/*
  # Restore unique constraint on item_number

  1. Changes
    - Add back the UNIQUE constraint on items.item_number
    - Each item number should be unique across the system
*/

-- Add back the unique constraint on item_number
ALTER TABLE items ADD CONSTRAINT items_item_number_key UNIQUE (item_number);
