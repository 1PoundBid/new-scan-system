# JWT Authentication Fix - extract-whatnot-pdf

## Problem
The `process-pdf-background` function was calling `extract-whatnot-pdf` with the service role key, but `extract-whatnot-pdf` had JWT verification enabled, causing "Invalid JWT" errors.

## Solution
The `extract-whatnot-pdf` Edge Function must be redeployed with `verify_jwt: false`.

## Status
✅ **process-pdf-background** already has `verify_jwt: false`
❌ **extract-whatnot-pdf** currently has `verify_jwt: true` (needs fix)

## Function Files
All function files are ready at:
- `supabase/functions/extract-whatnot-pdf/index.ts` (8,183 bytes)
- `supabase/functions/extract-whatnot-pdf/categoryMapper.ts` (2,973 bytes)
- `supabase/functions/extract-whatnot-pdf/pdfExtractor.ts` (23,577 bytes)

## Deployment
The function needs to be redeployed using the Supabase Management API or CLI with `--no-verify-jwt` flag.

**Important:** This allows internal function-to-function calls using the service role key without requiring a valid user JWT token.

## Next Steps
1. Redeploy `extract-whatnot-pdf` with JWT verification disabled
2. Test PDF upload to confirm the fix works
3. Verify `process-pdf-background` can successfully call `extract-whatnot-pdf`

## Testing
After deployment, upload a PDF and monitor the logs:
- `upload-large-pdf` should successfully upload to storage
- `process-pdf-background` should trigger automatically
- `extract-whatnot-pdf` should process the PDF without JWT errors
- Results should be saved to the database

The 401 "Invalid JWT" error should be resolved.
