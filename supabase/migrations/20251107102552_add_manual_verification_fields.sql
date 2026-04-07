/*
  # Add Manual Verification Fields to Orders Table

  1. Changes
    - Add `manual_verification_at` timestamp field to track when staff manually verified the order
    - Add `verification_status` field to track verification state (verified, mismatch, pending)
    - Add `verification_notes` field for staff to add notes about verification issues
    - Make `tracking_scanned_at` optional since we're moving to manual verification
    - Update existing completed orders to have verification status

  2. Notes
    - This migration supports the new manual name verification workflow
    - Staff will verify customer name matches postage label instead of scanning tracking numbers
    - Maintains backward compatibility with existing tracking_scanned_at field
*/

-- Add manual verification timestamp
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'manual_verification_at'
  ) THEN
    ALTER TABLE orders ADD COLUMN manual_verification_at timestamptz;
  END IF;
END $$;

-- Add verification status field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'verification_status'
  ) THEN
    ALTER TABLE orders ADD COLUMN verification_status text CHECK (verification_status IN ('pending', 'verified', 'mismatch', 'skipped')) DEFAULT 'pending';
  END IF;
END $$;

-- Add verification notes field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'verification_notes'
  ) THEN
    ALTER TABLE orders ADD COLUMN verification_notes text;
  END IF;
END $$;

-- Create index on verification status for faster queries
CREATE INDEX IF NOT EXISTS idx_orders_verification_status ON orders(verification_status);

-- Create index on manual_verification_at for reporting
CREATE INDEX IF NOT EXISTS idx_orders_manual_verification_at ON orders(manual_verification_at);

-- Update existing completed orders to have 'verified' status
UPDATE orders
SET verification_status = 'verified'
WHERE status = 'complete' AND verification_status = 'pending';
