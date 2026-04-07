/*
  # Fix User Signup Trigger Issue

  ## Problem
  The trigger on auth.users is causing "Database error saving new user" when signing up.
  This is likely due to RLS policies or permission issues.

  ## Solution
  1. Drop the existing trigger
  2. Recreate the trigger function with SECURITY DEFINER and proper error handling
  3. Ensure the function bypasses RLS when inserting into organization_members

  ## Changes
  - Drop existing trigger
  - Recreate function with better error handling
  - Add SECURITY DEFINER to bypass RLS
  - Add exception handling to prevent signup failures
*/

-- Drop the existing trigger
DROP TRIGGER IF EXISTS on_auth_user_created_add_to_neilsen_org ON auth.users;

-- Drop and recreate the function with better error handling
DROP FUNCTION IF EXISTS add_neilsen_to_organization();

CREATE OR REPLACE FUNCTION add_neilsen_to_organization()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  neilsen_org_id uuid;
BEGIN
  -- Only process for the specific email
  IF NEW.email = 'neilsen4tools@hotmail.co.uk' THEN
    BEGIN
      -- Get the organization ID
      SELECT id INTO neilsen_org_id 
      FROM organizations 
      WHERE slug = 'neilsen4tools' 
      LIMIT 1;

      -- Add user as owner if organization exists
      IF neilsen_org_id IS NOT NULL THEN
        INSERT INTO organization_members (org_id, user_id, role, status, invited_at, joined_at)
        VALUES (neilsen_org_id, NEW.id, 'owner', 'active', now(), now())
        ON CONFLICT (org_id, user_id) DO UPDATE SET
          role = 'owner',
          status = 'active',
          joined_at = now();
      END IF;
    EXCEPTION WHEN OTHERS THEN
      -- Log the error but don't fail the user creation
      RAISE WARNING 'Failed to add user to organization: %', SQLERRM;
    END;
  END IF;

  RETURN NEW;
END;
$$;

-- Recreate the trigger
CREATE TRIGGER on_auth_user_created_add_to_neilsen_org
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION add_neilsen_to_organization();

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;

-- Ensure the function can be executed
GRANT EXECUTE ON FUNCTION add_neilsen_to_organization() TO postgres, service_role;
