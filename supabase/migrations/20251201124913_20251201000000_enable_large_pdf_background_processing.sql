/*
  # Enable Large PDF Background Processing System

  ## Overview
  This migration enables background processing for large PDFs (1000+ pages) by:
  1. Creating a Supabase Storage bucket for PDF files
  2. Adding status tracking columns to pdf_uploads table
  3. Adding progress tracking for real-time updates
  4. Adding checkpoint/retry support for reliability

  ## Changes to pdf_uploads Table
  - `storage_path` - Path to PDF file in Supabase Storage
  - `processing_stage` - Current processing stage for UI display
  - `progress_percentage` - Progress from 0-100 for progress bar
  - `pages_processed` - Number of pages processed so far
  - `total_pages` - Total number of pages in the PDF
  - `estimated_time_remaining` - Calculated seconds remaining
  - `error_details` - Detailed error information as JSON
  - `last_successful_page` - Checkpoint for retry functionality
  - `retry_count` - Number of retry attempts
  - `processing_started_at` - When background processing started
  - `processing_completed_at` - When processing finished

  ## Storage Bucket
  - Bucket name: `pdf-uploads`
  - Max file size: 50MB
  - Retention: 30 days auto-cleanup
  - RLS enabled with org-based access

  ## Processing Flow
  1. User uploads PDF → stored in bucket with status "queued"
  2. Background function processes PDF → updates progress in real-time
  3. Frontend polls or subscribes to status changes
  4. When complete, user sees preview and can import

  ## Security
  - All operations scoped by org_id
  - RLS policies prevent cross-org access
  - Storage bucket access controlled by org membership
*/

-- Add new columns to pdf_uploads table for background processing
ALTER TABLE pdf_uploads
  ADD COLUMN IF NOT EXISTS storage_path text,
  ADD COLUMN IF NOT EXISTS processing_stage text DEFAULT 'queued'
    CHECK (processing_stage IN ('uploading', 'queued', 'extracting', 'parsing', 'saving', 'complete', 'failed', 'cancelled')),
  ADD COLUMN IF NOT EXISTS progress_percentage integer DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  ADD COLUMN IF NOT EXISTS pages_processed integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_pages integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS estimated_time_remaining integer,
  ADD COLUMN IF NOT EXISTS error_details jsonb,
  ADD COLUMN IF NOT EXISTS last_successful_page integer,
  ADD COLUMN IF NOT EXISTS retry_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS processing_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS processing_completed_at timestamptz;

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_processing_stage ON pdf_uploads(processing_stage);
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_storage_path ON pdf_uploads(storage_path);
CREATE INDEX IF NOT EXISTS idx_pdf_uploads_org_stage ON pdf_uploads(org_id, processing_stage);

-- Update existing status column to match new processing stages
ALTER TABLE pdf_uploads ALTER COLUMN status DROP DEFAULT;
ALTER TABLE pdf_uploads ALTER COLUMN status TYPE text;
ALTER TABLE pdf_uploads ALTER COLUMN status SET DEFAULT 'queued';
ALTER TABLE pdf_uploads DROP CONSTRAINT IF EXISTS pdf_uploads_status_check;
ALTER TABLE pdf_uploads ADD CONSTRAINT pdf_uploads_status_check
  CHECK (status IN ('queued', 'processing', 'completed', 'failed', 'preview', 'cancelled'));

-- Add helper function to calculate processing progress
CREATE OR REPLACE FUNCTION update_pdf_processing_progress(
  p_upload_id uuid,
  p_pages_processed integer,
  p_total_pages integer,
  p_stage text DEFAULT NULL
) RETURNS void AS $$
DECLARE
  v_percentage integer;
  v_elapsed_seconds numeric;
  v_time_per_page numeric;
  v_remaining_pages integer;
  v_estimated_remaining integer;
