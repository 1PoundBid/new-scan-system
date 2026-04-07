/*
  # Add Tracking Scanned Timestamp to Orders Table

  1. Changes
    - Add `tracking_scanned_at` column to `orders` table
      - `tracking_scanned_at` (timestamptz) - Timestamp when tracking number was scanned
      - Used to track when staff validated the box with tracking number scan
      - Helps distinguish between boxes that are complete vs complete with tracking validated
  
  2. Important Notes
    - Enables workflow: scan items → box complete → prompt tracking scan → log timestamp
    - Allows system to show which boxes need tracking number scanned
    - Provides audit trail of when tracking validation occurred
*/

-- Add tracking_scanned_at column to orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'tracking_scanned_at'
  ) THEN
    ALTER TABLE orders ADD COLUMN tracking_scanned_at timestamptz;
  END IF;
END $$;

-- Create index for efficient queries on tracking scan status
CREATE INDEX IF NOT EXISTS idx_orders_tracking_scanned_at ON orders(tracking_scanned_at);
