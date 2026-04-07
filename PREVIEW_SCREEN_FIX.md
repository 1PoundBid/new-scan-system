# Preview Screen Fix - Troubleshooting Guide

## Changes Made

### 1. Fixed Total Orders Calculation
**Issue:** `totalOrders` was being set to an object `{}` instead of a count.

**Fixed in:** `src/components/UploadOrders.tsx`

**Before:**
```typescript
totalOrders: result.items.reduce((acc: any, item: any) => {
  if (!acc[item.username]) acc[item.username] = true;
  return acc;
}, {}),  // Returns an object, not a number!
```

**After:**
```typescript
const uniqueCustomers = new Set(result.items.map((item: any) => item.username));
totalOrders: uniqueCustomers.size,  // Returns the count
```

### 2. Added Comprehensive Console Logging

Added detailed logging throughout the data flow to help diagnose issues:

**In `BackgroundPDFUpload.tsx`:**
- Logs when raw_data is fetched
- Logs if no data is found
- Logs exceptions during fetch

**In `UploadOrders.tsx` (handleBackgroundComplete):**
- Logs the full result structure
- Logs whether items exist and are an array
- Logs the length of items
- Logs when preview data is set
- Logs the full result structure on error

### 3. Added UI Rendering Debug Log

Added console.log at the preview screen render to confirm it's displaying:
```typescript
{console.log('[Upload UI] Rendering preview screen with data:', previewData?.length, 'items')}
```

## How to Debug the Blank Screen

### Step 1: Open Browser Console

1. Open your browser's Developer Tools (F12)
2. Go to the Console tab
3. Clear the console
4. Upload your PDF

### Step 2: Check Console Output

Look for these log messages in order:

**Expected Flow:**

```
[Background Upload] Uploading PDF to storage...
[Background Upload] Subscription status: SUBSCRIBED
[Background Upload] Progress update: {status: 'queued', ...}
[Background Upload] Progress update: {status: 'processing', processing_stage: 'extracting', ...}
[Background Upload] Progress update: {pages_processed: 50, progress_percentage: 5, ...}
...
[Background Upload] Progress update: {status: 'completed', processing_stage: 'complete', ...}
[Background Upload] Processing complete!
[Background Upload] Raw data fetched: {items: [...], errors: [], warnings: []}
[Upload] Background processing complete: <upload-id>
[Upload] Result received: {items: [...], ...}
[Upload] Result has items: [...]
[Upload] Items is array: true
[Upload] Items length: 234
[Upload] Setting preview data with 234 items
[Upload] Unique customers: 45
[Upload] Preview data set successfully
[Upload UI] Rendering preview screen with data: 234 items
```

### Step 3: Identify Where It Fails

**If you see:**
- ❌ "No raw_data in response" → Check database migration was applied
- ❌ "No items in result" → Check the background function saved data correctly
- ❌ "Items is array: false" → Data structure is wrong
- ❌ "Items length: 0" → PDF extraction found no data
- ❌ No "[Upload UI] Rendering preview" → Preview screen not showing

## Common Issues & Fixes

### Issue 1: Storage Bucket Not Created

**Symptom:** Upload fails with "Bucket not found"

**Fix:**
1. Go to Supabase Dashboard → Storage
2. Create bucket named `pdf-uploads`
3. Set Public: OFF, Size: 50MB, MIME: application/pdf
4. Add RLS policies (see LARGE_PDF_UPLOAD_IMPLEMENTED.md)

### Issue 2: Background Function Not Processing

**Symptom:** Status stays at "queued" forever

**Possible Causes:**
- Background function not deployed
- Background function failed to start
- Trigger from upload function failed

**Fix:**
Check Edge Function logs in Supabase Dashboard:
1. Go to Edge Functions → process-pdf-background
2. Check Recent Invocations
3. Look for errors in logs

### Issue 3: Raw Data Not Saved

**Symptom:** Console shows "No raw_data in response"

**Possible Causes:**
- Database function `complete_pdf_processing` not created
- Migration not applied
- Permission issue with RLS

**Fix:**
Verify migration was applied:
```sql
-- Check if columns exist
SELECT column_name FROM information_schema.columns
WHERE table_name = 'pdf_uploads'
AND column_name IN ('storage_path', 'processing_stage', 'raw_data');

-- Check if functions exist
SELECT routine_name FROM information_schema.routines
WHERE routine_name LIKE '%pdf%processing%';
```

If columns or functions are missing, reapply migration:
```bash
# Check last applied migration
supabase migration list

# If migration is missing, apply it
psql <connection-string> < supabase/migrations/20251201000000_enable_large_pdf_background_processing.sql
```

### Issue 4: Preview Shows 0 Orders/Items

