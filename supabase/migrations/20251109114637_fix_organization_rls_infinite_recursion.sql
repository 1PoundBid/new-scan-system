/*
  # Fix Organization RLS Infinite Recursion

  ## Problem
  The RLS policy "Members can view their org members" causes infinite recursion
  because it queries organization_members table while protecting organization_members table.
  
  Also, "Public can view organization members" is too permissive and should be removed.

  ## Solution
  Replace the recursive policies with direct, non-recursive policies that:
  1. Allow users to view their own membership records directly
  2. Allow users to view other members in organizations where they are members
  3. Remove the overly permissive public access policy
  4. Use auth.uid() directly without subqueries for SELECT operations

  ## Changes
  - Drop all existing SELECT policies on organization_members
  - Create new non-recursive SELECT policies
  - Keep INSERT, UPDATE, DELETE policies (they use subqueries but only for write ops)
*/

-- Drop problematic recursive policies
DROP POLICY IF EXISTS "Members can view their org members" ON organization_members;
DROP POLICY IF EXISTS "Public can view organization members" ON organization_members;

-- Create simple, non-recursive SELECT policy
-- Users can view their own membership record directly
CREATE POLICY "Users can view own membership"
  ON organization_members
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- For viewing other members in the same org, we need a different approach
-- We'll create a security definer function to check membership without recursion
CREATE OR REPLACE FUNCTION user_is_org_member(check_org_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM organization_members 
    WHERE org_id = check_org_id 
      AND user_id = auth.uid()
      AND status = 'active'
  );
$$;

-- Now create policy that uses this function
CREATE POLICY "Members can view org members"
  ON organization_members
  FOR SELECT
  TO authenticated
  USING (user_is_org_member(org_id));

-- Grant execute permission
GRANT EXECUTE ON FUNCTION user_is_org_member(uuid) TO authenticated;

-- Add helpful comment
COMMENT ON FUNCTION user_is_org_member IS 
'Security definer function to check if the current user is a member of an organization. Used by RLS policies to avoid infinite recursion.';
