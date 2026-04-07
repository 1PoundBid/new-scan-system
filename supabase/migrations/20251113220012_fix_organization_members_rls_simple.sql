/*
  # Fix Organization Members RLS - Simple Non-Recursive Approach

  ## Problem
  Previous policies still had recursion issues.

  ## Solution
  Use simple, direct policies:
  - Users can see memberships where they are the user
  - Users can see other memberships in orgs where they are members (using helper function)

  ## Security
  - Users can always see their own memberships
  - Users can see other members only if they're in the same org
*/

-- Drop the problematic policy
DROP POLICY IF EXISTS "Members can view org members" ON organization_members;

-- Policy 1: Users can ALWAYS see their own membership records
CREATE POLICY "Users can view own membership"
  ON organization_members
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Policy 2: Users can see OTHER members in orgs where they are members
CREATE POLICY "Members can view other org members"
  ON organization_members
  FOR SELECT
  TO authenticated
  USING (
    user_id != auth.uid() 
    AND is_org_member(org_id, auth.uid())
  );
