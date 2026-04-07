/*
  # Create Jobs Table

  1. New Tables
    - `jobs`
      - `id` (uuid, primary key) - Unique job identifier
      - `type` (text) - Job type (e.g., 'send_ai_reply', 'manual_send_request')
      - `status` (enum) - Job status: 'queued', 'running', 'done', 'failed'
      - `payload` (jsonb) - Job-specific data
      - `runs` (integer) - Number of execution attempts
      - `scheduled_for` (timestamptz) - When to execute the job
      - `last_error` (text) - Error message from last failed run
      - `created_at` (timestamptz) - Job creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp

  2. Indexes
    - Index on (type, status) for efficient job queries
    - Index on scheduled_for for time-based scheduling

  3. Security
    - Enable RLS on `jobs` table
    - Add policy for authenticated users to manage jobs
*/

-- Create status enum type
DO $$ BEGIN
  CREATE TYPE job_status AS ENUM ('queued', 'running', 'done', 'failed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Create jobs table
CREATE TABLE IF NOT EXISTS jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  status job_status NOT NULL DEFAULT 'queued',
  payload jsonb DEFAULT '{}',
  runs integer NOT NULL DEFAULT 0,
  scheduled_for timestamptz DEFAULT now(),
  last_error text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_jobs_type_status ON jobs(type, status);
CREATE INDEX IF NOT EXISTS idx_jobs_scheduled_for ON jobs(scheduled_for);

-- Enable RLS
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;

-- Drop policy if exists, then create
DROP POLICY IF EXISTS "Service can manage all jobs" ON jobs;
CREATE POLICY "Service can manage all jobs"
  ON jobs
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);