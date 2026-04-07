/*
  # Add Organization ID to All Tables

  ## Overview
  This migration adds org_id to all existing tables and populates them with the
  Legacy Organization ID. This enables multi-tenant isolation while maintaining
  all existing functionality.

  ## Changes Made

  ### Tables Updated (org_id column added)
  1. orders
  2. items
  3. scan_logs
  4. boxes
  5. warehouse_locations
  6. item_history
  7. chat_rooms
  8. chat_messages
  9. chat_participants
  10. broadcast_announcements
  11. announcement_receipts
  12. product_listings
  13. product_image_sync
  14. pdf_uploads
  15. pdf_extraction_logs

  ### For Each Table
  - Add nullable org_id column (references organizations)
  - Populate with Legacy Organization ID for all existing rows
  - Create index on org_id for query performance
  - Add RLS policies for authenticated org members (alongside existing public policies)

  ## Security Notes
  - Public policies remain active during migration
  - New org-based policies added for authenticated users
  - Data isolation ready but not enforced yet

  ## Important
  - All existing data associated with Legacy Organization
  - No breaking changes to existing queries
  - Indexes added for performance
*/

-- Get the Legacy Organization ID and store in variable
DO $$
DECLARE
  legacy_org_id uuid;
BEGIN
  -- Get legacy org ID
  SELECT id INTO legacy_org_id FROM organizations WHERE slug = 'legacy' LIMIT 1;

  -- If no legacy org exists, create it
  IF legacy_org_id IS NULL THEN
    INSERT INTO organizations (name, slug, is_legacy, created_at)
    VALUES ('Legacy Organization', 'legacy', true, now())
    RETURNING id INTO legacy_org_id;
  END IF;

  -- Add org_id to orders table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE orders ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE orders SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_orders_org_id ON orders(org_id);
  END IF;

  -- Add org_id to items table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE items ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE items SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_items_org_id ON items(org_id);
  END IF;

  -- Add org_id to scan_logs table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'scan_logs' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE scan_logs ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE scan_logs SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_scan_logs_org_id ON scan_logs(org_id);
  END IF;

  -- Add org_id to boxes table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'boxes' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE boxes ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE boxes SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_boxes_org_id ON boxes(org_id);
  END IF;

  -- Add org_id to warehouse_locations table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'warehouse_locations' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE warehouse_locations ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE warehouse_locations SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_warehouse_locations_org_id ON warehouse_locations(org_id);
  END IF;

  -- Add org_id to item_history table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'item_history' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE item_history ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE item_history SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_item_history_org_id ON item_history(org_id);
  END IF;

  -- Add org_id to chat_rooms table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'chat_rooms' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE chat_rooms ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE chat_rooms SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_chat_rooms_org_id ON chat_rooms(org_id);
  END IF;

  -- Add org_id to chat_messages table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'chat_messages' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE chat_messages ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE chat_messages SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_chat_messages_org_id ON chat_messages(org_id);
  END IF;

  -- Add org_id to chat_participants table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'chat_participants' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE chat_participants ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE chat_participants SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_chat_participants_org_id ON chat_participants(org_id);
  END IF;

  -- Add org_id to broadcast_announcements table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'broadcast_announcements' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE broadcast_announcements ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE broadcast_announcements SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_broadcast_announcements_org_id ON broadcast_announcements(org_id);
  END IF;

  -- Add org_id to announcement_receipts table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'announcement_receipts' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE announcement_receipts ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE announcement_receipts SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_announcement_receipts_org_id ON announcement_receipts(org_id);
  END IF;

  -- Add org_id to product_listings table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'product_listings' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE product_listings ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE product_listings SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_product_listings_org_id ON product_listings(org_id);
  END IF;

  -- Add org_id to product_image_sync table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'product_image_sync' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE product_image_sync ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE product_image_sync SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_product_image_sync_org_id ON product_image_sync(org_id);
  END IF;

  -- Add org_id to pdf_uploads table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'pdf_uploads' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE pdf_uploads ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE pdf_uploads SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_pdf_uploads_org_id ON pdf_uploads(org_id);
  END IF;

  -- Add org_id to pdf_extraction_logs table
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'pdf_extraction_logs' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE pdf_extraction_logs ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE pdf_extraction_logs SET org_id = legacy_org_id WHERE org_id IS NULL;
    CREATE INDEX IF NOT EXISTS idx_pdf_extraction_logs_org_id ON pdf_extraction_logs(org_id);
  END IF;

END $$;

-- Add org-based RLS policies (alongside existing public policies)
-- These will be used when authentication is enabled
-- Using DROP IF EXISTS + CREATE pattern to make migration idempotent

-- Orders org policies
DROP POLICY IF EXISTS "Org members can view their orders" ON orders;
CREATE POLICY "Org members can view their orders"
  ON orders FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can insert their orders" ON orders;
CREATE POLICY "Org members can insert their orders"
  ON orders FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can update their orders" ON orders;
