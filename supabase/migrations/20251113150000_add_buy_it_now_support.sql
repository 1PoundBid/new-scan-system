/*
  # Add Buy-It-Now Item Support

  1. Schema Changes
    - Add `item_type` column to items table (auction or buy_it_now)
    - Add `original_description` column to store original product names
    - Add `generated_code` flag to identify auto-generated codes
    - Add `customer_initials` column to store extracted initials

  2. New Tables
    - `pending_barcode_labels` - Stores auto-generated barcode labels for printing
      - Tracks which labels have been printed
      - Groups labels by upload batch
      - Links to items table for reference

  3. Security
    - Enable RLS on pending_barcode_labels table
    - Add policies for authenticated users to manage their labels

  4. Indexes
    - Add indexes for performance on new columns
    - Index printed status for quick filtering
*/

-- Add new columns to items table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'item_type'
  ) THEN
    ALTER TABLE items ADD COLUMN item_type text DEFAULT 'auction' CHECK (item_type IN ('auction', 'buy_it_now'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'original_description'
  ) THEN
    ALTER TABLE items ADD COLUMN original_description text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'generated_code'
  ) THEN
    ALTER TABLE items ADD COLUMN generated_code boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'customer_initials'
  ) THEN
    ALTER TABLE items ADD COLUMN customer_initials text;
  END IF;
END $$;

-- Create pending_barcode_labels table
CREATE TABLE IF NOT EXISTS pending_barcode_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id) ON DELETE CASCADE,
  barcode_code text NOT NULL,
  product_description text NOT NULL,
  customer_name text NOT NULL,
  customer_initials text NOT NULL,
  upload_batch_id uuid NOT NULL,
  printed boolean DEFAULT false,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  printed_at timestamptz
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_items_item_type ON items(item_type);
CREATE INDEX IF NOT EXISTS idx_items_generated_code ON items(generated_code) WHERE generated_code = true;
CREATE INDEX IF NOT EXISTS idx_items_customer_initials ON items(customer_initials);
CREATE INDEX IF NOT EXISTS idx_pending_barcode_labels_printed ON pending_barcode_labels(printed, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pending_barcode_labels_upload_batch ON pending_barcode_labels(upload_batch_id);
CREATE INDEX IF NOT EXISTS idx_pending_barcode_labels_org_id ON pending_barcode_labels(org_id);

-- Enable RLS
ALTER TABLE pending_barcode_labels ENABLE ROW LEVEL SECURITY;

-- RLS Policies for pending_barcode_labels
CREATE POLICY "Users can view labels in their organization"
  ON pending_barcode_labels FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM user_profiles
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert labels in their organization"
  ON pending_barcode_labels FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM user_profiles
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update labels in their organization"
  ON pending_barcode_labels FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM user_profiles
      WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM user_profiles
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete labels in their organization"
  ON pending_barcode_labels FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM user_profiles
      WHERE user_id = auth.uid()
    )
  );
