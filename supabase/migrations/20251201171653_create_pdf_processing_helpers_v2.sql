/*
  # PDF Background Processing Helper Functions

  1. Functions
    - start_pdf_processing: Marks upload as processing
    - update_pdf_processing_progress: Updates progress percentage
    - complete_pdf_processing: Marks upload as complete with results
    - fail_pdf_processing: Marks upload as failed with error details
*/

-- Helper function to start processing
CREATE OR REPLACE FUNCTION start_pdf_processing(
  p_upload_id uuid,
  p_total_pages integer
)
RETURNS void AS $$
BEGIN
  UPDATE pdf_uploads
  SET
    status = 'processing',
    processing_stage = 'extracting',
    processing_started_at = NOW(),
    progress_percentage = 0,
    updated_at = NOW()
  WHERE id = p_upload_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to update progress
CREATE OR REPLACE FUNCTION update_pdf_processing_progress(
  p_upload_id uuid,
  p_pages_processed integer,
  p_total_pages integer,
  p_stage text
)
RETURNS void AS $$
BEGIN
  UPDATE pdf_uploads
  SET
    processing_stage = p_stage,
    progress_percentage = LEAST(100, GREATEST(0, (p_pages_processed::float / NULLIF(p_total_pages, 0)::float * 100)::integer)),
    updated_at = NOW()
  WHERE id = p_upload_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to complete processing
CREATE OR REPLACE FUNCTION complete_pdf_processing(
  p_upload_id uuid,
  p_total_orders integer,
  p_total_items integer,
  p_raw_data jsonb
)
RETURNS void AS $$
BEGIN
  UPDATE pdf_uploads
  SET
    status = 'completed',
    processing_stage = 'complete',
    processing_completed_at = NOW(),
    completed_at = NOW(),
    total_orders = p_total_orders,
    total_items = p_total_items,
    raw_data = p_raw_data,
    progress_percentage = 100,
    updated_at = NOW()
  WHERE id = p_upload_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to fail processing
CREATE OR REPLACE FUNCTION fail_pdf_processing(
  p_upload_id uuid,
  p_error_message text,
  p_error_details jsonb DEFAULT NULL
)
RETURNS void AS $$
BEGIN
  UPDATE pdf_uploads
  SET
    status = 'failed',
    processing_stage = 'failed',
    error_details = jsonb_build_object(
      'message', p_error_message,
      'details', p_error_details,
      'timestamp', NOW()
    ),
    updated_at = NOW()
  WHERE id = p_upload_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;