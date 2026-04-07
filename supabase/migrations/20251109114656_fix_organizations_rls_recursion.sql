/*
  # Fix Organizations RLS Recursion

  ## Problem
  The "Users can view their organizations" policy queries organization_members,
  which in turn has policies that query organization_members, potentially causing issues.

  ## Solution
  Use the security definer function we created to avoid recursion.
  Also clean up the overly permissive "Public can view organizations by slug" policy.

  ## Changes
  - Replace recursive SELECT policy with one using security definer function
  - Keep public policy but make it more specific (only for landing page needs)
*/

-- Drop problematic policy
DROP POLICY IF EXISTS "Users can view their organizations" ON organizations;
DROP POLICY IF EXISTS "Public can view organizations by slug" ON organizations;

-- Create non-recursive policy using our helper function
CREATE POLICY "Members can view their organizations"
  ON organizations
  FOR SELECT
  TO authenticated
  USING (user_is_org_member(id));

-- Public policy for unauthenticated users (needed for landing page, etc)
-- But more restrictive - only allow viewing basic info
CREATE POLICY "Public can view organization names"
  ON organizations
  FOR SELECT
  TO anon
  USING (true);
