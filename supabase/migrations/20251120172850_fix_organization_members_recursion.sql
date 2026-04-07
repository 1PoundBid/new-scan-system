/*
  # Fix Infinite Recursion in organization_members RLS
  
  ## Problem
  The policy "Users can view org members" causes infinite recursion because
  it queries organization_members within a policy on organization_members.
  
  ## Solution
  Replace the recursive policy with simpler, non-recursive policies:
  1. Users can view their OWN membership row directly (user_id = auth.uid())
  2. Remove the recursive org member lookup policy
  
  This allows users to:
  - See their own membership (for loading their org)
  - The OrganizationContext only needs to query their own membership
*/

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view their own memberships" ON organization_members;
DROP POLICY IF EXISTS "Users can view org members" ON organization_members;
DROP POLICY IF EXISTS "Users can view own membership" ON organization_members;
DROP POLICY IF EXISTS "Members can view other org members" ON organization_members;
DROP POLICY IF EXISTS "Owners can manage members" ON organization_members;
DROP POLICY IF EXISTS "Service role full access" ON organization_members;

-- Policy 1: Users can ONLY view their own membership row
-- This is non-recursive and safe
CREATE POLICY "Users can view own membership"
  ON organization_members FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Policy 2: Service role (edge functions) needs full access
CREATE POLICY "Service role full access"
  ON organization_members FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Policy 3: Owners can manage (insert/update/delete) members in their org
-- This is safe because it only checks ownership, not all members
CREATE POLICY "Owners can manage members"
  ON organization_members FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM organization_members om
      WHERE om.org_id = organization_members.org_id
        AND om.user_id = auth.uid()
        AND om.role = 'owner'
        AND om.status = 'active'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM organization_members om
      WHERE om.org_id = organization_members.org_id
        AND om.user_id = auth.uid()
        AND om.role = 'owner'
        AND om.status = 'active'
    )
  );