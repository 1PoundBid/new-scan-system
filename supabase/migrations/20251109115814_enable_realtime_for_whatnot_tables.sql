/*
  # Enable Realtime for Whatnot Tables

  ## Overview
  Enables realtime subscriptions for orders, items, boxes, and scan_logs tables
  so the dashboard can automatically update when data changes.

  ## Changes
  - Enable realtime replication for orders table
  - Enable realtime replication for items table
  - Enable realtime replication for boxes table
  - Enable realtime replication for scan_logs table

  ## Security
  Realtime respects existing RLS policies, so users will only receive updates
  for data they have permission to access.
*/

-- Enable realtime for orders table
ALTER PUBLICATION supabase_realtime ADD TABLE orders;

-- Enable realtime for items table
ALTER PUBLICATION supabase_realtime ADD TABLE items;

-- Enable realtime for boxes table
ALTER PUBLICATION supabase_realtime ADD TABLE boxes;

-- Enable realtime for scan_logs table
ALTER PUBLICATION supabase_realtime ADD TABLE scan_logs;
