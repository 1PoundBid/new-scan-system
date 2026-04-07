# Stripe Payment Integration Guide

This guide explains how to complete the Stripe payment integration for the Whatnot Scanning System SaaS platform.

## Overview

The application now has a complete Stripe payment integration including:
- ✅ Subscription checkout flow
- ✅ Webhook handling for subscription events
- ✅ Customer portal for payment method management
- ✅ Invoice history and tracking
- ✅ Subscription upgrade/downgrade with proration
- ✅ Cancellation flow with feedback collection
- ✅ Database schema for billing data

## Setup Steps

### 1. Create a Stripe Account

1. Go to https://stripe.com and create an account
2. Complete the account verification process
3. Navigate to the Developers section

### 2. Get Your API Keys

1. In the Stripe Dashboard, go to **Developers** → **API keys**
2. Copy your **Publishable key** and **Secret key**
3. For webhooks, you'll get a webhook secret after setting up the webhook endpoint

### 3. Configure Environment Variables

Add the following to your `.env` file:

```bash
# Stripe Configuration
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_your_publishable_key_here
STRIPE_SECRET_KEY=STRIPE_SECRET_KEY_REDACTED
STRIPE_WEBHOOK_SECRET=STRIPE_WEBHOOK_SECRET_REDACTED
```

**Important**:
- Use test keys (starting with `pk_test_` and `sk_test_`) for development
- Never commit your secret keys to version control
- Use production keys (starting with `pk_live_` and `sk_live_`) only in production

### 4. Apply Database Migration

Run the Stripe integration migration:

```bash
# If using Supabase CLI
supabase migration up

# Or apply manually through Supabase Dashboard
```

The migration file is located at:
`supabase/migrations/20251103170000_add_stripe_integration.sql`

### 5. Deploy Edge Functions

Deploy all Stripe-related Edge Functions to Supabase:

```bash
# Deploy Stripe Checkout
supabase functions deploy stripe-checkout

# Deploy Stripe Webhook Handler
supabase functions deploy stripe-webhook

# Deploy Customer Portal
supabase functions deploy stripe-customer-portal

# Deploy Subscription Update
supabase functions deploy stripe-update-subscription
```

### 6. Set Up Stripe Webhook

