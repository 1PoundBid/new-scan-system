/*
  # Add Tracking Number to Orders Table

  1. Changes
    - Add `tracking_number` column to `orders` table
      - `tracking_number` (text) - Postage label tracking barcode number
      - Used to validate all items are scanned before shipping
      - Will be populated from CSV column 4 (one per customer order)
  
  2. Important Notes
    - Each order (customer) gets one tracking number
    - This tracking number is from the postage label barcode
    - Staff scan this at the end to validate box completion
    - If items are missing, system alerts staff
*/

-- Add tracking_number column to orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'tracking_number'
  ) THEN
    ALTER TABLE orders ADD COLUMN tracking_number text;
  END IF;
END $$;