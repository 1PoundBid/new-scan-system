/*
  # Fix Items Table Constraints - Organization Scoped

  ## Overview
  This migration fixes the duplicate item_number issue by removing the global unique constraint
  and making item_number unique only within each organization.

  ## Problem
  - The items table has a global UNIQUE constraint: item_number text NOT NULL UNIQUE
  - This prevents different organizations from having items with the same item numbers
  - This is the same issue as with customer_number, but for the items table
  - Error: "duplicate key value violates unique constraint 'items_item_number_key'"

  ## Solution
  1. Drop the global UNIQUE constraint on item_number if it exists
  2. Create an org-scoped unique index on (org_id, item_number)
  3. Allow the same item numbers across different organizations
  4. Maintain uniqueness within each organization

  ## Expected Behavior After Migration
  - Different organizations can have items with the same item numbers
  - Item numbers remain unique within each organization
  - No cross-organization item conflicts
  - Works consistently across all accounts

  ## Security
  - Maintains complete data isolation between organizations
  - RLS policies continue to enforce org-level access control
*/

-- Step 1: Drop the old global UNIQUE constraint on item_number if it exists
DO $$
BEGIN
  -- Check if the old constraint exists and drop it
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'items_item_number_key'
    AND conrelid = 'items'::regclass
  ) THEN
    ALTER TABLE items DROP CONSTRAINT items_item_number_key;
    RAISE NOTICE 'Dropped global unique constraint items_item_number_key';
  ELSE
    RAISE NOTICE 'Global unique constraint items_item_number_key does not exist (already removed)';
  END IF;

  -- Also check for any other unique constraints on item_number alone
  IF EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attnum = ANY(c.conkey) AND a.attrelid = c.conrelid
    WHERE c.conrelid = 'items'::regclass
    AND c.contype = 'u'
    AND a.attname = 'item_number'
    AND array_length(c.conkey, 1) = 1
  ) THEN
    -- Get the constraint name and drop it
    DECLARE
      constraint_name text;
    BEGIN
      SELECT c.conname INTO constraint_name
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attnum = ANY(c.conkey) AND a.attrelid = c.conrelid
      WHERE c.conrelid = 'items'::regclass
      AND c.contype = 'u'
      AND a.attname = 'item_number'
      AND array_length(c.conkey, 1) = 1
      LIMIT 1;

      IF constraint_name IS NOT NULL THEN
        EXECUTE 'ALTER TABLE items DROP CONSTRAINT ' || quote_ident(constraint_name);
        RAISE NOTICE 'Dropped additional unique constraint: %', constraint_name;
      END IF;
    END;
  END IF;
END $$;

-- Step 2: Ensure org_id column exists and is properly configured on items table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'org_id'
  ) THEN
    ALTER TABLE items ADD COLUMN org_id uuid REFERENCES organizations(id) ON DELETE CASCADE;
    RAISE NOTICE 'Added org_id column to items table';
  ELSE
    RAISE NOTICE 'org_id column already exists on items table';
  END IF;
END $$;

-- Step 3: Verify all items have org_id populated
DO $$
DECLARE
  orphaned_count integer;
BEGIN
  SELECT COUNT(*) INTO orphaned_count
  FROM items
  WHERE org_id IS NULL;

  IF orphaned_count > 0 THEN
    RAISE WARNING 'Found % items without org_id. These must be manually assigned to an organization.', orphaned_count;
  ELSE
    RAISE NOTICE 'All items have org_id properly assigned';
  END IF;
END $$;

-- Step 4: Drop existing org-scoped index if it exists and recreate it
DROP INDEX IF EXISTS idx_items_org_item_number;

-- Create the org-scoped unique index for item_number
-- This allows item_number="small #1" in org A and item_number="small #1" in org B
-- But prevents duplicate item_number="small #1" within the same org
CREATE UNIQUE INDEX idx_items_org_item_number
  ON items(org_id, item_number)
  WHERE org_id IS NOT NULL;

-- Step 5: Create additional performance indexes
CREATE INDEX IF NOT EXISTS idx_items_org_id ON items(org_id);
CREATE INDEX IF NOT EXISTS idx_items_item_number ON items(item_number);
CREATE INDEX IF NOT EXISTS idx_items_order_id ON items(order_id);
CREATE INDEX IF NOT EXISTS idx_items_status_org ON items(org_id, status);

-- Step 6: Add a database function to verify items constraint configuration
CREATE OR REPLACE FUNCTION verify_items_constraints()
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
      WHEN c.contype = 'u' AND array_length(c.conkey, 1) = 1 AND 'item_number' = ANY(
        ARRAY(
          SELECT a.attname
          FROM pg_attribute a
          WHERE a.attnum = ANY(c.conkey)
          AND a.attrelid = c.conrelid
        )
      ) THEN 'PROBLEM: Global unique constraint on item_number'
      WHEN c.contype = 'u' AND array_length(c.conkey, 1) > 1 THEN 'OK: Organization-scoped unique constraint'
      ELSE 'OK'
    END as status
  FROM pg_constraint c
  WHERE c.conrelid = 'items'::regclass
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
      WHEN i.indexname = 'idx_items_org_item_number' THEN 'OK: Correct org-scoped index'
      WHEN i.indexname LIKE '%item_number%' AND i.indexname NOT LIKE '%org%' THEN 'WARNING: May be global constraint'
      ELSE 'OK'
    END as status
  FROM pg_indexes i
  WHERE i.tablename = 'items'
  AND i.indexname LIKE '%item_number%';
END;
$$ LANGUAGE plpgsql;

-- Step 7: Run verification and log results
DO $$
DECLARE
  result_record RECORD;
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Items Table Constraint Verification';
  RAISE NOTICE '========================================';

  FOR result_record IN SELECT * FROM verify_items_constraints() LOOP
    RAISE NOTICE 'Type: %, Name: %, Columns: %, Org-Scoped: %, Status: %',
      result_record.constraint_type,
      result_record.constraint_name,
      result_record.columns_involved,
      result_record.is_org_scoped,
      result_record.status;
  END LOOP;

  RAISE NOTICE '========================================';
  RAISE NOTICE 'Items constraint migration completed';
  RAISE NOTICE '========================================';
END $$;

-- Step 8: Add comments to document the constraint structure
COMMENT ON TABLE items IS 'Individual items within orders. The item_number field is unique per organization via idx_items_org_item_number index.';
COMMENT ON COLUMN items.item_number IS 'Item identifier/barcode, unique within each organization. Different organizations can have the same item numbers.';
COMMENT ON COLUMN items.org_id IS 'Organization ID - required for multi-tenant data isolation. All queries must filter by org_id.';
