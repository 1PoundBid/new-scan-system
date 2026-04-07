/*
  # Ensure Broadcast Announcements Table Exists

  ## Overview
  This migration ensures the broadcast_announcements table exists with proper
  org_id column and RLS policies for multi-tenant support.

  ## Changes
  - Create broadcast_announcements table if it doesn't exist
  - Ensure org_id column exists with proper foreign key
  - Create index on org_id for performance
  - Set up RLS policies for org-scoped access

  ## Security
  - RLS enabled on broadcast_announcements
  - Org members can view their org's announcements
  - Org admins can manage their org's announcements
  - Properly scoped by org_id to prevent cross-tenant access
*/

-- Create broadcast_announcements table if it doesn't exist
CREATE TABLE IF NOT EXISTS broadcast_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  message text NOT NULL,
  priority text NOT NULL DEFAULT 'info' CHECK (priority IN ('info', 'warning', 'urgent', 'critical')),
  created_by text NOT NULL,
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  is_active boolean DEFAULT true,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE
);

-- Add org_id column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'broadcast_announcements'
    AND column_name = 'org_id'
  ) THEN
    ALTER TABLE broadcast_announcements
    ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Create index on org_id for performance
CREATE INDEX IF NOT EXISTS idx_broadcast_announcements_org_id ON broadcast_announcements(org_id);
CREATE INDEX IF NOT EXISTS idx_broadcast_announcements_active ON broadcast_announcements(is_active);
CREATE INDEX IF NOT EXISTS idx_broadcast_announcements_expires ON broadcast_announcements(expires_at);

-- Enable RLS
ALTER TABLE broadcast_announcements ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate them
DROP POLICY IF EXISTS "Public can view announcements" ON broadcast_announcements;
DROP POLICY IF EXISTS "Public can insert announcements" ON broadcast_announcements;
DROP POLICY IF EXISTS "Public can update announcements" ON broadcast_announcements;
DROP POLICY IF EXISTS "Org members can view their announcements" ON broadcast_announcements;
DROP POLICY IF EXISTS "Org admins can manage announcements" ON broadcast_announcements;

-- RLS Policy: Org members can view active announcements for their org
CREATE POLICY "Org members can view their announcements"
  ON broadcast_announcements FOR SELECT
  TO authenticated
  USING (
    is_active = true
    AND (expires_at IS NULL OR expires_at > now())
    AND org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

-- RLS Policy: Org admins and owners can create announcements for their org
CREATE POLICY "Org admins can create announcements"
  ON broadcast_announcements FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- RLS Policy: Org admins and owners can update their org's announcements
CREATE POLICY "Org admins can update announcements"
  ON broadcast_announcements FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- RLS Policy: Org admins and owners can delete their org's announcements
CREATE POLICY "Org admins can delete announcements"
  ON broadcast_announcements FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );