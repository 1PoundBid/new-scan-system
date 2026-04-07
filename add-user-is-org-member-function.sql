-- ============================================================================
-- ADD user_is_org_member FUNCTION
-- This is the missing function used by RLS policies
-- ============================================================================

-- Function: Check if CURRENT user is member of organization
-- This is used extensively in RLS policies throughout the database
CREATE OR REPLACE FUNCTION public.user_is_org_member(org_uuid uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE org_id = org_uuid
      AND user_id = auth.uid()
      AND status = 'active'
  );
END;
$$;

COMMENT ON FUNCTION public.user_is_org_member(uuid) IS 'Checks if the current user is an active member of the specified organization. Used by RLS policies.';

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.user_is_org_member(uuid) TO authenticated, anon;

-- Verify function was created
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'user_is_org_member'
      AND pronamespace = 'public'::regnamespace
  ) THEN
    RAISE NOTICE '✓ Function user_is_org_member created successfully';
  ELSE
    RAISE EXCEPTION '✗ Failed to create user_is_org_member function';
  END IF;
END;
$$;
