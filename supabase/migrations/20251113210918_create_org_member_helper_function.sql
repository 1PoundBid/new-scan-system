/*
  # Create Organization Member Helper Function

  ## Overview
  Creates a helper function to check if a user is a member of an organization.
  This function is used extensively in RLS policies.

  ## Functions

  ### user_is_org_member(org_uuid uuid)
  Returns true if the current user (auth.uid()) is a member of the specified organization.
*/

CREATE OR REPLACE FUNCTION user_is_org_member(org_uuid uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM organization_members
    WHERE org_id = org_uuid
      AND user_id = auth.uid()
      AND status = 'active'
  );
END;
$$;

COMMENT ON FUNCTION user_is_org_member(uuid) IS 'Checks if the current user is an active member of the specified organization';

GRANT EXECUTE ON FUNCTION user_is_org_member(uuid) TO authenticated, anon;