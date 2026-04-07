# Signup Flow Testing Guide

## Quick Test Steps

### 1. Normal Signup Test
1. Open browser in incognito/private mode
2. Open Developer Tools (F12) → Console tab
3. Navigate to `/signup`
4. Fill in form with NEW email address
5. Accept terms
6. Click "Continue to Payment"
7. Observe what happens

### Expected Behavior ✅

**Console logs should show:**
```
[SignupForm] Set signup_checkout_pending flag to prevent premature redirects
Calling stripe-checkout with org_id: [uuid]
Checkout data received: {checkout_url: "https://checkout.stripe.com/..."}
[SignupForm] Redirecting to Stripe checkout: https://checkout.stripe.com/...
```

**Browser should:**
- Redirect to Stripe checkout page
- NOT show CompletePayment page
- NOT get stuck on signup page

### 2. Check Session Storage

In browser console, run:
```javascript
sessionStorage.getItem('signup_checkout_pending')
```

**Expected:**
- During signup (after clicking button): `"true"`
- After redirect to Stripe: `null` (page unloaded)
- After error: `null` (flag cleared)

### 3. Common Issues & Solutions

#### Issue: Stuck on signup page with loading spinner
**Check console for:**
- Stripe checkout errors
- Organization creation timeout
- Network errors

**Verify in console:**
```javascript
// Check if flag is stuck
sessionStorage.getItem('signup_checkout_pending')
// Should be "true" only briefly, then clear after 5 seconds max

// Check if you have a session
const { data } = await supabase.auth.getSession()
console.log('Session:', data.session?.user?.email)

// Check if organization was created
const { data: org } = await supabase
  .from('organization_members')
  .select('org_id')
  .eq('user_id', data.session?.user?.id)
console.log('Organization:', org)
```

#### Issue: Redirected to CompletePayment instead of Stripe
**This means:**
- Flag was not set properly OR
- Flag was cleared too early OR
- App.tsx redirect happened before SignupForm finished

**Check console for:**
- `[App] Payment setup required, redirecting to complete payment`
- This should NOT appear during signup with flag set

**Verify:**
```javascript
// Should be "true" during signup process
sessionStorage.getItem('signup_checkout_pending')
```

#### Issue: Error message appears
**Common errors:**

1. **"STRIPE_SECRET_KEY is not set"**
   - Stripe API key not configured in Supabase
   - Fix: Add STRIPE_SECRET_KEY in Supabase Dashboard → Edge Functions → Secrets

2. **"Organization not found"**
   - Database trigger didn't create organization
   - Check: Supabase logs for trigger errors

3. **"Only organization owners can manage subscriptions"**
   - Organization created but membership role is wrong
   - Check database: `select * from organization_members where user_id = '[user-id]'`

4. **"Unable to connect to payment system"**
   - stripe-checkout edge function failed
   - Check: Supabase Functions logs

### 4. Manual Cleanup (If Needed)

If you get stuck during testing:

```javascript
// Clear the flag manually
sessionStorage.removeItem('signup_checkout_pending')

// Sign out
await supabase.auth.signOut()

// Refresh page
location.reload()
```

### 5. What to Report

If signup doesn't work, please provide:

1. **Full console output** (copy/paste all logs)
2. **Screenshot of any error messages**
3. **Result of this command:**
   ```javascript
   {
     flag: sessionStorage.getItem('signup_checkout_pending'),
     path: window.location.pathname,
     session: await supabase.auth.getSession().then(r => r.data.session?.user?.email),
     org: await supabase.from('organization_members').select('org_id').limit(1).then(r => r.data)
   }
   ```

### 6. Success Indicators

You'll know signup worked if:
- ✅ Redirected to `checkout.stripe.com` domain
- ✅ See Stripe payment form
- ✅ Can enter card details
- ✅ No CompletePayment page shown
- ✅ Console shows "Redirecting to Stripe checkout"

### 7. After Stripe Payment

Complete the Stripe payment (use test card if in test mode), then:

**Expected:**
- Redirected back to app with `?checkout=success`
- See "Setting Up Your Account" polling screen
- See "Subscription Activated!" success message
- Redirected to dashboard
- Flag should be cleared by SubscriptionPolling

**Verify in console:**
```
[SubscriptionPolling] Starting to poll for subscription activation
[SubscriptionPolling] Subscription found with status: trialing
[SubscriptionPolling] Cleared signup_checkout_pending flag
```

## Test Mode Stripe Cards

If using Stripe test mode:
- **Success:** 4242 4242 4242 4242
- **Decline:** 4000 0000 0000 0002
- **3D Secure:** 4000 0025 0000 3155

Any future date for expiry, any 3-digit CVC, any ZIP code.