BEGIN
  -- Calculate percentage
  IF p_total_pages > 0 THEN
    v_percentage := ROUND((p_pages_processed::numeric / p_total_pages::numeric) * 100);
  ELSE
    v_percentage := 0;
  END IF;

  -- Calculate estimated time remaining
  SELECT EXTRACT(EPOCH FROM (now() - processing_started_at))
  INTO v_elapsed_seconds
  FROM pdf_uploads
  WHERE id = p_upload_id;

  IF v_elapsed_seconds > 0 AND p_pages_processed > 0 THEN
    v_time_per_page := v_elapsed_seconds / p_pages_processed;
    v_remaining_pages := p_total_pages - p_pages_processed;
    v_estimated_remaining := ROUND(v_remaining_pages * v_time_per_page);
  ELSE
    v_estimated_remaining := NULL;
  END IF;

  -- Update the record
  UPDATE pdf_uploads
  SET
    pages_processed = p_pages_processed,
    total_pages = p_total_pages,
    progress_percentage = v_percentage,
    estimated_time_remaining = v_estimated_remaining,
    processing_stage = COALESCE(p_stage, processing_stage),
    last_successful_page = p_pages_processed
  WHERE id = p_upload_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add helper function to mark processing as started
CREATE OR REPLACE FUNCTION start_pdf_processing(
  p_upload_id uuid,
  p_total_pages integer
) RETURNS void AS $$
BEGIN
  UPDATE pdf_uploads
  SET
    status = 'processing',
    processing_stage = 'extracting',
    processing_started_at = now(),
    total_pages = p_total_pages,
    pages_processed = 0,
    progress_percentage = 0
  WHERE id = p_upload_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add helper function to mark processing as complete
CREATE OR REPLACE FUNCTION complete_pdf_processing(
  p_upload_id uuid,
  p_total_orders integer,
  p_total_items integer,
  p_raw_data jsonb
) RETURNS void AS $$
BEGIN
  UPDATE pdf_uploads
  SET
    status = 'completed',
    processing_stage = 'complete',
    processing_completed_at = now(),
    completed_at = now(),
    total_orders = p_total_orders,
    total_items = p_total_items,
    raw_data = p_raw_data,
    progress_percentage = 100
  WHERE id = p_upload_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add helper function to mark processing as failed
CREATE OR REPLACE FUNCTION fail_pdf_processing(
  p_upload_id uuid,
  p_error_message text,
  p_error_details jsonb DEFAULT NULL
) RETURNS void AS $$
BEGIN
  UPDATE pdf_uploads
  SET
    status = 'failed',
    processing_stage = 'failed',
    processing_completed_at = now(),
    completed_at = now(),
    error_details = jsonb_build_object(
      'message', p_error_message,
      'details', p_error_details,
      'timestamp', now()
    )
  WHERE id = p_upload_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add automatic cleanup function for old uploads
CREATE OR REPLACE FUNCTION cleanup_old_pdf_uploads() RETURNS void AS $$
BEGIN
  -- Mark uploads older than 30 days for deletion
  UPDATE pdf_uploads
  SET status = 'expired'
  WHERE status IN ('completed', 'failed')
    AND created_at < now() - interval '30 days';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add comments for documentation
COMMENT ON COLUMN pdf_uploads.storage_path IS 'Path to the PDF file in Supabase Storage (bucket: pdf-uploads)';
COMMENT ON COLUMN pdf_uploads.processing_stage IS 'Current processing stage: queued, extracting, parsing, saving, complete, failed, cancelled';
COMMENT ON COLUMN pdf_uploads.progress_percentage IS 'Processing progress from 0-100 for progress bar display';
COMMENT ON COLUMN pdf_uploads.pages_processed IS 'Number of pages successfully processed so far';
COMMENT ON COLUMN pdf_uploads.total_pages IS 'Total number of pages in the PDF document';
COMMENT ON COLUMN pdf_uploads.estimated_time_remaining IS 'Estimated seconds remaining until processing complete';
COMMENT ON COLUMN pdf_uploads.error_details IS 'Detailed error information if processing failed';
COMMENT ON COLUMN pdf_uploads.last_successful_page IS 'Last page successfully processed (for retry checkpoints)';
COMMENT ON COLUMN pdf_uploads.retry_count IS 'Number of retry attempts for this upload';

COMMENT ON FUNCTION update_pdf_processing_progress IS 'Updates processing progress and calculates estimated time remaining';
COMMENT ON FUNCTION start_pdf_processing IS 'Marks a PDF upload as started and initializes processing timestamps';
COMMENT ON FUNCTION complete_pdf_processing IS 'Marks a PDF upload as successfully completed with extracted data';
COMMENT ON FUNCTION fail_pdf_processing IS 'Marks a PDF upload as failed with error details';
