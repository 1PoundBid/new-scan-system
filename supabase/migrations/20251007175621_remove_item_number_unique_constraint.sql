/*
  # Remove unique constraint from item_number

  1. Changes
    - Drop the UNIQUE constraint on items.item_number
    - Item numbers can be reused across different customers
    - Each item is still uniquely identified by its UUID
*/

-- Drop the unique constraint on item_number
ALTER TABLE items DROP CONSTRAINT IF EXISTS items_item_number_key;