**Symptom:** Preview screen appears but shows "Total Orders: 0, Total Items: 0"

**Possible Causes:**
- `extractionResult` is null or undefined
- Data structure doesn't match expected format
- `totalOrders` calculation failed

**Fix:**
Check console for the result structure:
```
[Upload] Result received: {...}
```

Verify it has this structure:
```json
{
  "items": [
    {
      "username": "customer1",
      "item_number": "ABC123",
      "box_size": "Small",
      "tracking_number": "1234567890"
    }
  ],
  "errors": [],
  "warnings": []
}
```

### Issue 5: Preview Renders But Is Empty/White

**Symptom:** Console shows preview rendering but screen is blank

**Possible Causes:**
- CSS not loading
- React rendering error
- Missing import

**Fix:**
1. Check browser console for React errors
2. Check Network tab for failed CSS/JS loads
3. Hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
4. Clear browser cache

### Issue 6: Preview Shows But Data Table Is Empty

**Symptom:** Preview header shows correct counts but item list is empty

**Possible Cause:**
- `previewData` array is empty or null
- Item rendering logic has an issue

**Fix:**
Check console:
```
[Upload UI] Rendering preview screen with data: X items
```

If X is 0 or undefined, the issue is with `setPreviewData()`:
```typescript
// In handleBackgroundComplete, verify this is called:
setPreviewData(result.items);
```

## Manual Testing Steps

### Test 1: Verify Upload Function Works

```bash
# From terminal
curl -X POST \
  ${SUPABASE_URL}/functions/v1/upload-large-pdf \
  -H "Authorization: Bearer ${YOUR_TOKEN}" \
  -F "pdf=@your-test.pdf"
```

Expected response:
```json
{
  "success": true,
  "uploadId": "uuid",
  "message": "PDF uploaded successfully...",
  "storagePath": "org-id/timestamp_uuid_filename.pdf"
}
```

### Test 2: Verify Background Processing

```sql
-- Check if upload record was created
SELECT id, status, processing_stage, pages_processed, total_pages
FROM pdf_uploads
ORDER BY created_at DESC
LIMIT 1;

-- Check if raw_data was saved
SELECT id, raw_data IS NOT NULL as has_data,
       jsonb_array_length(raw_data->'items') as item_count
FROM pdf_uploads
WHERE status = 'completed'
ORDER BY created_at DESC
LIMIT 1;
```

### Test 3: Manually Trigger Preview

If you have a completed upload but preview didn't show:

```javascript
// In browser console
// Replace with your actual upload ID
const uploadId = 'your-upload-id-from-database';

supabase
  .from('pdf_uploads')
  .select('raw_data')
  .eq('id', uploadId)
  .maybeSingle()
  .then(({data, error}) => {
    console.log('Data:', data);
    console.log('Error:', error);
  });
```

## Quick Fix Checklist

- [ ] Database migration applied (check for new columns)
- [ ] Storage bucket `pdf-uploads` created
- [ ] RLS policies added to storage bucket
- [ ] Edge function `upload-large-pdf` deployed
- [ ] Edge function `process-pdf-background` deployed
- [ ] Browser console shows no errors
- [ ] Hard refresh browser (Ctrl+Shift+R)
- [ ] Test with small PDF first (10-50 pages)
- [ ] Check Edge Function logs in Supabase Dashboard
- [ ] Verify realtime subscriptions are enabled

## Still Having Issues?

### Get Detailed Logs

1. **Browser Console:**
   - Filter by "[Upload" or "[Background"
   - Look for red error messages
   - Copy full log output

2. **Supabase Edge Function Logs:**
   - Go to Supabase Dashboard
   - Edge Functions → Select function
   - Recent Invocations → View logs
   - Copy any error messages

3. **Database Query:**
```sql
-- Get most recent upload with all details
SELECT
  id,
  filename,
  status,
  processing_stage,
  progress_percentage,
  pages_processed,
  total_pages,
  error_details,
  raw_data IS NOT NULL as has_raw_data,
  jsonb_array_length(raw_data->'items') as items_count,
  created_at,
  processing_started_at,
  processing_completed_at
FROM pdf_uploads
ORDER BY created_at DESC
LIMIT 1;
```

## Summary

The blank preview screen issue has been addressed with:

1. ✅ Fixed totalOrders calculation (was returning object instead of number)
2. ✅ Added comprehensive error logging throughout the flow
3. ✅ Added data validation checks
4. ✅ Added UI render confirmation logs

**Next Steps:**
1. Open browser console
2. Upload a PDF with background processing enabled
3. Watch the console logs to see where it stops
4. Use the troubleshooting steps above based on what you see
5. If still stuck, share the console logs for further diagnosis
