# Stripe Setup - Immediate Next Steps

## You're Still Getting the Error

The error "Edge Function returned a non-2xx status code" means the Stripe environment variables are **NOT** set in Supabase yet.

---

## STEP 1: Test Your Current Configuration

I've created a diagnostic page for you. Visit this URL:

```
http://localhost:5173/test-stripe
```

Or after deploying:
```
https://yourdomain.com/test-stripe
```

This page will show you **exactly** which environment variables are set and which are missing.

---

## STEP 2: Set the Secrets in Supabase

Based on what the test page shows, you need to:

### Option A: Via Supabase Dashboard (Recommended)

1. **Go to:** https://supabase.com/dashboard/project/hpuierheanowsoqecryb/settings/functions

2. **Click:** "Manage secrets" button

3. **Add these 3 secrets** (click "New secret" for each):

   **Secret 1:**
   ```
   Name: STRIPE_SECRET_KEY
   Value: STRIPE_SECRET_KEY_REDACTED
   ```

   **Secret 2:**
   ```
   Name: STRIPE_WEBHOOK_SECRET
   Value: STRIPE_WEBHOOK_SECRET_REDACTED
   ```

   **Secret 3:**
   ```
   Name: APP_URL
   Value: https://yourdomain.com
   ```
   *(Replace with your actual deployed domain)*

4. **Click "Save"** after adding each secret

### Option B: Via Supabase CLI

If you have the CLI installed and linked to your project:

```bash
supabase secrets set STRIPE_SECRET_KEY=STRIPE_SECRET_KEY_REDACTED

supabase secrets set STRIPE_WEBHOOK_SECRET=STRIPE_WEBHOOK_SECRET_REDACTED

supabase secrets set APP_URL=https://yourdomain.com
```

---

## STEP 3: Verify the Secrets Are Set

After setting the secrets:

1. Go back to: `/test-stripe`
2. Click "Run Configuration Test"
3. You should see ✅ **SET** next to:
   - Stripe Secret Key
   - Stripe Webhook Secret
   - App URL

---

## STEP 4: Test Signup Flow

Once all secrets show as SET:

1. Go to `/signup`
2. Enter a test email and password
3. Click "Continue to Payment"
4. You should now be redirected to Stripe checkout (not see the error)

---

## Why This Happens

