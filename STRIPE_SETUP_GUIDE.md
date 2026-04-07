# Stripe Setup Guide - Fix "non-2xx status code" Error

## Problem

You're seeing this error when signing up:
```
Failed to create checkout session: Edge Function returned a non-2xx status code
```

This happens because the Stripe edge function doesn't have access to the required environment variables.

---

## Solution: Set Supabase Edge Function Secrets

The `.env` file in your project root is **only used for local development**. The deployed edge functions on Supabase need their own environment variables set as "secrets".

### Step 1: Get Your Stripe Keys

You already have these in your `.env` file:
```
STRIPE_SECRET_KEY=STRIPE_SECRET_KEY_REDACTED
STRIPE_WEBHOOK_SECRET=STRIPE_WEBHOOK_SECRET_REDACTED
```

### Step 2: Set Secrets in Supabase Dashboard

**Option A: Using Supabase Dashboard (Easiest)**

1. Go to: https://supabase.com/dashboard
2. Select your project: `hpuierheanowsoqecryb`
3. Navigate to: **Settings** → **Edge Functions** → **Manage secrets**
4. Add these three secrets:

   | Name | Value |
   |------|-------|
   | `STRIPE_SECRET_KEY` | `STRIPE_SECRET_KEY_REDACTED` |
   | `STRIPE_WEBHOOK_SECRET` | `STRIPE_WEBHOOK_SECRET_REDACTED` |
   | `APP_URL` | `https://yourdomain.com` (your actual domain) |

5. Click **Save** for each secret

**Option B: Using Supabase CLI (If Installed)**

If you have the Supabase CLI installed:

```bash
# Link to your project first (if not already linked)
supabase link --project-ref hpuierheanowsoqecryb

# Set the secrets
supabase secrets set STRIPE_SECRET_KEY=STRIPE_SECRET_KEY_REDACTED

supabase secrets set STRIPE_WEBHOOK_SECRET=STRIPE_WEBHOOK_SECRET_REDACTED

supabase secrets set APP_URL=https://yourdomain.com
```

### Step 3: Verify Secrets Are Set

**Via Dashboard:**
1. Go to **Settings** → **Edge Functions** → **Manage secrets**
2. You should see all three secrets listed

**Via CLI:**
```bash
supabase secrets list
```

Should show:
```
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
APP_URL
```

### Step 4: Test the Signup Flow

1. Go to your signup page: `/signup`
2. Enter a test email and password
3. Click "Continue to Payment"
4. You should now be redirected to Stripe checkout page (not see the error)

---

## Important Notes

### Environment Variable Hierarchy

1. **`.env` file** - Only used for local development when running `npm run dev`
2. **Supabase Edge Function Secrets** - Used by deployed edge functions
3. **They are separate and both need to be configured**

### Which Variables Go Where

**In `.env` (Local Development):**
- `VITE_SUPABASE_URL` - For frontend
- `VITE_SUPABASE_ANON_KEY` - For frontend
- `VITE_STRIPE_PUBLISHABLE_KEY` - For frontend
- `STRIPE_SECRET_KEY` - For local edge function testing
- `STRIPE_WEBHOOK_SECRET` - For local webhook testing

**In Supabase Secrets (Production):**
- `STRIPE_SECRET_KEY` - For edge functions
- `STRIPE_WEBHOOK_SECRET` - For webhook verification
- `APP_URL` - For redirect URLs

### Security Best Practices

- **Never commit secrets to git** - The `.env` file should be in `.gitignore`
- **Use test keys in development** - Keys starting with `sk_test_` and `pk_test_`
- **Use live keys in production** - Replace with `sk_live_` and `pk_live_` when ready
- **Rotate keys regularly** - If keys are compromised, generate new ones in Stripe dashboard

---

## Alternative: Use Supabase Storage for Stripe Integration

If you don't want to use Edge Functions, you can also handle Stripe checkout directly from the frontend, but this is **NOT recommended** for security reasons because:

1. You'd be exposing your plans and pricing in the frontend code
2. Users could manipulate the prices before checkout
3. Less control over trial periods and billing cycles

**The Edge Function approach is the correct and secure way.**

---

## Troubleshooting

### Still Getting "non-2xx status code" Error?

**Check Edge Function Logs:**
1. Go to Supabase Dashboard
2. Navigate to: **Edge Functions** → **stripe-checkout**
3. Click on **Logs** tab
4. Look for error messages

Common issues:
- Secret not set correctly (typo in secret name)
- Secret contains extra spaces or quotes
- Edge function not deployed yet

### How to Check if Edge Function is Deployed

1. Go to: **Edge Functions** in Supabase Dashboard
2. Look for `stripe-checkout` in the list
3. It should show status: "Active" or "Deployed"

If not listed, you need to deploy it:
```bash
supabase functions deploy stripe-checkout
```

### Testing Locally

To test edge functions locally with your `.env` file:

```bash
# Start Supabase locally
supabase start

# Deploy function locally
supabase functions serve stripe-checkout --env-file .env

# Test with curl
curl -X POST http://localhost:54321/functions/v1/stripe-checkout \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"org_id":"test-org-id","plan_slug":"pro","trial_days":30}'
```

---

## Next Steps After Fixing

Once secrets are set and signup works:

1. **Configure Stripe Webhook**
   - URL: `https://hpuierheanowsoqecryb.supabase.co/functions/v1/stripe-webhook`
   - Events to send:
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.paid`
     - `invoice.payment_failed`

2. **Test End-to-End Flow**
   - Sign up with new test email
   - Complete Stripe checkout with test card: `4242 4242 4242 4242`
   - Verify you can access the dashboard

3. **Switch to Live Mode (When Ready)**
   - Get live Stripe keys from dashboard
   - Update secrets with live keys
   - Update webhook with live endpoint
   - Update `.env` with live publishable key

---

## Summary

**The issue is:** Edge functions can't access your `.env` file

**The fix is:** Set the secrets in Supabase Dashboard → Settings → Edge Functions → Manage secrets

**The three secrets needed:**
1. `STRIPE_SECRET_KEY`
2. `STRIPE_WEBHOOK_SECRET`
3. `APP_URL`

After setting these, the signup flow will work correctly and redirect to Stripe checkout.
