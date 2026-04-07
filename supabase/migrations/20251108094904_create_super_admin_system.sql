/*
  # Create Super Admin System

  ## Overview
  This migration creates a comprehensive super admin system that allows
  platform-level administration across all organizations.

  ## New Tables

  ### 1. user_profiles
  Stores user profile information including admin privileges
    - `id` (uuid, primary key)
    - `user_id` (uuid, unique) - References auth.users
    - `is_super_admin` (boolean) - Global admin access flag
    - `email` (text) - Cached email for quick lookups
    - `full_name` (text) - User's full name
    - `last_login_at` (timestamptz) - Last login timestamp
    - `created_at` (timestamptz) - Profile creation date
    - `updated_at` (timestamptz) - Last profile update

  ### 2. admin_audit_log
  Tracks all administrative actions for security and compliance
    - `id` (uuid, primary key)
    - `admin_user_id` (uuid) - References auth.users (who performed action)
    - `action_type` (text) - Type of action performed
    - `target_user_id` (uuid) - User affected by action (if applicable)
    - `details` (jsonb) - Additional action details
    - `ip_address` (text) - IP address of admin
    - `user_agent` (text) - Browser/client information
    - `created_at` (timestamptz) - When action occurred

  ## Security
  - Enable RLS on all tables
  - Users can read their own profile
  - Only super admins can modify admin status
  - Only super admins can view audit logs
  - Automatic triggers to maintain data integrity

  ## Important Notes
  - The super admin email will be set during migration
  - Audit logging is automatic via triggers
  - Super admin checks use secure database functions
*/

-- Create user_profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_super_admin boolean DEFAULT false,
  email text,
  full_name text,
  last_login_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create admin_audit_log table
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type text NOT NULL,
  target_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  details jsonb DEFAULT '{}'::jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_is_super_admin ON user_profiles(is_super_admin) WHERE is_super_admin = true;
CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON user_profiles(email);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_admin_user_id ON admin_audit_log(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_target_user_id ON admin_audit_log(target_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created_at ON admin_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_action_type ON admin_audit_log(action_type);

-- Enable RLS
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_log ENABLE ROW LEVEL SECURITY;

-- Create secure function to check if a user is a super admin
CREATE OR REPLACE FUNCTION is_super_admin(user_uuid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM user_profiles
    WHERE user_id = user_uuid AND is_super_admin = true
  );
END;
$$;

-- Create function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Create trigger to update updated_at on user_profiles
DROP TRIGGER IF EXISTS set_updated_at ON user_profiles;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create function to log admin actions
CREATE OR REPLACE FUNCTION log_admin_action()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Only log if the user making the change is a super admin
  IF is_super_admin(auth.uid()) THEN
    INSERT INTO admin_audit_log (
      admin_user_id,
      action_type,
      target_user_id,
      details
    ) VALUES (
      auth.uid(),
      TG_OP || '_' || TG_TABLE_NAME,
      COALESCE(NEW.user_id, OLD.user_id),
      jsonb_build_object(
        'old', to_jsonb(OLD),
        'new', to_jsonb(NEW)
      )
    );
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Create trigger to log changes to user_profiles admin status
DROP TRIGGER IF EXISTS log_profile_changes ON user_profiles;
CREATE TRIGGER log_profile_changes
  AFTER INSERT OR UPDATE OR DELETE ON user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION log_admin_action();

-- RLS Policies for user_profiles

-- All authenticated users can view their own profile
CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Super admins can view all profiles
CREATE POLICY "Super admins can view all profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (is_super_admin(auth.uid()));

-- Users can insert their own profile (auto-created on signup)
CREATE POLICY "Users can create own profile"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Users can update their own profile (except admin status)
CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid() AND
    is_super_admin = (SELECT is_super_admin FROM user_profiles WHERE user_id = auth.uid())
  );

-- Only super admins can modify super admin status
CREATE POLICY "Super admins can modify admin status"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (is_super_admin(auth.uid()))
  WITH CHECK (is_super_admin(auth.uid()));

-- Only super admins can delete profiles
CREATE POLICY "Super admins can delete profiles"
  ON user_profiles FOR DELETE
  TO authenticated
  USING (is_super_admin(auth.uid()));

-- RLS Policies for admin_audit_log

-- Only super admins can view audit logs
CREATE POLICY "Super admins can view audit logs"
  ON admin_audit_log FOR SELECT
  TO authenticated
  USING (is_super_admin(auth.uid()));

-- System can insert audit logs (via trigger)
CREATE POLICY "System can insert audit logs"
  ON admin_audit_log FOR INSERT
  TO authenticated
  WITH CHECK (admin_user_id = auth.uid() AND is_super_admin(auth.uid()));

-- Create function to automatically create user profile on signup
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO user_profiles (user_id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name')
  )
  ON CONFLICT (user_id) DO UPDATE
  SET
    email = EXCLUDED.email,
    full_name = COALESCE(EXCLUDED.full_name, user_profiles.full_name),
    last_login_at = now();

  RETURN NEW;
END;
$$;

-- Create trigger to auto-create profile on user signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_user_profile();

-- Set the initial super admin (neilsen4tools@hotmail.co.uk)
DO $$
DECLARE
  admin_user_id uuid;
BEGIN
  -- Find the user ID for the admin email
  SELECT id INTO admin_user_id
  FROM auth.users
  WHERE email = 'neilsen4tools@hotmail.co.uk'
  LIMIT 1;

  -- If user exists, create or update their profile with super admin access
  IF admin_user_id IS NOT NULL THEN
    INSERT INTO user_profiles (user_id, email, is_super_admin, created_at, updated_at)
    VALUES (
      admin_user_id,
      'neilsen4tools@hotmail.co.uk',
      true,
      now(),
      now()
    )
    ON CONFLICT (user_id) DO UPDATE
    SET
      is_super_admin = true,
      email = 'neilsen4tools@hotmail.co.uk',
      updated_at = now();

    -- Log the initial admin creation
    INSERT INTO admin_audit_log (
      admin_user_id,
      action_type,
      target_user_id,
      details
    ) VALUES (
      admin_user_id,
      'INITIAL_SUPER_ADMIN_SETUP',
      admin_user_id,
      jsonb_build_object(
        'note', 'Initial super admin setup via migration',
        'email', 'neilsen4tools@hotmail.co.uk'
      )
    );
  END IF;
END $$;
