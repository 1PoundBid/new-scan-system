# Signup Error Troubleshooting Guide

## Error: "Edge Function returned a non-2xx status code"

This is the most common error when setting up Stripe integration.

### Root Cause
The `stripe-checkout` edge function is failing because it cannot access the Stripe API keys.

### Why This Happens
Edge functions deployed to Supabase **cannot** read from your local `.env` file. They need their own environment variables set as "secrets" in Supabase.

---

## Quick Fix Checklist

### ✅ Step 1: Verify Edge Function is Deployed
1. Go to Supabase Dashboard: https://supabase.com/dashboard
2. Select project: `hpuierheanowsoqecryb`
3. Navigate to: **Edge Functions**
4. Check if `stripe-checkout` is listed and shows "Active"

**If not deployed:**
```bash
supabase functions deploy stripe-checkout
```

### ✅ Step 2: Set Supabase Secrets
1. In Supabase Dashboard, go to: **Settings** → **Edge Functions** → **Manage secrets**
2. Add these three secrets (click **New secret** for each):

```
Name: STRIPE_SECRET_KEY
Value: STRIPE_SECRET_KEY_REDACTED

Name: STRIPE_WEBHOOK_SECRET
Value: STRIPE_WEBHOOK_SECRET_REDACTED

Name: APP_URL
Value: https://your-actual-domain.com
```

3. Click **Save** after adding each secret

### ✅ Step 3: Verify Secrets Are Saved
1. Refresh the **Manage secrets** page
2. You should see 3 secrets listed:
   - STRIPE_SECRET_KEY
   - STRIPE_WEBHOOK_SECRET
   - APP_URL

### ✅ Step 4: Test Signup Again
1. Clear browser cache (Ctrl+Shift+Delete or Cmd+Shift+Delete)
2. Go to `/signup`
3. Enter test email and password
4. Click "Continue to Payment"
5. Should now redirect to Stripe checkout page

---

## Detailed Error Messages

The system now shows more helpful error messages:

### "Payment system not configured"
**Means:** STRIPE_SECRET_KEY is missing in Supabase secrets
**Fix:** Set the secret in Supabase Dashboard → Settings → Edge Functions

### "Payment system error: The checkout function returned an error"
**Means:** Edge function can't access environment variables
**Fix:** Set all three secrets (see Step 2 above)

### "Failed to get checkout URL"
**Means:** Edge function ran but didn't return a valid response
**Fix:** Check edge function logs in Supabase Dashboard

---

## Checking Edge Function Logs

If errors persist, check the logs:

1. Go to Supabase Dashboard
2. Navigate to: **Edge Functions** → **stripe-checkout**
3. Click **Logs** tab
4. Look for recent errors

Common log errors:
- `"STRIPE_SECRET_KEY is not defined"` → Secret not set
- `"Invalid API Key provided"` → Wrong key value or extra spaces
- `"Organization not found"` → Database issue, check organization was created

---

## Testing Locally vs Production

### Local Testing (npm run dev)
- Uses `.env` file in project root
- Edge functions run locally with `supabase functions serve`
- Secrets come from `.env` file

### Production (Deployed)
- Does NOT use `.env` file
- Edge functions run on Supabase servers
- Secrets come from Supabase Dashboard settings

**Important:** You must set secrets in BOTH places:
1. `.env` file for local development
2. Supabase secrets for production deployment

---

## Alternative: Skip Stripe Setup for Testing

If you want to test the app without setting up Stripe:

### Option 1: Use a Special Lifetime Account
These accounts bypass payment:
- `neilsen4tools@hotmail.co.uk`
- `rb@hiltonhall.co.uk`

Sign up or login with one of these emails to access the dashboard immediately.

### Option 2: Temporarily Disable Subscription Check
**Not recommended for production**, but for testing:

Edit `/src/App.tsx` and comment out the subscription gate:
```typescript
// Temporarily disable for testing
const hasValidSubscription = true; // subscription && ['active', 'trialing'].includes(subscription.status);
```

Remember to re-enable before deploying!

---

## Verification Checklist

Before asking for help, verify:

- [ ] Edge function `stripe-checkout` is deployed
- [ ] All 3 secrets are set in Supabase Dashboard
- [ ] Secrets have correct values (no extra spaces or quotes)
- [ ] Organization is created when signing up (check database)
- [ ] Browser console shows no CORS errors
- [ ] Using correct Supabase project URL
- [ ] Cleared browser cache after setting secrets

---

## Still Not Working?

### Check Console Logs
Open browser console (F12) and look for:
```
Calling stripe-checkout with org_id: [some-uuid]
Checkout error: [error details]
```

Copy the full error message for debugging.

### Check Database
Verify organization was created:
1. Go to Supabase Dashboard → **Table Editor**
2. Open `organizations` table
3. Check if row exists with your user_id

### Check Network Tab
1. Open browser DevTools (F12) → **Network** tab
2. Try signing up again
3. Look for request to `stripe-checkout`
4. Click on it and check **Response** tab
5. Copy the response body

---

## Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| "Organization not found" | Wait 1-2 seconds after signup, trigger may be delayed |
| "Invalid API Key" | Check STRIPE_SECRET_KEY has no extra spaces |
| "CORS error" | Check edge function has CORS headers configured |
| "Network error" | Check internet connection and Supabase status |
| "Session expired" | Clear cookies and login again |

---

## Contact Information

If you've tried all troubleshooting steps and still have issues:

1. Open browser console (F12)
2. Take screenshot of errors
3. Copy edge function logs from Supabase Dashboard
4. Note what step fails (organization creation, checkout call, etc.)
5. Contact support with all information above

---

## Summary

**The Error:** "Edge Function returned a non-2xx status code"

**The Fix:** Set Stripe secrets in Supabase Dashboard → Settings → Edge Functions → Manage secrets

**The 3 Secrets:**
1. STRIPE_SECRET_KEY
2. STRIPE_WEBHOOK_SECRET
3. APP_URL

After setting these, signup will work and redirect to Stripe checkout correctly.
