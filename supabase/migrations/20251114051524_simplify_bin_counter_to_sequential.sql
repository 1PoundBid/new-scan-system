/*
  # Simplify Buy-It-Now Counter to Simple Sequential System

  1. System Overview
    - Replace complex per-customer-per-item counter with simple sequential counter
    - Each PDF upload starts fresh at BIN-001
    - Counter increments globally regardless of customer or item type
    - Counter is per-organization (each org has independent sequence)
    - Counter resets to 0 when new PDF is uploaded (handled by application)

  2. Schema Changes
    - Drop old buy_it_now_counters table entirely
    - Create new simplified bin_counters table with just org_id and counter
    - Remove all customer-specific and item-specific tracking
    - Single row per organization tracks current counter value

  3. Function Changes
    - Drop old get_next_bin_counter function
    - Create new get_next_bin_number function with simple signature
    - Only requires org_id parameter
    - Returns next sequential number (1, 2, 3, etc.)
    - Application formats as BIN-001, BIN-002, etc.

  4. Migration Strategy
    - Drop existing complex counter system
    - Create clean, simple replacement
    - No data migration needed (counters reset with each upload anyway)

  5. Security
    - Enable RLS on new table
    - Restrict access to authenticated users
    - Function runs with SECURITY DEFINER for atomic operations
*/

-- Drop the old complex counter table
DROP TABLE IF EXISTS buy_it_now_counters CASCADE;

-- Drop the old complex function
DROP FUNCTION IF EXISTS get_next_bin_counter(text, text, text, uuid);

-- Create new simplified counter table
CREATE TABLE IF NOT EXISTS bin_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  counter integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(org_id)
);

-- Enable RLS
ALTER TABLE bin_counters ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Users can only access their organization's counter
CREATE POLICY "Users can view own organization counter"
  ON bin_counters FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM organization_members
      WHERE organization_members.org_id = bin_counters.org_id
      AND organization_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own organization counter"
  ON bin_counters FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM organization_members
      WHERE organization_members.org_id = bin_counters.org_id
      AND organization_members.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM organization_members
      WHERE organization_members.org_id = bin_counters.org_id
      AND organization_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own organization counter"
  ON bin_counters FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM organization_members
      WHERE organization_members.org_id = bin_counters.org_id
      AND organization_members.user_id = auth.uid()
    )
  );

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_bin_counters_org_id ON bin_counters(org_id);

-- Create simple function to get next sequential BIN number
CREATE OR REPLACE FUNCTION get_next_bin_number(
  p_org_id uuid
) RETURNS integer AS $$
DECLARE
  v_counter integer;
BEGIN
  -- Try to insert a new counter record, or update existing one
  INSERT INTO bin_counters (org_id, counter)
  VALUES (p_org_id, 1)
  ON CONFLICT (org_id)
  DO UPDATE SET
    counter = bin_counters.counter + 1,
    updated_at = now()
  RETURNING counter INTO v_counter;

  RETURN v_counter;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION get_next_bin_number(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_next_bin_number(uuid) TO anon;
GRANT EXECUTE ON FUNCTION get_next_bin_number(uuid) TO service_role;

-- Create function to reset counter for new PDF upload
CREATE OR REPLACE FUNCTION reset_bin_counter(
  p_org_id uuid
) RETURNS void AS $$
BEGIN
  -- Reset counter to 0 for new upload
  INSERT INTO bin_counters (org_id, counter)
  VALUES (p_org_id, 0)
  ON CONFLICT (org_id)
  DO UPDATE SET
    counter = 0,
    updated_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the reset function
GRANT EXECUTE ON FUNCTION reset_bin_counter(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION reset_bin_counter(uuid) TO service_role;

-- Add helpful comments
COMMENT ON TABLE bin_counters IS 'Simple sequential counter for BIN codes. Resets to 0 with each new PDF upload. Each organization maintains its own independent counter.';

COMMENT ON FUNCTION get_next_bin_number(uuid) IS 'Atomically gets and increments the BIN counter for an organization. Returns next sequential number (1, 2, 3, etc.). Application formats as BIN-001, BIN-002, etc.';

COMMENT ON FUNCTION reset_bin_counter(uuid) IS 'Resets the BIN counter to 0 for a new PDF upload. Called before processing each new PDF to start sequence at BIN-001.';
