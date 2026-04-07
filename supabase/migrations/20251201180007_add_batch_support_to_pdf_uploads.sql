/*
  # Add Batch Upload Support to PDF Uploads

  1. Overview
    Adds support for multi-part PDF uploads where large files can be split
    into multiple smaller PDFs and uploaded sequentially as a batch.

  2. Changes
    - Add `batch_id` column to group related uploads
    - Add `batch_sequence` column to track upload order within batch
    - Add `is_batch_complete` boolean to mark when all parts are uploaded
    - Add `batch_name` for user-friendly batch identification
    - Add indexes for efficient batch querying

  3. Security
    - Existing RLS policies continue to work
    - Users can only see batches within their organization
*/

-- Add batch-related columns to pdf_uploads
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'pdf_uploads' AND column_name = 'batch_id'
  ) THEN
    ALTER TABLE pdf_uploads ADD COLUMN batch_id uuid;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'pdf_uploads' AND column_name = 'batch_sequence'
  ) THEN
    ALTER TABLE pdf_uploads ADD COLUMN batch_sequence integer DEFAULT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'pdf_uploads' AND column_name = 'is_batch_complete'
  ) THEN
    ALTER TABLE pdf_uploads ADD COLUMN is_batch_complete boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'pdf_uploads' AND column_name = 'batch_name'
  ) THEN
    ALTER TABLE pdf_uploads ADD COLUMN batch_name text;
  END IF;
END $$;

-- Create indexes for efficient batch queries
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_batch_id ON pdf_uploads(batch_id) WHERE batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_batch_org ON pdf_uploads(org_id, batch_id) WHERE batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_batch_sequence ON pdf_uploads(batch_id, batch_sequence) WHERE batch_id IS NOT NULL;

-- Add comments
COMMENT ON COLUMN pdf_uploads.batch_id IS 'Groups multiple PDF uploads together as a single batch. NULL for single uploads.';
COMMENT ON COLUMN pdf_uploads.batch_sequence IS 'Order of this upload within the batch (1, 2, 3, etc.). Used for multi-part uploads.';
COMMENT ON COLUMN pdf_uploads.is_batch_complete IS 'True when user has finished uploading all parts of the batch.';
COMMENT ON COLUMN pdf_uploads.batch_name IS 'User-friendly name for the batch (e.g., "Monday Upload Part 1").';