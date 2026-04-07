/*
  # Verify and Fix RLS Policies for New User Signup Access

  1. Purpose
    - Ensure new users can immediately access their organization after signup
    - Fix any circular dependency issues in RLS policies
    - Add direct owner_id check as fallback

  2. Changes
    - Add policy for users to view organizations they own directly
    - Ensure no circular RLS dependencies block new user access
*/

-- Drop and recreate organizations policies to ensure correct order

-- Policy 1: Public can view by slug (for landing pages, etc)
DROP POLICY IF EXISTS "Public can view organizations by slug" ON organizations;
CREATE POLICY "Public can view organizations by slug"
  ON organizations FOR SELECT
  TO public
  USING (true);

-- Policy 2: Users can view organizations they OWN (direct check, no circular dependency)
DROP POLICY IF EXISTS "Users can view organizations they own" ON organizations;
CREATE POLICY "Users can view organizations they own"
  ON organizations FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid());

-- Policy 3: Users can view organizations they are MEMBERS of
DROP POLICY IF EXISTS "Users can view their organizations" ON organizations;
CREATE POLICY "Users can view their organizations"
  ON organizations FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Policy 4: Users can create organizations
DROP POLICY IF EXISTS "Users can create organizations" ON organizations;
CREATE POLICY "Users can create organizations"
  ON organizations FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

-- Policy 5: Owners can update their organizations
DROP POLICY IF EXISTS "Owners can update their organizations" ON organizations;
CREATE POLICY "Owners can update their organizations"
  ON organizations FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Policy 6: Owners can delete their organizations
DROP POLICY IF EXISTS "Owners can delete their organizations" ON organizations;
CREATE POLICY "Owners can delete their organizations"
  ON organizations FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- Verify organization_subscriptions also allows new user access
DROP POLICY IF EXISTS "Users can view their org subscriptions" ON organization_subscriptions;
CREATE POLICY "Users can view their org subscriptions"
  ON organization_subscriptions FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT id FROM organizations WHERE owner_id = auth.uid()
      UNION
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

COMMENT ON POLICY "Users can view organizations they own" ON organizations IS
  'Allows users immediate access to organizations they own - critical for new user signup flow';

COMMENT ON POLICY "Users can view their org subscriptions" ON organization_subscriptions IS
  'Allows users to view subscription status during and after signup';
