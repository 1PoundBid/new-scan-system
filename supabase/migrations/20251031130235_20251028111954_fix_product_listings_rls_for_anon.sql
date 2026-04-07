/*
  # Fix Product Listings RLS for Anonymous Users
  
  1. Changes
    - Drop existing restrictive policies that require authentication
    - Add new policies that allow anonymous (anon key) users to interact with product listings
    - This enables the product lister feature to work without requiring user login
  
  2. Security
    - Policies still use RLS to control access
    - Anonymous users with valid anon key can create, read, update, and delete listings
    - This is appropriate for a single-user or internal tool
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can create product listings" ON product_listings;
DROP POLICY IF EXISTS "Anyone can read product listings" ON product_listings;
DROP POLICY IF EXISTS "Anyone can update product listings" ON product_listings;
DROP POLICY IF EXISTS "Anyone can delete product listings" ON product_listings;

-- Create new policies for anon access
CREATE POLICY "Anon users can create product listings"
  ON product_listings
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anon users can read product listings"
  ON product_listings
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Anon users can update product listings"
  ON product_listings
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anon users can delete product listings"
  ON product_listings
  FOR DELETE
  TO anon, authenticated
  USING (true);