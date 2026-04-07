/*
  # Fix Organization Members RLS Infinite Recursion

  ## Problem
  The RLS policies on organization_members table have infinite recursion because
  they query the same table they're protecting, creating a circular dependency.

  ## Solution
  1. Drop the problematic recursive policies
  2. Create a helper function that bypasses RLS to check membership
  3. Create new non-recursive policies using the helper function

  ## Security
  The helper function uses SECURITY DEFINER but only returns boolean membership check,
  preventing any data leakage while breaking the recursion cycle.
*/

-- Drop existing recursive policies
DROP POLICY IF EXISTS "Members can view their org members" ON organization_members;
DROP POLICY IF EXISTS "Admins can add members" ON organization_members;
DROP POLICY IF EXISTS "Admins can update members" ON organization_members;
DROP POLICY IF EXISTS "Admins can remove members" ON organization_members;
DROP POLICY IF EXISTS "Public can view organization members" ON organization_members;

-- Create helper function to check if user is member of an org (breaks recursion)
CREATE OR REPLACE FUNCTION is_org_member(org_uuid uuid, user_uuid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM organization_members
    WHERE org_id = org_uuid 
      AND user_id = user_uuid
      AND status = 'active'
  );
$$;

-- Create helper function to check if user is admin/owner of an org (breaks recursion)
CREATE OR REPLACE FUNCTION is_org_admin(org_uuid uuid, user_uuid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM organization_members
    WHERE org_id = org_uuid 
      AND user_id = user_uuid
      AND role IN ('owner', 'admin')
      AND status = 'active'
  );
$$;

-- Create new non-recursive policies using helper functions

-- SELECT: Members can view members of their organizations
CREATE POLICY "Members can view org members"
  ON organization_members
  FOR SELECT
  TO authenticated
  USING (is_org_member(org_id, auth.uid()));

-- INSERT: Admins can add members
CREATE POLICY "Admins can add members"
  ON organization_members
  FOR INSERT
  TO authenticated
  WITH CHECK (is_org_admin(org_id, auth.uid()));

-- UPDATE: Admins can update members
CREATE POLICY "Admins can update members"
  ON organization_members
  FOR UPDATE
  TO authenticated
  USING (is_org_admin(org_id, auth.uid()));

-- DELETE: Admins can remove members
CREATE POLICY "Admins can remove members"
  ON organization_members
  FOR DELETE
  TO authenticated
  USING (is_org_admin(org_id, auth.uid()));

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION is_org_member TO authenticated;
GRANT EXECUTE ON FUNCTION is_org_admin TO authenticated;
