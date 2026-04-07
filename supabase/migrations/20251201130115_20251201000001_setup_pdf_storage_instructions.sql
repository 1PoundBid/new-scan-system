/*
  # PDF Storage Bucket Setup Instructions

  ## Overview
  This migration provides instructions for creating the PDF storage bucket via Supabase Dashboard.
  Storage bucket RLS policies cannot be created via SQL migrations - they must be configured through
  the Supabase Dashboard interface.

  ## Manual Setup Required

  ### Step 1: Create Storage Bucket
  1. Go to Supabase Dashboard → Storage
  2. Click "New bucket"
  3. Configuration:
     - Name: `pdf-uploads`
     - Public bucket: OFF (unchecked)
     - File size limit: 50 MB
     - Allowed MIME types: application/pdf

  ### Step 2: Configure RLS Policies
  After creating the bucket, add these policies in the Storage Policies section:

  #### Policy 1: Users can upload to org folder
  - Policy name: "Users can upload PDFs to their org folder"
  - Allowed operation: INSERT
  - Target roles: authenticated
  - Policy definition:
    ```
    (bucket_id = 'pdf-uploads') AND
    ((storage.foldername(name))[1] IN (
      SELECT org_id::text FROM organization_members WHERE user_id = auth.uid()
    ))
    ```

  #### Policy 2: Users can read from org folder
  - Policy name: "Users can read PDFs from their org folder"
  - Allowed operation: SELECT
  - Target roles: authenticated
  - Policy definition:
    ```
    (bucket_id = 'pdf-uploads') AND
    ((storage.foldername(name))[1] IN (
      SELECT org_id::text FROM organization_members WHERE user_id = auth.uid()
    ))
    ```

  #### Policy 3: Service role full access
  - Policy name: "Service role can access all PDFs"
  - Allowed operation: ALL
  - Target roles: service_role
  - Policy definition:
    ```
    bucket_id = 'pdf-uploads'
    ```

  ## Folder Structure
  PDFs will be stored with this path pattern:
  - `{org_id}/{timestamp}_{upload_id}_{filename}.pdf`

  ## Verification
  After setup, verify by testing a PDF upload through the application.
  Check the storage bucket to confirm files are being stored correctly.

  ## Notes
  - The upload-large-pdf edge function handles file uploads
  - The process-pdf-background edge function reads from storage for processing
  - Files can be auto-deleted after processing (future enhancement)
*/

-- This migration is informational only
-- No SQL changes are made here
SELECT 'PDF storage bucket must be created via Supabase Dashboard. See migration notes for instructions.' as setup_instructions;

-- Grant necessary permissions for edge functions to use storage
-- These are typically already granted by default
GRANT USAGE ON SCHEMA storage TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA storage TO service_role;