The `.env` file in your project root contains these keys:
```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

However, **the `.env` file is only used for local development**.

When your edge functions are deployed to Supabase, they run on Supabase servers, which **cannot** read your local `.env` file.

You must set the same values as "secrets" in Supabase Dashboard so the deployed functions can access them.

---

## Quick Links

- **Supabase Secrets Page:** https://supabase.com/dashboard/project/hpuierheanowsoqecryb/settings/functions
- **Test Configuration Page:** `/test-stripe`
- **Stripe Dashboard:** https://dashboard.stripe.com
- **Setup Guide:** See `STRIPE_SETUP_GUIDE.md`
- **Troubleshooting:** See `SIGNUP_ERROR_TROUBLESHOOTING.md`

---

## What the Test Page Shows

The `/test-stripe` page will display:

✅ **Stripe Secret Key SET** - Ready to go
❌ **Stripe Secret Key NOT SET** - Needs to be added in Supabase Dashboard

Plus:
- Length of the key (should be ~107 characters for test keys)
- First 7 characters (should be `sk_test`)
- All non-sensitive environment variables available to edge functions

---

## Summary

**Problem:** Edge functions can't find STRIPE_SECRET_KEY

**Solution:** Set it in Supabase Dashboard → Settings → Edge Functions → Manage secrets

**Test:** Visit `/test-stripe` to verify

**Expected Result:** Signup flow should redirect to Stripe checkout without errors

---

**After you set the secrets, the signup flow will work immediately. No need to rebuild or redeploy anything.**

---

## What Has Been Updated

### 1. Pricing Tiers - PDF/CSV Upload Limits

The pricing model has been updated from order-based limits to upload-based limits:

- **Free Tier**: 5 PDF/CSV file uploads per month
- **Starter Plan**: 15 PDF/CSV uploads per month (£10/month)
- **Professional Plan**: 35 PDF/CSV uploads per month (£30/month)
- **Enterprise Plan**: Unlimited PDF/CSV uploads (£100/month)

### 2. Database Changes

A new migration has been created: `20251108120000_add_pdf_upload_limits.sql`

This migration:
- Adds `pdf_uploads_per_month` limits to all subscription plans
- Updates the `pdf_uploads` table with `org_id` tracking for multi-tenancy
- Creates the `check_pdf_upload_limit()` database function
- Updates RLS policies for organization-based access control
- Updates the `organization_limits` view to include PDF upload limits
- Initializes PDF upload tracking for existing organizations

**To apply this migration**, you need to run it in your Supabase dashboard or via the Supabase CLI.

### 3. Frontend Updates

- **Landing Page**: Updated pricing tiers show PDF/CSV upload limits
- **PricingPlans Component**: Automatically displays updated features from database
- **UploadOrders Component**: Now checks PDF upload limits before processing files
- **Usage Tracking**: PDF uploads are tracked separately from orders extracted from those files
- **Usage Limits Hook**: Added `usePDFUploadLimitCheck()` hook for limit checking

### 4. Upload Limit Enforcement

The system now:
- Checks PDF/CSV upload limits before allowing file processing
- Displays upgrade prompts when limits are reached
- Tracks upload usage separately from order counts (one upload may contain many orders)
- Refreshes limits after successful uploads
- Provides warning levels (ok, warning, critical, exceeded)

## How to Connect Your Stripe Account

Follow these steps to complete the Stripe integration:

### Step 1: Create Stripe Products and Prices

1. Log in to your Stripe Dashboard at https://dashboard.stripe.com
2. Go to **Products** → **Add Product**
3. Create products for each tier:

#### Starter Plan Product
- **Name**: Starter Plan
- **Description**: Great for small businesses getting started
- **Pricing**:
  - Monthly: £10.00 GBP (recurring)
  - Annual: £100.00 GBP (recurring, yearly)
- **Save the Price IDs** (e.g., `price_1234567890abc`)

#### Professional Plan Product
- **Name**: Professional Plan
- **Description**: For growing businesses with higher volume
- **Pricing**:
  - Monthly: £30.00 GBP (recurring)
  - Annual: £300.00 GBP (recurring, yearly)
- **Save the Price IDs**

#### Enterprise Plan Product
- **Name**: Enterprise Plan
- **Description**: Unlimited scanning for large operations
- **Pricing**:
  - Monthly: £100.00 GBP (recurring)
  - Annual: £1,000.00 GBP (recurring, yearly)
- **Save the Price IDs**

### Step 2: Get Your API Keys

1. In Stripe Dashboard, go to **Developers** → **API keys**
2. Copy your **Publishable key** (starts with `pk_`)
3. Copy your **Secret key** (starts with `sk_`)
4. **For Testing**: Use test mode keys (pk_test_ and sk_test_)
5. **For Production**: Use live mode keys (pk_live_ and sk_live_)

### Step 3: Set Up Webhook Endpoint

1. Go to **Developers** → **Webhooks** in Stripe Dashboard
2. Click **Add endpoint**
3. Enter your webhook URL:
   ```
   https://your-project-ref.supabase.co/functions/v1/stripe-webhook
   ```
4. Select these events to listen for:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_failed`
   - `payment_method.attached`
   - `payment_method.detached`
5. Save and copy the **Signing secret** (starts with `whsec_`)

### Step 4: Configure Environment Variables

Add these variables to your Supabase Edge Functions secrets:

```bash
# In Supabase Dashboard: Project Settings → Edge Functions → Manage secrets
STRIPE_SECRET_KEY=STRIPE_SECRET_KEY_REDACTED
STRIPE_WEBHOOK_SECRET=STRIPE_WEBHOOK_SECRET_REDACTED
```

Add these variables to your frontend `.env` file:

```bash
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key_here
```

### Step 5: Update Stripe Checkout Function

Edit `supabase/functions/stripe-checkout/index.ts` and replace the dynamic price creation with your Stripe Price IDs:

```typescript
// Replace this section with your actual Price IDs
const priceIds = {
  starter: {
    monthly: 'price_1234567890abc', // Your Starter monthly Price ID
    yearly: 'price_0987654321xyz',  // Your Starter annual Price ID
  },
  professional: {
    monthly: 'price_abcdef123456',  // Your Professional monthly Price ID
    yearly: 'price_fedcba654321',   // Your Professional annual Price ID
  },
  enterprise: {
    monthly: 'price_enterprise_monthly', // Your Enterprise monthly Price ID
    yearly: 'price_enterprise_yearly',   // Your Enterprise annual Price ID
  },
};

// In the checkout session, use:
line_items: [
  {
    price: priceIds[planSlug][billingCycle],
    quantity: 1,
  },
],
```

