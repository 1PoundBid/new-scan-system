/*
  # Create PDF Uploads Table with Multi-Tenant Support

  ## Overview
  This migration creates the pdf_uploads table from scratch with proper multi-tenant
  support. The table tracks PDF upload attempts and their extraction results.

  ## New Tables

  ### `pdf_uploads`
  Stores metadata about each PDF upload attempt
  - `id` (uuid, primary key) - Unique identifier for each upload
  - `user_id` (uuid) - References auth.users, the user who uploaded the PDF
  - `org_id` (uuid) - References organizations, for multi-tenant isolation
  - `filename` (text) - Original filename of the uploaded PDF
  - `file_size` (integer) - Size of the PDF in bytes
  - `status` (text) - Upload status: 'processing', 'completed', 'failed', 'preview'
  - `total_orders` (integer) - Number of orders extracted from the PDF
  - `total_items` (integer) - Total number of items across all orders
  - `extraction_errors` (text[]) - Array of any warnings or errors during extraction
  - `raw_data` (jsonb) - Raw extracted data before processing
  - `uploaded_by` (text) - User identifier (legacy field)
  - `created_at` (timestamptz) - When the PDF was uploaded
  - `completed_at` (timestamptz) - When extraction completed

  ### `pdf_extraction_logs`
  Detailed logs for each extraction attempt
  - `id` (uuid, primary key) - Unique log entry identifier
  - `pdf_upload_id` (uuid, foreign key) - References pdf_uploads table
  - `log_level` (text) - 'info', 'warning', 'error'
  - `message` (text) - Log message content
  - `details` (jsonb) - Additional structured data about the log entry
  - `created_at` (timestamptz) - When the log was created

  ## Security
  - Enable RLS on both tables
  - Add policies for organization-based access control
  - Users can only access uploads from their own organization

  ## Notes
  - This fixes the "Could not find table in schema cache" error
  - Multi-tenant isolation enforced through org_id
  - Both user_id and org_id are tracked for proper audit trail
*/

-- Create pdf_uploads table
CREATE TABLE IF NOT EXISTS pdf_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  filename text NOT NULL,
  file_size integer NOT NULL,
  status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed', 'preview')),
  total_orders integer DEFAULT 0,
  total_items integer DEFAULT 0,
  extraction_errors text[] DEFAULT ARRAY[]::text[],
  raw_data jsonb,
  uploaded_by text,
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

-- Create pdf_extraction_logs table
CREATE TABLE IF NOT EXISTS pdf_extraction_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pdf_upload_id uuid NOT NULL REFERENCES pdf_uploads(id) ON DELETE CASCADE,
  log_level text NOT NULL CHECK (log_level IN ('info', 'warning', 'error')),
  message text NOT NULL,
  details jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_status ON pdf_uploads(status);
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_user_id ON pdf_uploads(user_id);
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_org_id ON pdf_uploads(org_id);
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_org_created ON pdf_uploads(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_created_at ON pdf_uploads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pdf_extraction_logs_upload_id ON pdf_extraction_logs(pdf_upload_id);
CREATE INDEX IF NOT EXISTS idx_pdf_extraction_logs_created_at ON pdf_extraction_logs(created_at DESC);

-- Enable Row Level Security
ALTER TABLE pdf_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE pdf_extraction_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for pdf_uploads table
CREATE POLICY "Org members can view their uploads"
  ON pdf_uploads FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Org members can insert uploads"
  ON pdf_uploads FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Org members can update their uploads"
  ON pdf_uploads FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Org members can delete their uploads"
  ON pdf_uploads FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

-- RLS Policies for pdf_extraction_logs table
CREATE POLICY "Org members can view extraction logs"
  ON pdf_extraction_logs FOR SELECT
  TO authenticated
  USING (
    pdf_upload_id IN (
      SELECT id FROM pdf_uploads 
      WHERE org_id IN (
        SELECT org_id FROM organization_members WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Org members can insert extraction logs"
  ON pdf_extraction_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    pdf_upload_id IN (
      SELECT id FROM pdf_uploads 
      WHERE org_id IN (
        SELECT org_id FROM organization_members WHERE user_id = auth.uid()
      )
    )
  );

-- Add comments to explain the columns
COMMENT ON COLUMN pdf_uploads.user_id IS 'The user who uploaded this PDF file. Used for audit tracking.';
COMMENT ON COLUMN pdf_uploads.org_id IS 'The organization this upload belongs to. Enforces multi-tenant isolation.';
COMMENT ON TABLE pdf_uploads IS 'Tracks PDF upload attempts and extraction results for Whatnot packing slips.';
COMMENT ON TABLE pdf_extraction_logs IS 'Detailed logs of PDF extraction process for debugging and audit purposes.';
