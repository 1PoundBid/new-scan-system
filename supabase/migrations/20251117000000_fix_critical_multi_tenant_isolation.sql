/*
  # Fix Critical Multi-Tenant Isolation Issues

  ## Overview
  This migration resolves critical security and data isolation issues in the multi-tenant architecture.

  ## Changes Made

  ### 1. Add org_id to Configuration Tables
  - whatnot_settings
  - whatnot_messages
  - whatnot_replies
  - whatnot_logs

  ### 2. Remove Conflicting Public RLS Policies
  - Drop public access policies on orders, items, scan_logs
  - Keep only authenticated org-member policies
  - Ensures proper multi-tenant isolation

  ### 3. Fix whatnot_settings Unique Constraint
  - Change from global unique key to org-scoped unique (org_id, key)
  - Allow each organization to have its own settings

  ### 4. Add Missing Indexes
  - Create performance indexes on new org_id columns

  ## Security Notes
  - BREAKING CHANGE: Public policies removed - authentication now required
  - All configuration data now properly isolated by organization
  - Existing data migrated to appropriate organizations
*/

-- =============================================================================
-- STEP 1: Add org_id to whatnot_settings
-- =============================================================================

DO $$
DECLARE
  legacy_org_id uuid;
BEGIN
  -- Get or create legacy organization
  SELECT id INTO legacy_org_id FROM organizations WHERE slug = 'legacy' LIMIT 1;

  IF legacy_org_id IS NULL THEN
    INSERT INTO organizations (name, slug, is_legacy, created_at)
    VALUES ('Legacy Organization', 'legacy', true, now())
    RETURNING id INTO legacy_org_id;
  END IF;

  -- Add org_id to whatnot_settings if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_settings' AND column_name = 'org_id'
  ) THEN
    -- Add column
    ALTER TABLE whatnot_settings ADD COLUMN org_id uuid REFERENCES organizations(id);

    -- Populate existing rows
    UPDATE whatnot_settings SET org_id = legacy_org_id WHERE org_id IS NULL;

    -- Make it NOT NULL after populating
    ALTER TABLE whatnot_settings ALTER COLUMN org_id SET NOT NULL;

    -- Drop old unique constraint on key
    ALTER TABLE whatnot_settings DROP CONSTRAINT IF EXISTS whatnot_settings_key_key;

    -- Add new unique constraint scoped to org
    ALTER TABLE whatnot_settings ADD CONSTRAINT whatnot_settings_org_id_key_unique UNIQUE (org_id, key);

    -- Add index for performance
    CREATE INDEX IF NOT EXISTS idx_whatnot_settings_org_id ON whatnot_settings(org_id);
  END IF;

  -- Add org_id to whatnot_messages if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_messages' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE whatnot_messages ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE whatnot_messages SET org_id = legacy_org_id WHERE org_id IS NULL;
    ALTER TABLE whatnot_messages ALTER COLUMN org_id SET NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_whatnot_messages_org_id ON whatnot_messages(org_id);

    -- Update unique constraint to be org-scoped
    ALTER TABLE whatnot_messages DROP CONSTRAINT IF EXISTS whatnot_messages_message_id_key;
    ALTER TABLE whatnot_messages ADD CONSTRAINT whatnot_messages_org_id_message_id_unique UNIQUE (org_id, message_id);
  END IF;

  -- Add org_id to whatnot_replies if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_replies' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE whatnot_replies ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE whatnot_replies SET org_id = legacy_org_id WHERE org_id IS NULL;
    ALTER TABLE whatnot_replies ALTER COLUMN org_id SET NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_whatnot_replies_org_id ON whatnot_replies(org_id);
  END IF;

  -- Add org_id to whatnot_logs if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'whatnot_logs' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE whatnot_logs ADD COLUMN org_id uuid REFERENCES organizations(id);
    UPDATE whatnot_logs SET org_id = legacy_org_id WHERE org_id IS NULL;
    ALTER TABLE whatnot_logs ALTER COLUMN org_id SET NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_whatnot_logs_org_id ON whatnot_logs(org_id);
  END IF;

END $$;

-- =============================================================================
-- STEP 2: Remove Conflicting Public RLS Policies
-- =============================================================================

