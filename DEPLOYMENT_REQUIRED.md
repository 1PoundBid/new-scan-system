# URGENT: Manual Deployment Required

## Issue
PDF uploads are failing with: **401 Invalid JWT Error**

## Root Cause
The `extract-whatnot-pdf` Edge Function has JWT verification enabled, but `process-pdf-background` calls it using a service role key (not a JWT token).

## Solution
Redeploy `extract-whatnot-pdf` with JWT verification **DISABLED**.

## Files Ready
All function files are ready at:
```
supabase/functions/extract-whatnot-pdf/
├── index.ts (251 lines)
├── categoryMapper.ts (124 lines)
└── pdfExtractor.ts (667 lines)
```

## Deployment Command
If you have Supabase CLI access, run:
```bash
supabase functions deploy extract-whatnot-pdf --no-verify-jwt
```

## Alternative: Supabase Dashboard
1. Go to: https://supabase.com/dashboard/project/yehwlmracvnxuovfbvgx/functions
2. Find `extract-whatnot-pdf` function
3. Edit function settings
4. Disable "Verify JWT" option
5. Redeploy

## Verification
After deployment, check:
```bash
supabase functions list | grep extract-whatnot-pdf
```
Should show: `verifyJWT: false`

## Impact
- Upload to storage: ✅ Working
- Background processing trigger: ✅ Working
- PDF extraction: ❌ Blocked by JWT verification
- Database updates: ❌ Never reached

Once deployed, the entire PDF processing pipeline will work end-to-end.

## Technical Details
- Function: `extract-whatnot-pdf`
- Current setting: `verifyJWT: true` ❌
- Required setting: `verifyJWT: false` ✅
- Reason: Allow internal function-to-function calls with service role key

---
**Status**: Awaiting manual deployment by system administrator
