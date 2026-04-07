# Stripe Webhook Setup Guide

## ✅ Webhook Function Fixed and Deployed

The `stripe-webhook` edge function has been updated to use `constructEventAsync` (required for Deno) and deployed successfully.

## Problem

After users complete payment in Stripe, their subscription status stays at `pending_payment` instead of updating to `trialing` or `active`. This happens because Stripe webhooks are not configured in the Stripe Dashboard.

## Why Webhooks Are Needed

When a user completes payment in Stripe:
1. Stripe redirects them back to your app with `?checkout=success`
2. Your app starts polling for subscription status
3. **BUT** the subscription status is only updated when Stripe sends a webhook
4. Without webhooks configured, the status never updates
5. Polling times out after 30 seconds

## Stripe Webhook Configuration Steps

### Step 1: Get Your Webhook Endpoint URL

Your webhook endpoint is:
```
https://[your-supabase-project-id].supabase.co/functions/v1/stripe-webhook
```

For example:
```
https://yehwlmracvnxuovfbvgx.supabase.co/functions/v1/stripe-webhook
```

### Step 2: Add Webhook in Stripe Dashboard

1. Go to [Stripe Dashboard](https://dashboard.stripe.com/)
2. Click **Developers** → **Webhooks**
3. Click **Add endpoint**
4. Enter your webhook URL:
   ```
   https://yehwlmracvnxuovfbvgx.supabase.co/functions/v1/stripe-webhook
   ```
5. Click **Select events** and add these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_failed`
   - `payment_method.attached`
   - `payment_method.detached`
6. Click **Add endpoint**

### Step 3: Get Your Webhook Signing Secret

After creating the webhook:
1. Click on the webhook you just created
2. Click **Reveal** next to "Signing secret"
3. Copy the secret (starts with `whsec_...`)

### Step 4: Add Secret to Supabase

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project
3. Click **Edge Functions** (in sidebar)
4. Click **Manage secrets**
5. Add a new secret:
   - Name: `STRIPE_WEBHOOK_SECRET`
   - Value: `STRIPE_WEBHOOK_SECRET_REDACTED`
6. Click **Save**

### Step 5: Test the Webhook

1. In Stripe Dashboard → Developers → Webhooks
2. Click on your webhook
3. Click **Send test webhook**
4. Select `checkout.session.completed`
5. Click **Send test webhook**
6. Check if it shows "Success" (green checkmark)

## Temporary Manual Fix for Current Users

For users who completed payment but are stuck at "Taking Longer Than Expected":

### Option 1: Check Stripe Dashboard

1. Go to Stripe Dashboard → **Customers**
2. Find the customer by email
3. Check if they have an active subscription
4. If yes, get the Subscription ID (starts with `sub_...`)

### Option 2: Manual Database Update

If you have the Stripe subscription ID, you can manually update the database:

```sql
-- Update the subscription status
UPDATE organization_subscriptions
SET
  status = 'trialing',
  stripe_subscription_id = 'sub_XXXXXXXXXXXXX',  -- From Stripe Dashboard
  stripe_customer_id = 'cus_XXXXXXXXXXXXX',      -- From Stripe Dashboard
  trial_end = NOW() + INTERVAL '14 days'
WHERE org_id = '2547b52f-2ad6-48bf-a37d-c3143fabf7b5';  -- User's org ID
```

### Option 3: User Can Try Payment Again

1. Have user refresh the page
2. Click "Try Payment Again"
3. This will create a new Stripe session
4. After webhooks are configured, it will work properly

## After Webhook Configuration

Once webhooks are configured:
1. New signups will work automatically
2. Subscriptions will activate immediately after payment
3. Renewals will be processed automatically
4. Payment failures will be handled automatically

## Verify Webhook Is Working

After configuration, test with a new signup:
1. Create a new test account
2. Complete signup and payment
3. User should be redirected to dashboard immediately
4. Check Supabase logs:
   - Edge Functions → stripe-webhook → View logs
   - Should see: "Processing Stripe webhook: checkout.session.completed"

## Webhook Events Explained

- **checkout.session.completed**: Fired when user completes payment
  - Creates subscription record with trial status
  - Updates org with Stripe IDs

- **customer.subscription.updated**: Fired when subscription changes
  - Updates trial dates
  - Updates billing period
  - Updates subscription status

- **invoice.paid**: Fired when payment succeeds
  - Records payment
  - Sends receipt email

- **invoice.payment_failed**: Fired when payment fails
  - Marks subscription as past_due
  - Sends notification email

## Troubleshooting

### Webhook shows "Failed" in Stripe

Check Supabase Edge Function logs for errors.

Common issues:
- `STRIPE_WEBHOOK_SECRET` not set
- `STRIPE_SECRET_KEY` not set
- Database permissions issue

### Subscription still shows pending_payment

1. Check if webhook was received:
   ```sql
   SELECT * FROM subscription_events ORDER BY created_at DESC LIMIT 5;
   ```

2. If no events, webhook isn't firing
3. If events exist but subscription not updated, check function logs

### User stuck on "Taking Longer Than Expected"

This is expected when webhooks aren't configured. The polling times out after 30 seconds because the webhook never updates the subscription status.

Solution:
1. Configure webhooks (above)
2. Manually update the user's subscription
3. Have user refresh page

## Production Checklist

Before going live:
- [ ] Stripe webhook endpoint configured
- [ ] STRIPE_WEBHOOK_SECRET added to Supabase
- [ ] STRIPE_SECRET_KEY added to Supabase
- [ ] Webhook tested with test event in Stripe
- [ ] Test signup completed successfully
- [ ] Subscription activates immediately after payment
- [ ] Check Stripe Dashboard shows webhook as "Enabled"