-- Drop all public policies on orders
DROP POLICY IF EXISTS "Public can view orders" ON orders;
DROP POLICY IF EXISTS "Public can insert orders" ON orders;
DROP POLICY IF EXISTS "Public can update orders" ON orders;
DROP POLICY IF EXISTS "Public can delete orders" ON orders;

-- Drop all public policies on items
DROP POLICY IF EXISTS "Public can view items" ON items;
DROP POLICY IF EXISTS "Public can insert items" ON items;
DROP POLICY IF EXISTS "Public can update items" ON items;
DROP POLICY IF EXISTS "Public can delete items" ON items;

-- Drop all public policies on scan_logs
DROP POLICY IF EXISTS "Public can view scan logs" ON scan_logs;
DROP POLICY IF EXISTS "Public can insert scan logs" ON scan_logs;

-- Drop all public policies on boxes
DROP POLICY IF EXISTS "Public can view boxes" ON boxes;
DROP POLICY IF EXISTS "Public can insert boxes" ON boxes;
DROP POLICY IF EXISTS "Public can update boxes" ON boxes;
DROP POLICY IF EXISTS "Public can delete boxes" ON boxes;

-- =============================================================================
-- STEP 3: Update RLS Policies for Whatnot Tables
-- =============================================================================

-- whatnot_settings: org-scoped policies
DROP POLICY IF EXISTS "Authenticated users can view settings" ON whatnot_settings;
DROP POLICY IF EXISTS "Authenticated users can insert settings" ON whatnot_settings;
DROP POLICY IF EXISTS "Authenticated users can update settings" ON whatnot_settings;

CREATE POLICY "Org members can view their settings"
  ON whatnot_settings FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Org members can insert their settings"
  ON whatnot_settings FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Org members can update their settings"
  ON whatnot_settings FOR UPDATE
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ))
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- whatnot_messages: org-scoped policies
DROP POLICY IF EXISTS "Authenticated users can view messages" ON whatnot_messages;
DROP POLICY IF EXISTS "Authenticated users can insert messages" ON whatnot_messages;
DROP POLICY IF EXISTS "Authenticated users can update messages" ON whatnot_messages;

CREATE POLICY "Org members can view their messages"
  ON whatnot_messages FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Org members can insert their messages"
  ON whatnot_messages FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Org members can update their messages"
  ON whatnot_messages FOR UPDATE
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ))
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- whatnot_replies: org-scoped policies
DROP POLICY IF EXISTS "Authenticated users can view replies" ON whatnot_replies;
DROP POLICY IF EXISTS "Authenticated users can insert replies" ON whatnot_replies;

CREATE POLICY "Org members can view their replies"
  ON whatnot_replies FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Org members can insert their replies"
  ON whatnot_replies FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- whatnot_logs: org-scoped policies
DROP POLICY IF EXISTS "Authenticated users can view logs" ON whatnot_logs;
DROP POLICY IF EXISTS "Authenticated users can insert logs" ON whatnot_logs;

CREATE POLICY "Org members can view their logs"
  ON whatnot_logs FOR SELECT
  TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Org members can insert their logs"
  ON whatnot_logs FOR INSERT
  TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members WHERE user_id = auth.uid()
  ));

-- =============================================================================
-- STEP 4: Verify Core Tables Have Proper Constraints
-- =============================================================================

-- Ensure orders has org-scoped customer_number uniqueness
DO $$
BEGIN
  -- Drop any global customer_number unique constraint if it exists
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'orders_customer_number_key'
  ) THEN
    ALTER TABLE orders DROP CONSTRAINT orders_customer_number_key;
  END IF;

  -- Add org-scoped unique constraint if not exists
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'orders_org_id_customer_number_unique'
  ) THEN
    ALTER TABLE orders ADD CONSTRAINT orders_org_id_customer_number_unique
      UNIQUE (org_id, customer_number);
  END IF;
END $$;

-- =============================================================================
-- STEP 5: Create Helper Function for Org Membership Check
-- =============================================================================

-- This function is used to optimize RLS policy checks
CREATE OR REPLACE FUNCTION is_org_member(check_org_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM organization_members
    WHERE user_id = auth.uid()
    AND org_id = check_org_id
    AND status = 'active'
  );
$$;
