/*
  # Enable Realtime for Mobile Sync

  1. Changes
    - Enable realtime replication for scan_logs table
    - Enable realtime replication for items table
    - Enable realtime replication for orders table
  
  2. Purpose
    - Allows mobile devices to receive real-time updates when items are scanned
    - Enables instant synchronization between PC scanning and mobile controls
*/

-- Enable realtime for scan_logs
ALTER PUBLICATION supabase_realtime ADD TABLE scan_logs;

-- Enable realtime for items
ALTER PUBLICATION supabase_realtime ADD TABLE items;

-- Enable realtime for orders
ALTER PUBLICATION supabase_realtime ADD TABLE orders;
