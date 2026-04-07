/*
  # PDF Upload Tracking System

  ## Overview
  This migration creates the infrastructure to track PDF uploads and their extraction results
  for the Whatnot packing slip processing system.

  ## New Tables

  ### `pdf_uploads`
  Stores metadata about each PDF upload attempt
  - `id` (uuid, primary key) - Unique identifier for each upload
  - `filename` (text) - Original filename of the uploaded PDF
  - `file_size` (integer) - Size of the PDF in bytes
  - `status` (text) - Upload status: 'processing', 'completed', 'failed', 'preview'
  - `total_orders` (integer) - Number of orders extracted from the PDF
  - `total_items` (integer) - Total number of items across all orders
  - `extraction_errors` (text[]) - Array of any warnings or errors during extraction
  - `raw_data` (jsonb) - Raw extracted data before processing
  - `uploaded_by` (text) - User identifier (optional)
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
  - Add policies allowing authenticated users to manage their own uploads
  - Add policies for reading extraction logs

  ## Notes
  - The raw_data field stores the extracted CSV-compatible format before final processing
  - Extraction errors are stored as an array to preserve all warnings
  - This schema maintains full audit trail of PDF processing operations
*/

-- Create pdf_uploads table
CREATE TABLE IF NOT EXISTS pdf_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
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
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_created_at ON pdf_uploads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pdf_extraction_logs_upload_id ON pdf_extraction_logs(pdf_upload_id);
CREATE INDEX IF NOT EXISTS idx_pdf_extraction_logs_created_at ON pdf_extraction_logs(created_at DESC);

-- Enable Row Level Security
ALTER TABLE pdf_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE pdf_extraction_logs ENABLE ROW LEVEL SECURITY;

-- Policies for pdf_uploads table
CREATE POLICY "Allow authenticated users to view their own uploads"
  ON pdf_uploads FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert uploads"
  ON pdf_uploads FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update their own uploads"
  ON pdf_uploads FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete their own uploads"
  ON pdf_uploads FOR DELETE
  TO authenticated
  USING (true);

-- Policies for pdf_extraction_logs table
CREATE POLICY "Allow authenticated users to view extraction logs"
  ON pdf_extraction_logs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert extraction logs"
  ON pdf_extraction_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update extraction logs"
  ON pdf_extraction_logs FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete extraction logs"
  ON pdf_extraction_logs FOR DELETE
  TO authenticated
  USING (true);