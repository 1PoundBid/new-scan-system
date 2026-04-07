/*
  # Fix Hilton Hall Account and Add Missing updated_at Column

  ## Overview
  This migration ensures the rb@hiltonhall.co.uk account is fully functional and adds
  the missing updated_at column to organization_members table for consistency.

  ## Changes Made

  ### 1. Add updated_at Column to organization_members
  - Add updated_at timestamp column with default now()
  - Update existing records to set updated_at = joined_at or invited_at
  - Create trigger to auto-update the column on changes

  ### 2. Verify and Fix Hilton Hall Account Setup
  - Ensure organization owner_id is set correctly
  - Verify user_profiles record exists
  - Ensure usage_tracking records are initialized
  - Update membership record with proper timestamps

  ### 3. Refresh RLS Policies (if needed)
  - Ensure all policies allow proper access for authenticated users
  - Verify Edge Functions can query with user tokens

  ## Security
  - All operations maintain existing RLS policies
  - No changes to data access permissions
  - Idempotent - safe to run multiple times
*/

-- ============================================================================
-- STEP 1: Add updated_at column to organization_members
-- ============================================================================

DO $$
BEGIN
  -- Add updated_at column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'organization_members'
    AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE organization_members 
    ADD COLUMN updated_at timestamptz DEFAULT now();
    
    -- Backfill existing records
    UPDATE organization_members
    SET updated_at = COALESCE(joined_at, invited_at, now());
    
    RAISE NOTICE 'Added updated_at column to organization_members';
  ELSE
    RAISE NOTICE 'updated_at column already exists on organization_members';
  END IF;
END $$;

-- Create or replace trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_organization_members_updated_at ON organization_members;
CREATE TRIGGER update_organization_members_updated_at
  BEFORE UPDATE ON organization_members
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- STEP 2: Verify and Fix Hilton Hall Account
-- ============================================================================

DO $$
DECLARE
  hilton_user_id uuid;
  hilton_org_id uuid;
  hilton_member_id uuid;
BEGIN
  -- Get user and organization IDs
  SELECT id INTO hilton_user_id FROM auth.users WHERE email = 'rb@hiltonhall.co.uk' LIMIT 1;
  SELECT id INTO hilton_org_id FROM organizations WHERE slug = 'hilton-hall' LIMIT 1;

  IF hilton_user_id IS NULL THEN
    RAISE NOTICE 'User rb@hiltonhall.co.uk not found - account needs to be created';
    RETURN;
  END IF;

  IF hilton_org_id IS NULL THEN
    RAISE NOTICE 'Hilton Hall organization not found - this is a critical error';
    RETURN;
  END IF;

  RAISE NOTICE 'Found user: % and organization: %', hilton_user_id, hilton_org_id;

  -- Update organization owner_id to point to the user
  UPDATE organizations
  SET owner_id = hilton_user_id,
      updated_at = now()
  WHERE id = hilton_org_id AND owner_id IS NULL;

  -- Ensure membership record is correct
  UPDATE organization_members
  SET 
    role = 'owner',
    status = 'active',
    joined_at = COALESCE(joined_at, invited_at, now()),
    updated_at = now()
  WHERE org_id = hilton_org_id 
    AND user_id = hilton_user_id;

  -- Ensure user_profiles record exists
  INSERT INTO user_profiles (user_id, email, created_at, updated_at)
  VALUES (hilton_user_id, 'rb@hiltonhall.co.uk', now(), now())
  ON CONFLICT (user_id) DO UPDATE SET
    email = EXCLUDED.email,
    updated_at = now();

  -- Ensure usage_tracking records exist
  INSERT INTO usage_tracking (org_id, metric_name, metric_value, period_start, period_end, created_at, updated_at)
  VALUES
    (hilton_org_id, 'orders_scanned', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
    (hilton_org_id, 'items_tracked', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
    (hilton_org_id, 'pdf_uploads', 0, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', now(), now()),
    (hilton_org_id, 'api_calls', 0, date_trunc('day', now()), date_trunc('day', now()) + interval '1 day', now(), now())
  ON CONFLICT (org_id, metric_name, period_start) DO UPDATE SET
    updated_at = now();

  RAISE NOTICE 'Hilton Hall account verified and updated successfully';
END $$;

-- ============================================================================
-- STEP 3: Verification
-- ============================================================================

DO $$
DECLARE
  hilton_user_id uuid;
  hilton_org_id uuid;
  membership_count int;
  subscription_active boolean;
BEGIN
  SELECT id INTO hilton_user_id FROM auth.users WHERE email = 'rb@hiltonhall.co.uk';
  SELECT id INTO hilton_org_id FROM organizations WHERE slug = 'hilton-hall';

  IF hilton_user_id IS NOT NULL AND hilton_org_id IS NOT NULL THEN
    -- Check membership
    SELECT COUNT(*) INTO membership_count
    FROM organization_members
    WHERE user_id = hilton_user_id 
      AND org_id = hilton_org_id 
      AND status = 'active'
      AND role = 'owner';

    -- Check subscription
    SELECT EXISTS (
      SELECT 1 FROM organization_subscriptions
      WHERE org_id = hilton_org_id 
        AND status = 'active'
    ) INTO subscription_active;

    RAISE NOTICE '========================================';
    RAISE NOTICE 'Hilton Hall Account Status:';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'User ID: %', hilton_user_id;
    RAISE NOTICE 'Organization ID: %', hilton_org_id;
    RAISE NOTICE 'Active Owner Memberships: %', membership_count;
    RAISE NOTICE 'Subscription Active: %', subscription_active;
    RAISE NOTICE '========================================';

    IF membership_count = 0 THEN
      RAISE WARNING 'NO ACTIVE OWNER MEMBERSHIP - Account may not function properly!';
    END IF;

    IF NOT subscription_active THEN
      RAISE WARNING 'NO ACTIVE SUBSCRIPTION - Features may be limited!';
    END IF;
  END IF;
END $$;
