/*
  # Create Product Image Sync Table

  1. New Tables
    - `product_image_sync`
      - `id` (uuid, primary key)
      - `session_id` (text) - Unique session identifier to link mobile and desktop
      - `image_data` (text) - Base64 encoded image data from mobile camera
      - `image_url` (text) - Optional URL if image is uploaded to storage
      - `status` (text) - pending, processing, completed, error
      - `barcode` (text) - Optional barcode if available
      - `product_listing_id` (uuid) - Link to generated product listing
      - `created_at` (timestamptz)
      - `processed_at` (timestamptz)
  
  2. Security
    - Enable RLS on product_image_sync table
    - Add policies for public access (no auth required)
    - Enable Realtime for instant mobile-to-desktop sync
  
  3. Important Notes
    - Images are automatically cleaned up after 1 hour to save space
    - Realtime subscription allows desktop to instantly receive mobile photos
    - Session ID is generated on desktop and displayed as QR code for mobile
*/

-- Create product_image_sync table
CREATE TABLE IF NOT EXISTS product_image_sync (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL,
  image_data text,
  image_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'error')),
  barcode text,
  product_listing_id uuid REFERENCES product_listings(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  processed_at timestamptz
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_product_image_sync_session_id ON product_image_sync(session_id);
CREATE INDEX IF NOT EXISTS idx_product_image_sync_created_at ON product_image_sync(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_image_sync_status ON product_image_sync(status);

-- Enable RLS
ALTER TABLE product_image_sync ENABLE ROW LEVEL SECURITY;

-- Public access policies
CREATE POLICY "Public can view product image sync"
  ON product_image_sync FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public can insert product image sync"
  ON product_image_sync FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Public can update product image sync"
  ON product_image_sync FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public can delete product image sync"
  ON product_image_sync FOR DELETE
  TO anon, authenticated
  USING (true);

-- Enable Realtime for instant sync
ALTER PUBLICATION supabase_realtime ADD TABLE product_image_sync;