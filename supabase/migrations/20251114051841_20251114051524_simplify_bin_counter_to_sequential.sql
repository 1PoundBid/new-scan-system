DROP TABLE IF EXISTS buy_it_now_counters CASCADE;

DROP FUNCTION IF EXISTS get_next_bin_counter(text, text, text, uuid);

CREATE TABLE IF NOT EXISTS bin_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  counter integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(org_id)
);

ALTER TABLE bin_counters ENABLE ROW LEVEL SECURITY;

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

CREATE INDEX IF NOT EXISTS idx_bin_counters_org_id ON bin_counters(org_id);

CREATE OR REPLACE FUNCTION get_next_bin_number(
  p_org_id uuid
) RETURNS integer AS $$
DECLARE
  v_counter integer;
BEGIN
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

GRANT EXECUTE ON FUNCTION get_next_bin_number(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION get_next_bin_number(uuid) TO anon;
GRANT EXECUTE ON FUNCTION get_next_bin_number(uuid) TO service_role;

CREATE OR REPLACE FUNCTION reset_bin_counter(
  p_org_id uuid
) RETURNS void AS $$
BEGIN
  INSERT INTO bin_counters (org_id, counter)
  VALUES (p_org_id, 0)
  ON CONFLICT (org_id)
  DO UPDATE SET
    counter = 0,
    updated_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION reset_bin_counter(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION reset_bin_counter(uuid) TO service_role;

COMMENT ON TABLE bin_counters IS 'Simple sequential counter for BIN codes. Resets to 0 with each new PDF upload. Each organization maintains its own independent counter.';
COMMENT ON FUNCTION get_next_bin_number(uuid) IS 'Atomically gets and increments the BIN counter for an organization. Returns next sequential number (1, 2, 3, etc.). Application formats as BIN-001, BIN-002, etc.';
COMMENT ON FUNCTION reset_bin_counter(uuid) IS 'Resets the BIN counter to 0 for a new PDF upload. Called before processing each new PDF to start sequence at BIN-001.';
