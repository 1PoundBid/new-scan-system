/*
  # Update Buy-It-Now Counters to Track Per-Customer Per-Item

  1. Schema Changes
    - Add `item_description` column to buy_it_now_counters table
    - Update unique constraint to include item_description
    - This enables tracking counters per customer per unique item
    - Counters persist across uploads so customers continue their sequence

  2. Function Updates
    - Update `get_next_bin_counter` function to accept item_description parameter
    - Function now tracks counters separately for each unique item per customer
    - Example: Customer "john" buying "Pokemon Card" multiple times gets BIN-JO-001, BIN-JO-002, etc.
    - Same item for different customer starts fresh: Customer "alice" gets BIN-AL-001, BIN-AL-002, etc.

  3. Migration Strategy
    - Drop existing unique constraint
    - Add item_description column
    - Create new unique constraint on (customer_username, item_description, org_id)
    - Recreate function with updated signature
    - Add indexes for performance

  4. Security
    - Maintain existing RLS policies
    - Update function grants for new signature

  5. Notes
    - Existing counter records will need item_description populated on first use
    - Empty item_description will be treated as distinct from NULL for uniqueness
    - Counter persistence ensures customers continue their sequence across uploads
*/

-- Drop the old unique constraint
ALTER TABLE buy_it_now_counters
  DROP CONSTRAINT IF EXISTS buy_it_now_counters_customer_username_org_id_key;

-- Add item_description column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'buy_it_now_counters' AND column_name = 'item_description'
  ) THEN
    ALTER TABLE buy_it_now_counters ADD COLUMN item_description text DEFAULT '';
  END IF;
END $$;

-- Create new unique constraint including item_description
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'buy_it_now_counters_customer_item_org_unique'
  ) THEN
    ALTER TABLE buy_it_now_counters
      ADD CONSTRAINT buy_it_now_counters_customer_item_org_unique
      UNIQUE(customer_username, item_description, org_id);
  END IF;
END $$;

-- Create index on item_description for performance
CREATE INDEX IF NOT EXISTS idx_buy_it_now_counters_item_description
  ON buy_it_now_counters(item_description);

-- Drop the old function
DROP FUNCTION IF EXISTS get_next_bin_counter(text, text, uuid);

-- Create updated function with item_description parameter
CREATE OR REPLACE FUNCTION get_next_bin_counter(
  p_customer_username text,
  p_customer_shipping_name text,
  p_item_description text,
  p_org_id uuid
) RETURNS integer AS $$
DECLARE
  v_counter integer;
BEGIN
  -- Normalize item description (trim and lowercase for consistency)
  p_item_description := LOWER(TRIM(COALESCE(p_item_description, '')));

  -- Try to insert a new counter record, or update existing one
  INSERT INTO buy_it_now_counters (
    customer_username,
    customer_shipping_name,
    item_description,
    counter,
    org_id
  )
  VALUES (
    p_customer_username,
    p_customer_shipping_name,
    p_item_description,
    1,
    p_org_id
  )
  ON CONFLICT (customer_username, item_description, org_id)
  DO UPDATE SET
    counter = buy_it_now_counters.counter + 1,
    customer_shipping_name = COALESCE(p_customer_shipping_name, buy_it_now_counters.customer_shipping_name),
    last_updated = now()
  RETURNING counter INTO v_counter;

  RETURN v_counter;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the updated function
GRANT EXECUTE ON FUNCTION get_next_bin_counter(text, text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_next_bin_counter(text, text, text, uuid) TO anon;
GRANT EXECUTE ON FUNCTION get_next_bin_counter(text, text, text, uuid) TO service_role;

-- Add helpful comment
COMMENT ON FUNCTION get_next_bin_counter(text, text, text, uuid) IS
  'Atomically gets and increments counter for a specific customer and item description combination. ' ||
  'Counters persist across uploads, so customers continue their sequence. ' ||
  'Parameters: customer_username, customer_shipping_name, item_description, org_id';
