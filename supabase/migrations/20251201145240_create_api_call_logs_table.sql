/*
  # Create API Call Logs Table

  1. New Tables
    - `api_call_logs`
      - `id` (uuid, primary key)
      - `org_id` (uuid, foreign key to organizations)
      - `call_date` (date)
      - `endpoint` (text)
      - `call_count` (integer)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS
    - Add policy for authenticated users to read their own org's logs
    - Add policy for authenticated users to insert/update their own org's logs

  3. Indexes
    - Index on org_id and call_date for fast lookups
*/

CREATE TABLE IF NOT EXISTS api_call_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  call_date date NOT NULL DEFAULT CURRENT_DATE,
  endpoint text NOT NULL,
  call_count integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(org_id, call_date, endpoint)
);

ALTER TABLE api_call_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their org's API call logs"
  ON api_call_logs
  FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their org's API call logs"
  ON api_call_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their org's API call logs"
  ON api_call_logs
  FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS idx_api_call_logs_org_date 
  ON api_call_logs(org_id, call_date);

CREATE INDEX IF NOT EXISTS idx_api_call_logs_endpoint 
  ON api_call_logs(endpoint);