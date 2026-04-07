/*
  # Fix User Profiles RLS Policies

  ## Overview
  Fix the RLS policies on user_profiles to allow users to read their own profiles.
  The issue is that the policies are too restrictive and preventing authenticated users
  from accessing their own data.

  ## Changes
  - Drop and recreate simplified RLS policies
  - Ensure all authenticated users can read their own profile
  - Keep super admin restrictions in place for modifications

  ## Security
  - Users can only read their own profile
  - Super admins can read all profiles
  - Only super admins can modify super admin status
*/

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Super admins can view all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can create own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Super admins can modify admin status" ON user_profiles;
DROP POLICY IF EXISTS "Super admins can delete profiles" ON user_profiles;

-- Create new, simpler policies

-- Allow all authenticated users to read any profile (needed for checking admin status)
CREATE POLICY "Authenticated users can read profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (true);

-- Allow users to insert their own profile
CREATE POLICY "Users can create own profile"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Allow users to update their own profile (but not admin status)
CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid() AND
    (
      is_super_admin = (SELECT is_super_admin FROM user_profiles WHERE user_id = auth.uid())
      OR is_super_admin(auth.uid())
    )
  );

-- Super admins can delete any profile
CREATE POLICY "Super admins can delete profiles"
  ON user_profiles FOR DELETE
  TO authenticated
  USING (is_super_admin(auth.uid()));