### Step 6: Deploy Edge Functions

Make sure all Stripe-related Edge Functions are deployed:

```bash
supabase functions deploy stripe-checkout
supabase functions deploy stripe-webhook
supabase functions deploy stripe-customer-portal
supabase functions deploy stripe-update-subscription
```

### Step 7: Apply Database Migration

Run the new migration in Supabase:

```sql
-- Execute the migration file:
-- supabase/migrations/20251108120000_add_pdf_upload_limits.sql
```

Or use the Supabase CLI:
```bash
supabase db push
```

### Step 8: Test the Integration

1. **Test Signup Flow**:
   - Sign up for a free account
   - Try to upload 6 files (should hit limit)
   - Click upgrade button

2. **Test Checkout**:
   - Select a paid plan
   - Use Stripe test card: `4242 4242 4242 4242`
   - Complete checkout flow

3. **Test Upload Limits**:
   - Verify upload limits are enforced correctly
   - Confirm limits reset monthly
   - Test upgrade flow increases limits immediately

4. **Test Webhooks**:
   - Complete a test payment
   - Check Stripe Dashboard → Webhooks for successful delivery
   - Verify subscription is created in your database

## Upload Limits vs Order Limits

Important distinction:

- **Upload Limits**: Controls how many PDF/CSV files can be uploaded per month
- **Order Limits**: Tracks the total number of orders extracted from those files

For example:
- Free tier: 5 uploads/month
- If each upload contains 20 orders, that's 100 orders from 5 uploads
- The system tracks both metrics separately

This gives you better control over API usage and processing costs while being more user-friendly than counting individual orders.

## Testing Checklist

Before going live:

- [ ] Applied database migration successfully
- [ ] Created Stripe products with correct pricing
- [ ] Saved all Stripe Price IDs
- [ ] Set up webhook endpoint with correct URL
- [ ] Added environment variables to Supabase
- [ ] Updated stripe-checkout with Price IDs
- [ ] Deployed all Edge Functions
- [ ] Tested free tier upload limits (5 files)
- [ ] Tested paid plan checkout flow
- [ ] Verified webhook delivery in Stripe Dashboard
- [ ] Tested upgrade flow increases limits immediately
- [ ] Confirmed monthly usage resets correctly
- [ ] Tested subscription cancellation flow

## Production Deployment

When moving to production:

1. **Switch to Live Keys**:
   - Replace test keys with live keys in environment variables
   - Update both frontend and backend secrets

2. **Update Webhook**:
   - Create a new webhook endpoint for production
   - Use the production URL
   - Get new webhook signing secret

3. **Enable Stripe Radar**:
   - Turn on fraud detection in Stripe Dashboard
   - Configure fraud rules as needed

4. **Set Up Email Receipts**:
   - Configure receipt emails in Stripe Dashboard
   - Customize email templates

5. **Monitor**:
   - Set up alerts for failed payments
   - Monitor webhook delivery
   - Track subscription metrics

## Support Resources

- **Stripe Documentation**: https://stripe.com/docs
- **Stripe Testing**: https://stripe.com/docs/testing
- **Supabase Edge Functions**: https://supabase.com/docs/guides/functions
- **Your existing guide**: See `STRIPE_INTEGRATION_GUIDE.md` for detailed information

## Need Help?

If you encounter issues:

1. Check Supabase Edge Function logs
2. Check Stripe Dashboard webhook logs
3. Verify environment variables are set correctly
4. Ensure Price IDs match your Stripe products
5. Confirm database migration ran successfully

## Summary

Your application now has:
- ✅ PDF/CSV upload-based pricing limits
- ✅ Complete database schema for upload tracking
- ✅ Frontend components with upload limit checks
- ✅ Usage tracking for uploads and orders
- ✅ Upgrade prompts when limits are reached
- ✅ Ready-to-deploy Edge Functions
- ✅ Comprehensive RLS security policies

All you need to do is:
1. Apply the database migration
2. Create Stripe products
3. Add environment variables
4. Deploy Edge Functions
5. Start accepting payments!
