/*
  # Fix Customer Number Constraints - Organization Scoped

  ## Overview
  This migration fixes the duplicate customer number issue by ensuring that customer_number
  is unique ONLY within each organization, not globally across all organizations.

  ## Problem
  - Some accounts (like Bargain Depo) are experiencing "duplicate customer number" errors
  - The issue is caused by conflicting unique constraints on the orders.customer_number field
  - Old migrations had a global UNIQUE constraint: customer_number integer NOT NULL UNIQUE
  - New migrations have an org-scoped unique index: idx_orders_org_customer_number
  - The database may still have remnants of the old global constraint

  ## Solution
  1. Drop any global UNIQUE constraint on customer_number if it exists
  2. Ensure the org-scoped unique index exists and is the only constraint
  3. Verify all orders have proper org_id values
  4. Add safeguards to prevent future constraint conflicts

  ## Expected Behavior After Migration
  - Different organizations can use the same customer numbers (1, 2, 3, etc.)
  - Customer numbers remain unique within each organization
  - No cross-organization data conflicts
  - Works consistently across all accounts (neilsen4tools, Bargain Depo, etc.)

  ## Security
  - Maintains complete data isolation between organizations
  - RLS policies continue to enforce org-level access control
*/

-- Step 1: Drop the old global UNIQUE constraint if it exists
DO $$
BEGIN
  -- Check if the old constraint exists and drop it
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'orders_customer_number_key'
    AND conrelid = 'orders'::regclass
  ) THEN
    ALTER TABLE orders DROP CONSTRAINT orders_customer_number_key;
    RAISE NOTICE 'Dropped global unique constraint orders_customer_number_key';
  ELSE
    RAISE NOTICE 'Global unique constraint orders_customer_number_key does not exist (already removed)';
  END IF;

  -- Also check for any other unique constraints on customer_number alone
  IF EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attnum = ANY(c.conkey) AND a.attrelid = c.conrelid
    WHERE c.conrelid = 'orders'::regclass
    AND c.contype = 'u'
    AND a.attname = 'customer_number'
    AND array_length(c.conkey, 1) = 1
  ) THEN
    -- Get the constraint name and drop it
    DECLARE
      constraint_name text;
    BEGIN
      SELECT c.conname INTO constraint_name
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attnum = ANY(c.conkey) AND a.attrelid = c.conrelid
      WHERE c.conrelid = 'orders'::regclass
      AND c.contype = 'u'
      AND a.attname = 'customer_number'
      AND array_length(c.conkey, 1) = 1
      LIMIT 1;

      IF constraint_name IS NOT NULL THEN
        EXECUTE 'ALTER TABLE orders DROP CONSTRAINT ' || quote_ident(constraint_name);
        RAISE NOTICE 'Dropped additional unique constraint: %', constraint_name;
      END IF;
    END;
  END IF;
END $$;

-- Step 2: Ensure org_id column exists and is properly configured
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE orders ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
    RAISE NOTICE 'Added org_id column to orders table';
  ELSE
    RAISE NOTICE 'org_id column already exists on orders table';
  END IF;
END $$;

-- Step 3: Verify all orders have org_id populated
DO $$
DECLARE
  orphaned_count integer;
BEGIN
  SELECT COUNT(*) INTO orphaned_count
  FROM orders
  WHERE org_id IS NULL;

  IF orphaned_count > 0 THEN
    RAISE WARNING 'Found % orders without org_id. These must be manually assigned to an organization.', orphaned_count;
  ELSE
    RAISE NOTICE 'All orders have org_id properly assigned';
  END IF;
END $$;

-- Step 4: Drop and recreate the org-scoped unique index to ensure it's correct
DROP INDEX IF EXISTS idx_orders_org_customer_number;

-- Create the org-scoped unique index (the correct constraint)
-- This allows customer_number=1 in org A and customer_number=1 in org B
CREATE UNIQUE INDEX idx_orders_org_customer_number
  ON orders(org_id, customer_number)
  WHERE org_id IS NOT NULL;

