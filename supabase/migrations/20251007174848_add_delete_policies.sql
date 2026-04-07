/*
  # Add DELETE policies

  1. Security Changes
    - Add DELETE policies for orders, items, and scan_logs tables
    - Allows public access to delete data (needed for CSV upload clearing)
*/

-- Add DELETE policies
CREATE POLICY "Public can delete scan logs"
  ON scan_logs FOR DELETE
  TO public
  USING (true);

CREATE POLICY "Public can delete items"
  ON items FOR DELETE
  TO public
  USING (true);

CREATE POLICY "Public can delete orders"
  ON orders FOR DELETE
  TO public
  USING (true);
