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
CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Super admins can view all profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (is_super_admin(auth.uid()));

CREATE POLICY "Users can create own profile"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid() AND
    is_super_admin = (SELECT is_super_admin FROM user_profiles WHERE user_id = auth.uid())
  );

CREATE POLICY "Super admins can modify admin status"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (is_super_admin(auth.uid()))
  WITH CHECK (is_super_admin(auth.uid()));

CREATE POLICY "Super admins can delete profiles"
  ON user_profiles FOR DELETE
  TO authenticated
  USING (is_super_admin(auth.uid()));

-- RLS Policies for admin_audit_log
CREATE POLICY "Super admins can view audit logs"
  ON admin_audit_log FOR SELECT
  TO authenticated
  USING (is_super_admin(auth.uid()));

CREATE POLICY "System can insert audit logs"
  ON admin_audit_log FOR INSERT
  TO authenticated
  WITH CHECK (admin_user_id = auth.uid() AND is_super_admin(auth.uid()));