1. In Stripe Dashboard, go to **Developers** → **Webhooks**
2. Click **Add endpoint**
3. Enter your webhook URL: `https://your-project.supabase.co/functions/v1/stripe-webhook`
4. Select the following events to listen to:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_failed`
   - `payment_method.attached`
   - `payment_method.detached`
5. Copy the webhook signing secret and add it to your environment variables

### 7. Create Products and Prices in Stripe

You have two options:

#### Option A: Create in Stripe Dashboard (Recommended for Production)

1. Go to **Products** in Stripe Dashboard
2. Create products for each plan:
   - **Starter Plan** - £29/month or £290/year
   - **Professional Plan** - £99/month or £990/year
   - **Enterprise Plan** - £299/month or £2990/year
3. Copy the Price IDs and update the Edge Functions to use them

#### Option B: Use Dynamic Price Creation (Current Implementation)

The current implementation creates prices dynamically during checkout. This works for testing but is not recommended for production.

To use Price IDs instead, update `stripe-checkout/index.ts`:

```typescript
// Replace the line_items section with:
line_items: [
  {
    price: 'price_1234567890', // Use your Stripe Price ID
    quantity: 1,
  },
],
```

## How It Works

### Subscription Flow

1. **User selects a plan** → Clicks "Upgrade Now" button
2. **Frontend calls** `stripe-checkout` Edge Function
3. **Edge Function creates** Stripe Checkout Session
4. **User redirected** to Stripe Checkout page
5. **User completes** payment
6. **Stripe sends** webhook to `stripe-webhook` Edge Function
7. **Webhook handler** updates database with subscription details
8. **User redirected** back to app with success status

### Payment Method Management

1. **User clicks** "Manage Payment Methods" button
2. **Frontend calls** `stripe-customer-portal` Edge Function
3. **Edge Function creates** Stripe Customer Portal Session
4. **User redirected** to Stripe Customer Portal
5. **User manages** payment methods, billing info, invoices
6. **Stripe sends** webhooks for any changes
7. **Webhook handler** updates database
8. **User redirected** back to app

### Subscription Upgrade/Downgrade

1. **User selects** new plan
2. **Frontend calls** `stripe-update-subscription` Edge Function
3. **Edge Function updates** Stripe subscription with proration
4. **Stripe calculates** prorated charges/credits
5. **Stripe sends** webhook events
6. **Webhook handler** updates database
7. **User sees** updated subscription

### Cancellation Flow

1. **User clicks** "Cancel Subscription"
2. **App shows** cancellation confirmation modal
3. **User provides** feedback on why they're cancelling
4. **Frontend saves** feedback to database
5. **Frontend calls** `stripe-update-subscription` with plan = 'free'
6. **Stripe cancels** subscription at period end
7. **User retains** access until period end

## Components Created

### Frontend Components

1. **BillingManagement.tsx** - Payment methods and invoice history
2. **SubscriptionCancellation.tsx** - Cancellation flow with feedback
3. **stripeHelpers.ts** - Utility functions for Stripe operations

### Edge Functions

1. **stripe-checkout** - Creates checkout sessions for new subscriptions
2. **stripe-webhook** - Handles all Stripe webhook events
3. **stripe-customer-portal** - Creates customer portal sessions
4. **stripe-update-subscription** - Handles plan changes and cancellations

### Database Tables

1. **stripe_invoices** - Stores all invoices from Stripe
2. **stripe_payment_methods** - Tracks customer payment methods
3. **subscription_events** - Audit log for subscription events
4. **subscription_cancellation_feedback** - Tracks cancellation reasons

## Testing

### Test the Flow

1. Use Stripe test cards: https://stripe.com/docs/testing
   - Success: `4242 4242 4242 4242`
   - Decline: `4000 0000 0000 0002`
   - 3D Secure: `4000 0025 0000 3155`

2. Test subscription creation:
   - Select a plan
   - Complete checkout with test card
   - Verify subscription appears in database
   - Verify webhook events are logged

3. Test payment method management:
   - Click "Manage Payment Methods"
   - Add/remove cards in Customer Portal
   - Verify changes sync to database

4. Test cancellation:
   - Cancel active subscription
   - Provide feedback
   - Verify subscription marked for cancellation
   - Verify access continues until period end

### Monitor Webhooks

1. Go to **Developers** → **Webhooks** in Stripe Dashboard
2. Click on your webhook endpoint
3. View webhook logs to debug issues
4. Check the `subscription_events` table in your database

## Security Considerations

1. **Never expose secret keys** in frontend code
2. **Always verify webhook signatures** to ensure requests come from Stripe
3. **Use HTTPS** for all webhook endpoints
4. **Validate user permissions** before allowing subscription changes
5. **Log all subscription events** for audit trail
6. **Implement rate limiting** on checkout endpoints

## Production Checklist

- [ ] Replace test keys with live keys
- [ ] Create products and prices in Stripe Dashboard
- [ ] Update Edge Functions to use Price IDs instead of dynamic creation
- [ ] Set up webhook endpoint with live mode
- [ ] Test full payment flow with real payment methods
- [ ] Enable Stripe Radar for fraud prevention
- [ ] Set up email receipts in Stripe Dashboard
- [ ] Configure Stripe Billing portal settings
- [ ] Set up payment retry logic for failed payments
- [ ] Test subscription lifecycle (trial → active → cancelled)
- [ ] Implement proper error handling and user notifications
- [ ] Set up monitoring and alerts for failed payments
- [ ] Review and customize invoice templates
- [ ] Configure tax settings if applicable

## Troubleshooting

### Webhook not receiving events

1. Check webhook URL is correct and accessible
2. Verify webhook secret is set correctly
3. Check Supabase Edge Function logs
4. Test webhook with Stripe CLI: `stripe listen --forward-to localhost:54321/functions/v1/stripe-webhook`

### Checkout session creation fails

1. Verify STRIPE_SECRET_KEY is set correctly
2. Check user has permission to create subscriptions
3. Verify organization exists and user is owner
4. Check Supabase Edge Function logs for errors

### Payment method not syncing

1. Verify webhook events are being received
2. Check `subscription_events` table for logged events
3. Ensure `payment_method.attached` and `payment_method.detached` events are enabled
4. Check for RLS policy issues on `stripe_payment_methods` table

### Subscription not updating after payment

1. Verify `checkout.session.completed` webhook is being received
2. Check webhook handler logs for errors
3. Ensure customer_id is being stored correctly
4. Verify RLS policies allow updates to `organization_subscriptions`

## Support

For issues with:
- **Stripe integration**: Check Stripe Dashboard logs and documentation
- **Edge Functions**: Check Supabase Edge Function logs
- **Database**: Check Supabase database logs and RLS policies
- **Frontend**: Check browser console for errors

## Next Steps

1. **Test thoroughly** with Stripe test mode
2. **Set up monitoring** for payment failures
3. **Implement email notifications** for payment events
4. **Add dunning logic** for failed payment retries
5. **Create admin dashboard** for viewing subscriptions
6. **Implement usage-based billing** if needed
7. **Add support for coupons** and promotional codes
8. **Set up tax calculation** if required

## Resources

- Stripe Documentation: https://stripe.com/docs
- Stripe API Reference: https://stripe.com/docs/api
- Stripe Webhook Events: https://stripe.com/docs/api/events/types
- Stripe Testing: https://stripe.com/docs/testing
- Supabase Edge Functions: https://supabase.com/docs/guides/functions
