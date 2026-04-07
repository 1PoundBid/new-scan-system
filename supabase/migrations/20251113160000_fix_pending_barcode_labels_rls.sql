/*
  # Fix Pending Barcode Labels RLS Policies

  ## Problem
  The previous migration (20251113150000) created RLS policies that reference
  user_profiles.org_id which doesn't exist. The user_profiles table does not
  have an org_id column - users are linked to organizations through the
  organization_members table.

  ## Solution
  1. Drop the incorrect RLS policies
  2. Recreate them with the correct join through organization_members table

  ## Changes
  - Drop 4 policies from pending_barcode_labels table
  - Recreate 4 policies with correct subquery using organization_members

  ## Security
  - Maintains proper isolation between organizations
  - Users can only access barcode labels from organizations they belong to
  - All CRUD operations properly restricted by organization membership
*/

-- Drop the incorrect policies
DROP POLICY IF EXISTS "Users can view labels in their organization" ON pending_barcode_labels;
DROP POLICY IF EXISTS "Users can insert labels in their organization" ON pending_barcode_labels;
DROP POLICY IF EXISTS "Users can update labels in their organization" ON pending_barcode_labels;
DROP POLICY IF EXISTS "Users can delete labels in their organization" ON pending_barcode_labels;

-- Create corrected RLS policies using organization_members table
CREATE POLICY "Users can view labels in their organization"
  ON pending_barcode_labels FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
      AND status = 'active'
    )
  );

CREATE POLICY "Users can insert labels in their organization"
  ON pending_barcode_labels FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
      AND status = 'active'
    )
  );

CREATE POLICY "Users can update labels in their organization"
  ON pending_barcode_labels FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
      AND status = 'active'
    )
  )
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
      AND status = 'active'
    )
  );

CREATE POLICY "Users can delete labels in their organization"
  ON pending_barcode_labels FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
      AND status = 'active'
    )
  );