-- Step 5: Create performance indexes
CREATE INDEX IF NOT EXISTS idx_orders_org_id ON orders(org_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer_number ON orders(customer_number);
CREATE INDEX IF NOT EXISTS idx_orders_status_org ON orders(org_id, status);

-- Step 6: Add a database function to verify constraint configuration
CREATE OR REPLACE FUNCTION verify_orders_constraints()
RETURNS TABLE (
  constraint_type text,
  constraint_name text,
  columns_involved text,
  is_org_scoped boolean,
  status text
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.contype::text as constraint_type,
    c.conname::text as constraint_name,
    array_to_string(ARRAY(
      SELECT a.attname
      FROM pg_attribute a
      WHERE a.attnum = ANY(c.conkey)
      AND a.attrelid = c.conrelid
    ), ', ') as columns_involved,
    (array_length(c.conkey, 1) > 1 AND 'org_id' = ANY(
      ARRAY(
        SELECT a.attname
        FROM pg_attribute a
        WHERE a.attnum = ANY(c.conkey)
        AND a.attrelid = c.conrelid
      )
    )) as is_org_scoped,
    CASE
      WHEN c.contype = 'u' AND array_length(c.conkey, 1) = 1 THEN 'PROBLEM: Global unique constraint'
      WHEN c.contype = 'u' AND array_length(c.conkey, 1) > 1 THEN 'OK: Organization-scoped unique constraint'
      ELSE 'OK'
    END as status
  FROM pg_constraint c
  WHERE c.conrelid = 'orders'::regclass
  AND c.contype = 'u'

  UNION ALL

  SELECT
    'index'::text as constraint_type,
    i.indexname::text as constraint_name,
    array_to_string(ARRAY(
      SELECT a.attname
      FROM pg_attribute a
      JOIN pg_index idx ON idx.indrelid = a.attrelid
      WHERE a.attnum = ANY(idx.indkey)
      AND idx.indexrelid = (quote_ident(i.schemaname) || '.' || quote_ident(i.indexname))::regclass
    ), ', ') as columns_involved,
    (i.indexname LIKE '%org%') as is_org_scoped,
    CASE
      WHEN i.indexname = 'idx_orders_org_customer_number' THEN 'OK: Correct org-scoped index'
      WHEN i.indexname LIKE '%customer_number%' AND i.indexname NOT LIKE '%org%' THEN 'WARNING: May be global constraint'
      ELSE 'OK'
    END as status
  FROM pg_indexes i
  WHERE i.tablename = 'orders'
  AND i.indexname LIKE '%customer_number%';
END;
$$ LANGUAGE plpgsql;

-- Step 7: Run verification and log results
DO $$
DECLARE
  result_record RECORD;
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Orders Table Constraint Verification';
  RAISE NOTICE '========================================';

  FOR result_record IN SELECT * FROM verify_orders_constraints() LOOP
    RAISE NOTICE 'Type: %, Name: %, Columns: %, Org-Scoped: %, Status: %',
      result_record.constraint_type,
      result_record.constraint_name,
      result_record.columns_involved,
      result_record.is_org_scoped,
      result_record.status;
  END LOOP;

  RAISE NOTICE '========================================';
  RAISE NOTICE 'Migration completed successfully';
  RAISE NOTICE '========================================';
END $$;

-- Step 8: Add a comment to the orders table documenting the constraint
COMMENT ON TABLE orders IS 'Customer orders with organization-scoped customer numbers. The customer_number field is unique per organization via idx_orders_org_customer_number index.';
COMMENT ON COLUMN orders.customer_number IS 'Sequential customer number (1, 2, 3...) unique within each organization. Different organizations can have the same customer numbers.';
COMMENT ON COLUMN orders.org_id IS 'Organization ID - required for multi-tenant data isolation. All queries must filter by org_id.';
