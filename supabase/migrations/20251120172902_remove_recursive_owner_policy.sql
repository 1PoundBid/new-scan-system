/*
  # Remove Recursive Owner Policy
  
  ## Problem
  The "Owners can manage members" policy still causes recursion.
  
  ## Solution
  Keep only the essential non-recursive policies:
  1. Users can view their own membership (for login/loading org)
  2. Service role has full access (for edge functions)
  3. Remove the owner management policy (can be added back later with a helper function)
*/

-- Drop the recursive policy
DROP POLICY IF EXISTS "Owners can manage members" ON organization_members;

-- For now, only allow:
-- 1. Users to see their own membership (already exists)
-- 2. Service role to do everything (already exists)