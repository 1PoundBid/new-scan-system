# Enhanced Error Logging Added for Stripe Connection Debugging

## Issue Reported
User signed up and got "not connected to stripe" error, was redirected back to signup page.

Console showed:
- Realtime channels closing (normal)
- Subscription status: `pending_payment`
- No clear error message about what actually failed

## Changes Made

### 1. Added Comprehensive Logging at Every Step

**Before each Stripe checkout attempt:**
```typescript
console.log('[SignupForm] Calling stripe-checkout (attempt X/2) with org_id:', ...)
```

**After each attempt:**
```typescript
console.log('[SignupForm] Stripe checkout attempt X response:', {
  hasData: !!checkoutData,
  hasError: !!checkoutError,
  data: checkoutData,
  error: checkoutError,
  errorMessage: checkoutError?.message,
  errorContext: checkoutError?.context,
  errorStatus: checkoutError?.status
});
```

**When checkout fails:**
```typescript
console.error('[SignupForm] ===== STRIPE CHECKOUT FAILED =====');
console.error('[SignupForm] Error Message:', errorMsg);
console.error('[SignupForm] Full Error Object:', checkoutError);
console.error('[SignupForm] Checkout Data:', checkoutData);
console.error('[SignupForm] User will see this on screen now');
console.error('[SignupForm] ===== END ERROR REPORT =====');
```

### 2. Added Check for Missing Checkout Data

Previously, code only checked for `checkoutError`. Now it also checks if `checkoutData` is null:

```typescript
if (checkoutError || !checkoutData) {
  // Handle both error cases and missing data
}
```

**Why this matters:** Edge function might return status 200 with no error, but also no data.

### 3. Improved Error Messages for User

Added specific message when checkout data is missing:
```
"Payment system did not return checkout URL. Your account was created successfully. 
Please try signing in to complete payment setup. Technical details: [error details]"
```

All error messages now:
- Tell user their account WAS created successfully
- Give clear next steps (sign in to complete payment)
- Include technical details for support/debugging

### 4. Error Categorization

The code now handles these specific scenarios:

1. **Unauthorized (401)** - Session auth issue
   - Shows message about session expired
   - Tells user to sign in manually
   - Suggests clearing browser cache

2. **STRIPE_SECRET_KEY missing** - Configuration issue (admin)
   - Shows message about payment system not configured
   - Tells user to contact support

3. **Non-2xx status / connection error** - Network/server issue
   - Shows message about connection problem
   - Tells user to wait and try again

4. **Organization not found** - Timing issue
   - Shows message about setup in progress
   - Tells user to wait and sign in

5. **No checkout data returned** - Edge function returned nothing
   - Shows message about missing checkout URL
   - Includes technical details

6. **Other errors** - Catch-all
   - Shows actual error message
   - Tells user to contact support with the message

## What You'll See Now

When you test signup again, the browser console will show detailed logs like:

```
[SignupForm] Waiting for session to propagate to client...
[SignupForm] Verifying session...
[SignupForm] Session verified successfully: {user_id: "...", expires_at: "..."}
[SignupForm] Calling stripe-checkout (attempt 1/2) with org_id: abc123
[SignupForm] Stripe checkout attempt 1 response: {
  hasData: false,
  hasError: true,
  data: null,
  error: {message: "Unauthorized", ...},
  errorMessage: "Unauthorized",
  errorContext: undefined,
  errorStatus: 401
}
[SignupForm] Attempt 1 failed with Unauthorized, refreshing session and retrying...
[SignupForm] Calling stripe-checkout (attempt 2/2) with org_id: abc123
[SignupForm] Stripe checkout attempt 2 response: {
  hasData: true,
  hasError: false,
  data: {checkout_url: "https://checkout.stripe.com/...", session_id: "..."},
  ...
}
[SignupForm] Stripe checkout successful on attempt 2
```

OR if it fails:

```
[SignupForm] ===== STRIPE CHECKOUT FAILED =====
[SignupForm] Error Message: Unauthorized
[SignupForm] Full Error Object: {message: "Unauthorized", context: {...}}
[SignupForm] Checkout Data: null
[SignupForm] User will see this on screen now
[SignupForm] ===== END ERROR REPORT =====
```

## Next Steps for Debugging

### When User Tests Again:

1. **Open browser console (F12) BEFORE clicking signup**
2. **Keep console open during entire signup process**
3. **Look for the detailed log messages above**
4. **Copy ALL console output** starting from when they click "Continue to Payment"
5. **Share the complete console output**

### What We're Looking For:

- Does session verification pass?
- What does attempt 1 response show?
- Does it retry?
- What is the exact error message/status?
- Is checkoutData null or does it contain data?
- What is the complete error object?

### Possible Outcomes:

**Scenario A: "Unauthorized" on attempt 1, succeeds on attempt 2**
- This is EXPECTED behavior (the retry is working)
- User should successfully redirect to Stripe
- No further fix needed

**Scenario B: "Unauthorized" on both attempts**
- Session is not establishing properly even after refresh
- May need to increase delay or try different auth approach
- Console will show why session refresh failed

**Scenario C: Different error (not Unauthorized)**
- Could be Stripe configuration issue
- Could be database/RLS issue
- Could be network issue
- Console logs will show the exact error

**Scenario D: No error but no checkout data**
- Edge function returned successfully but with empty/null data
- Need to check edge function logs in Supabase
- Likely an issue in the edge function itself

## Files Modified

- ✅ `src/components/auth/SignupForm.tsx` - Added enhanced logging
- ✅ Build verified - No errors

## Testing Instructions

1. Clear browser cache and cookies
2. Open browser console (F12)
3. Go to `/signup`
4. Enter NEW email (not previously used)
5. Enter password
6. Click "Continue to Payment"
7. **DO NOT CLOSE CONSOLE**
8. Wait for process to complete or error
9. Copy ENTIRE console output
10. Share with developer

## What Success Looks Like

You should see:
1. Loading messages progress through all stages
2. "Session verified successfully" log
3. "Stripe checkout attempt 1 response" with hasData: true
4. "Stripe checkout successful on attempt 1" (or 2)
5. "Redirecting to Stripe checkout: https://..."
6. Browser redirects to Stripe checkout page

## What Failure Looks Like

You'll see:
1. "===== STRIPE CHECKOUT FAILED =====" in red
2. Specific error message logged
3. Error displayed on screen to user
4. User remains on signup page or is told to sign in

The error message on screen AND in console will tell us exactly what went wrong.

---

**Status:** Enhanced logging deployed
**Purpose:** Diagnose exact point of failure during Stripe checkout
**Next:** User tests signup and shares complete console output
