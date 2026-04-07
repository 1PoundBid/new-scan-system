/*
  # Fix Auth Trigger for Login Issues

  ## Overview
  The trigger on auth.users might be causing login issues because it fires on UPDATE
  as well as INSERT, and the RLS policies might be blocking the profile update.

  ## Changes
  - Recreate the trigger to only fire on INSERT (new user signups)
  - Make the profile creation function more robust with better error handling
  - Use SECURITY DEFINER to bypass RLS during profile creation

  ## Security
  - Function runs with elevated privileges (SECURITY DEFINER)
  - Still maintains security by only creating/updating the calling user's profile
*/

-- Drop the existing trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Recreate the function with better error handling
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only create profile on INSERT, not UPDATE
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.user_profiles (user_id, email, full_name, last_login_at)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
      now()
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the authentication
    RAISE WARNING 'Error creating user profile: %', SQLERRM;
    RETURN NEW;
END;
$$;

-- Recreate trigger to only fire on INSERT (new signups)
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_user_profile();

-- Also create a separate function to update last_login_at without triggering issues
CREATE OR REPLACE FUNCTION update_user_last_login()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only update if last_sign_in_at changed (meaning a new login occurred)
  IF TG_OP = 'UPDATE' AND OLD.last_sign_in_at IS DISTINCT FROM NEW.last_sign_in_at THEN
    UPDATE public.user_profiles
    SET last_login_at = NEW.last_sign_in_at
    WHERE user_id = NEW.id;
  END IF;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Don't fail authentication if profile update fails
    RAISE WARNING 'Error updating last login: %', SQLERRM;
    RETURN NEW;
END;
$$;

-- Create trigger for updating last login time
DROP TRIGGER IF EXISTS on_auth_user_login ON auth.users;
CREATE TRIGGER on_auth_user_login
  AFTER UPDATE ON auth.users
  FOR EACH ROW
  WHEN (OLD.last_sign_in_at IS DISTINCT FROM NEW.last_sign_in_at)
  EXECUTE FUNCTION update_user_last_login();
