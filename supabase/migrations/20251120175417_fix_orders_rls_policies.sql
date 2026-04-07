/*
  # Fix Orders Table RLS Policies

  1. Problem
    - RLS is enabled on orders table but NO policies exist
    - This blocks all operations including inserts from authenticated users
    - Causing "new row violates row-level security policy" error

  2. Solution
    - Add policies for organization members to manage their org's orders
    - Match the pattern used by other tenant-scoped tables

  3. Security
    - All policies check org_id to prevent cross-tenant access
    - Service role gets full access for backend operations
    - Authenticated users can only access orders from their organization
*/

-- Drop any existing policies (cleanup)
DROP POLICY IF EXISTS "Service role full access" ON orders;
DROP POLICY IF EXISTS "Org members can view orders" ON orders;
DROP POLICY IF EXISTS "Org members can insert orders" ON orders;
DROP POLICY IF EXISTS "Org members can update orders" ON orders;
DROP POLICY IF EXISTS "Org members can delete orders" ON orders;

-- Service role full access (for backend operations)
CREATE POLICY "Service role full access"
  ON orders
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Organization members can view their org's orders
CREATE POLICY "Org members can view orders"
  ON orders
  FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id 
      FROM organization_members 
      WHERE user_id = auth.uid()
    )
  );

-- Organization members can insert orders for their org
CREATE POLICY "Org members can insert orders"
  ON orders
  FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id 
      FROM organization_members 
      WHERE user_id = auth.uid()
    )
  );

-- Organization members can update their org's orders
CREATE POLICY "Org members can update orders"
  ON orders
  FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id 
      FROM organization_members 
      WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    org_id IN (
      SELECT org_id 
      FROM organization_members 
      WHERE user_id = auth.uid()
    )
  );

-- Organization members can delete their org's orders
CREATE POLICY "Org members can delete orders"
  ON orders
  FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id 
      FROM organization_members 
      WHERE user_id = auth.uid()
    )
  );
