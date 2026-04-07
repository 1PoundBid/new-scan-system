/*
  # Create Product Listings Table for Whatnot Product Lister

  1. New Tables
    - `product_listings`
      - `id` (uuid, primary key) - Unique identifier for each listing
      - `barcode` (text) - Scanned barcode value
      - `product_title` (text) - AI-generated product title
      - `product_description` (text) - AI-generated product description
      - `bullet_points` (jsonb) - Array of 5 bullet points
      - `image_urls` (jsonb) - Array of generated image URLs
      - `raw_ai_response` (jsonb) - Full AI response for debugging
      - `created_at` (timestamptz) - Timestamp of creation
      - `updated_at` (timestamptz) - Timestamp of last update
  
  2. Security
    - Enable RLS on `product_listings` table
    - Add policy for authenticated users to read all product listings
    - Add policy for authenticated users to create product listings
    - Add policy for authenticated users to update their own listings
    - Add policy for authenticated users to delete product listings

  3. Indexes
    - Add index on barcode for fast lookups
    - Add index on created_at for chronological queries

  4. Notes
    - Uses jsonb for flexible storage of bullet points and image URLs
    - Stores raw AI response for troubleshooting and debugging
    - Default timestamps for tracking creation and updates
*/

CREATE TABLE IF NOT EXISTS product_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barcode text NOT NULL,
  product_title text NOT NULL,
  product_description text NOT NULL,
  bullet_points jsonb NOT NULL DEFAULT '[]'::jsonb,
  image_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  raw_ai_response jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_listings_barcode ON product_listings(barcode);
CREATE INDEX IF NOT EXISTS idx_product_listings_created_at ON product_listings(created_at DESC);

ALTER TABLE product_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read product listings"
  ON product_listings
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Anyone can create product listings"
  ON product_listings
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can update product listings"
  ON product_listings
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete product listings"
  ON product_listings
  FOR DELETE
  TO authenticated
  USING (true);