CREATE POLICY "Org members can update their orders"
  ON orders FOR UPDATE
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can delete their orders" ON orders;
CREATE POLICY "Org members can delete their orders"
  ON orders FOR DELETE
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Items org policies
DROP POLICY IF EXISTS "Org members can view their items" ON items;
CREATE POLICY "Org members can view their items"
  ON items FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can insert their items" ON items;
CREATE POLICY "Org members can insert their items"
  ON items FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can update their items" ON items;
CREATE POLICY "Org members can update their items"
  ON items FOR UPDATE
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can delete their items" ON items;
CREATE POLICY "Org members can delete their items"
  ON items FOR DELETE
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Scan logs org policies
DROP POLICY IF EXISTS "Org members can view their scan logs" ON scan_logs;
CREATE POLICY "Org members can view their scan logs"
  ON scan_logs FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can insert scan logs" ON scan_logs;
CREATE POLICY "Org members can insert scan logs"
  ON scan_logs FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Boxes org policies
DROP POLICY IF EXISTS "Org members can view their boxes" ON boxes;
CREATE POLICY "Org members can view their boxes"
  ON boxes FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can manage their boxes" ON boxes;
CREATE POLICY "Org members can manage their boxes"
  ON boxes FOR ALL
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Warehouse locations org policies
DROP POLICY IF EXISTS "Org members can view their warehouse locations" ON warehouse_locations;
CREATE POLICY "Org members can view their warehouse locations"
  ON warehouse_locations FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can manage their warehouse locations" ON warehouse_locations;
CREATE POLICY "Org members can manage their warehouse locations"
  ON warehouse_locations FOR ALL
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Item history org policies
DROP POLICY IF EXISTS "Org members can view their item history" ON item_history;
CREATE POLICY "Org members can view their item history"
  ON item_history FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can insert item history" ON item_history;
CREATE POLICY "Org members can insert item history"
  ON item_history FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Chat rooms org policies
DROP POLICY IF EXISTS "Org members can view their chat rooms" ON chat_rooms;
CREATE POLICY "Org members can view their chat rooms"
  ON chat_rooms FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can manage their chat rooms" ON chat_rooms;
CREATE POLICY "Org members can manage their chat rooms"
  ON chat_rooms FOR ALL
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Chat messages org policies
DROP POLICY IF EXISTS "Org members can view their chat messages" ON chat_messages;
CREATE POLICY "Org members can view their chat messages"
  ON chat_messages FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can insert their chat messages" ON chat_messages;
CREATE POLICY "Org members can insert their chat messages"
  ON chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can update their chat messages" ON chat_messages;
CREATE POLICY "Org members can update their chat messages"
  ON chat_messages FOR UPDATE
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Chat participants org policies
DROP POLICY IF EXISTS "Org members can view their chat participants" ON chat_participants;
CREATE POLICY "Org members can view their chat participants"
  ON chat_participants FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can manage their chat participants" ON chat_participants;
CREATE POLICY "Org members can manage their chat participants"
  ON chat_participants FOR ALL
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Broadcast announcements org policies
DROP POLICY IF EXISTS "Org members can view their announcements" ON broadcast_announcements;
CREATE POLICY "Org members can view their announcements"
  ON broadcast_announcements FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org admins can manage announcements" ON broadcast_announcements;
CREATE POLICY "Org admins can manage announcements"
  ON broadcast_announcements FOR ALL
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
  ));

-- Announcement receipts org policies
DROP POLICY IF EXISTS "Org members can view their announcement receipts" ON announcement_receipts;
CREATE POLICY "Org members can view their announcement receipts"
  ON announcement_receipts FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can insert announcement receipts" ON announcement_receipts;
CREATE POLICY "Org members can insert announcement receipts"
  ON announcement_receipts FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Product listings org policies
DROP POLICY IF EXISTS "Org members can view their product listings" ON product_listings;
CREATE POLICY "Org members can view their product listings"
  ON product_listings FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can manage their product listings" ON product_listings;
CREATE POLICY "Org members can manage their product listings"
  ON product_listings FOR ALL
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- Product image sync org policies
DROP POLICY IF EXISTS "Org members can view their product images" ON product_image_sync;
CREATE POLICY "Org members can view their product images"
  ON product_image_sync FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can manage their product images" ON product_image_sync;
CREATE POLICY "Org members can manage their product images"
  ON product_image_sync FOR ALL
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- PDF uploads org policies
DROP POLICY IF EXISTS "Org members can view their pdf uploads" ON pdf_uploads;
CREATE POLICY "Org members can view their pdf uploads"
  ON pdf_uploads FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can manage their pdf uploads" ON pdf_uploads;
CREATE POLICY "Org members can manage their pdf uploads"
  ON pdf_uploads FOR ALL
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- PDF extraction logs org policies
DROP POLICY IF EXISTS "Org members can view their pdf extraction logs" ON pdf_extraction_logs;
CREATE POLICY "Org members can view their pdf extraction logs"
  ON pdf_extraction_logs FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Org members can insert pdf extraction logs" ON pdf_extraction_logs;
CREATE POLICY "Org members can insert pdf extraction logs"
  ON pdf_extraction_logs FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));
