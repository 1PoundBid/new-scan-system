/*
  # Fix Missing RLS Policies for organization_members
  
  ## Problem
  The table `organization_members` has RLS enabled but no policies were created,
  blocking all access including from Edge Functions using service role key.
  
  ## Solution
  Add comprehensive RLS policies to allow:
  - Users to view their own memberships
  - Service role (edge functions) to query memberships for auth checks
  
  ## Policies Created
  1. Users can view their own organization memberships
  2. Users can view members of organizations they belong to
  3. Organization owners can manage members
*/

-- Drop existing policies if any
DROP POLICY IF EXISTS "Users can view their own memberships" ON organization_members;
DROP POLICY IF EXISTS "Users can view org members" ON organization_members;
DROP POLICY IF EXISTS "Owners can manage members" ON organization_members;
DROP POLICY IF EXISTS "Service role full access" ON organization_members;

-- Policy 1: Users can view their own memberships (for listing orgs they belong to)
CREATE POLICY "Users can view their own memberships"
  ON organization_members FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Policy 2: Users can view members of organizations they belong to
CREATE POLICY "Users can view org members"
  ON organization_members FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Policy 3: Organization owners can insert/update/delete members
CREATE POLICY "Owners can manage members"
  ON organization_members FOR ALL
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  )
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  );

-- Policy 4: Service role (edge functions) needs full access for auth checks
-- This is critical for stripe-checkout and other edge functions
CREATE POLICY "Service role full access"
  ON organization_members FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);