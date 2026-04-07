# Blank Preview Screen - Troubleshooting Steps

## What I See From Your Screenshot

Your preview screen IS loading (you see the blue header and buttons), but the data table shows "Your preview will appear here" - which means `previewData` exists but is **empty** (length = 0).

## Immediate Steps to Fix

### Step 1: Open Browser Console (F12)

**Clear the console** and upload your PDF again.

### Step 2: Look for These Key Log Messages

You should see ONE of these two flows:

#### Option A: Background Processing (if checkbox is checked)
```
[Background Upload] Uploading PDF to storage...
[Background Upload] Progress update
...
[Background Upload] Raw data fetched
[Upload] Background processing complete
[Upload] Result has items: [...]
[Upload] Items is array: true
[Upload] Items length: X
[Upload] Setting preview data with X items
[Upload UI] Rendering preview screen with data: X items
```

#### Option B: Standard Processing (if checkbox is NOT checked)
```
[PDF Upload] Uploading to: ...
[PDF Upload] Extraction successful
[PDF Upload] Extracted items from PDF: X
[PDF Upload] Processing buy-it-now items...
[PDF Upload] Processed items count: X
[PDF Upload] Setting preview data for X items
[Upload UI] Rendering preview screen with data: X items
```

### Step 3: Check What You See

**If you see:**
- ✅ "[PDF Upload] Extracted items from PDF: 234" → Data was extracted successfully
- ✅ "[PDF Upload] Setting preview data for 234 items" → Data was set
- ❌ "[Upload UI] Rendering preview screen with data: 0 items" → **THIS IS THE PROBLEM!**

This means the data was extracted but then became empty before rendering!

## Most Likely Causes

### Cause 1: ProcessedItems Returned Empty Array

At line 293-294 in `UploadOrders.tsx`:
```typescript
const processedItems = await processBuyItNowItems(result.result.items, organization.id);
```

This function might be returning an empty array even though items were extracted.

**Check the console for:**
```
[PDF Upload] Extracted items from PDF: 234
[PDF Upload] Processed items count: 0  <-- PROBLEM HERE!
```

If processed count is 0 but extracted count is > 0, the `processBuyItNowItems` function is stripping all your data!

### Cause 2: Result Structure Is Different

The standard upload expects:
```json
{
  "result": {
    "items": [...],
    "totalOrders": 10,
    "totalItems": 50
  }
}
```

But background processing returns:
```json
{
  "items": [...],
  "errors": [],
  "warnings": []
}
```

If you're mixing these, the data won't be found.

### Cause 3: Preview Data Gets Set Then Cleared

Something might be calling `setPreviewData([])` or `setPreviewData(null)` after it's been set.

## Quick Test

### Test 1: Skip Background Processing

1. **UNCHECK** the background processing checkbox
2. Upload a small PDF (10-20 pages)
3. Watch the console logs
4. See if preview appears

### Test 2: Check Raw Extraction

Open console and run:
```javascript
// After upload completes
console.log('Preview Data:', window.previewData);
```

If it's empty or undefined, the problem is with data extraction or processing.

### Test 3: Manually Set Preview Data

In browser console after failed upload:
```javascript
// Manually trigger a preview with test data
const testData = [
  {
    username: 'TestUser',
    item_number: 'TEST123',
    box_size: 'Small',
    tracking_number: '1234567890',
    item_type: 'auction'
  }
];

// This should make the preview appear
// (You won't be able to actually import, but you'll see if rendering works)
```

## The Fix I Just Applied

I added a fallback message that will show if `previewData` is empty:

**Before:** Blank white space (confusing!)

**After:**
```
No preview data available
Check browser console for errors
```

This will make it clear that the preview screen loaded but has no data.

## Next Steps

1. **Clear browser console**
2. **Upload your PDF** (small one for testing, 10-20 pages)
3. **Copy ALL console logs** and paste them
4. **Take a screenshot** of the preview screen
5. **Tell me:**
   - Did you check the background processing checkbox?
   - What does the console say about items extracted vs items processed?
   - Do you see any red errors in console?

With that information, I can pinpoint exactly where the data is being lost!

## Quick Console Commands to Debug

After upload attempt:

```javascript
// Check what's in preview data state
// (Run this in React DevTools if you have it)

// Or check the extraction result
console.log('Last extraction:', localStorage.getItem('lastExtraction'));

// Check if the issue is with Buy-It-Now processing
// Look for this log: "[PDF Upload] Processing buy-it-now items..."
```

## Common Gotchas

1. **Large PDFs (1000+ pages)** → Use background processing checkbox
2. **PDF Format** → Must be Whatnot packing slip PDF
3. **Browser Cache** → Try hard refresh (Ctrl+Shift+R)
4. **Extensions** → Disable ad blockers temporarily
5. **Console Errors** → Look for red text in console

Let me know what you see in the console and I'll help you fix it!
