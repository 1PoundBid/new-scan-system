# Signup Flow - Quick Reference Guide

## User Journey Overview

```
┌─────────────────┐
│  User visits    │
│   /signup       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Enters email    │
│  & password     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ SignupForm      │
│ creates account │
│ & organization  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Redirects to    │
│ Stripe Checkout │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ User enters     │
│ card details    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Stripe creates  │
│ subscription    │
│ (30-day trial)  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Redirects back  │
│ to app with     │
│ ?checkout=      │
│ success         │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ App polls for   │
│ subscription    │
│ creation        │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Subscription    │
│ found! Show     │
│ dashboard       │
└─────────────────┘
```

## Key Components

### SignupForm.tsx
- Creates user account
- Waits for organization creation
- Calls stripe-checkout edge function
- Redirects to Stripe checkout URL

### App.tsx
- Checks for ?checkout=success parameter
- Shows SubscriptionPolling if checkout succeeded
- Blocks dashboard access without subscription
- Redirects to /complete-payment if no subscription

### SubscriptionPolling.tsx
- Polls organization_subscriptions table
- Shows loading state with progress bar
- Handles timeout (30 seconds)
- Redirects to dashboard when subscription found

### CompletePayment.tsx
- Fallback page for users without subscription
- Shows plan details and pricing
- Allows retry of payment process
- Sign out option if user wants to cancel

## Database Changes During Signup

### After User Creation (Before Stripe)
```sql
-- auth.users
INSERT INTO auth.users (id, email, ...)

-- user_profiles
INSERT INTO user_profiles (user_id, email, ...)

-- organizations
INSERT INTO organizations (id, name, slug, owner_id, ...)

-- organization_members
INSERT INTO organization_members (org_id, user_id, role, status, ...)

-- usage_tracking
INSERT INTO usage_tracking (org_id, metric_name, ...)
```

### After Stripe Checkout (Webhook)
```sql
-- organization_subscriptions
INSERT INTO organization_subscriptions (
  org_id,
  plan_id,
  stripe_customer_id,
  stripe_subscription_id,
  status = 'trialing',
  trial_start = NOW(),
  trial_end = NOW() + INTERVAL '30 days',
  ...
)
```

## Subscription Status Flow

```
signup → (no subscription) → stripe checkout →
'trialing' (30 days) → 'active' (after first payment) →
'past_due' (if payment fails) → 'canceled' (if cancelled)
```

## Access Control Logic

```javascript
// App.tsx logic
const specialEmails = ['neilsen4tools@hotmail.co.uk', 'rb@hiltonhall.co.uk'];
const isSpecialAccount = user.email && specialEmails.includes(user.email);
const hasValidSubscription = subscription && ['active', 'trialing'].includes(subscription.status);

// Allow access if:
// 1. Special lifetime account OR
// 2. Has valid subscription (active or trialing)
if (!isSpecialAccount && !hasValidSubscription) {
  // Block access, redirect to /complete-payment
}
```

## Edge Function Configuration

### stripe-checkout
```typescript
{
  org_id: string,
  plan_slug: 'pro',
  trial_days: 30
}
```

Returns:
```typescript
{
  checkout_url: string,  // Stripe checkout URL
  session_id: string     // Session ID for tracking
}
```

### stripe-webhook
Handles events:
- `checkout.session.completed` → Creates subscription
- `customer.subscription.updated` → Updates subscription
- `invoice.paid` → Records payment
- `invoice.payment_failed` → Marks as past_due

## Important Timeouts

- Organization creation retry: 5 attempts × 500ms = 2.5s max
- Subscription polling: 30 attempts × 1s = 30s max
- Stripe checkout: No timeout (user can take as long as needed)

## Testing Checklist

- [ ] New signup redirects to Stripe checkout
- [ ] Cannot access dashboard without completing payment
- [ ] Entering test card creates subscription
- [ ] Polling screen appears after Stripe redirect
- [ ] Dashboard loads after subscription is found
- [ ] Closing Stripe allows retry via /complete-payment
- [ ] Special accounts bypass payment requirement
- [ ] Build completes without errors

## Common Issues & Solutions

### Issue: User sees "No valid subscription" after payment
**Solution**: Webhook may not have processed yet. Check:
1. Stripe webhook is configured correctly
2. STRIPE_WEBHOOK_SECRET is set in edge functions
3. Webhook events are being received (check Stripe dashboard)
4. organization_subscriptions table is accessible

### Issue: Redirect loops between dashboard and /complete-payment
**Solution**: Subscription record exists but has wrong status. Check:
1. Subscription status is 'active' or 'trialing'
2. RLS policies allow reading from organization_subscriptions
3. org_id matches between organization and subscription

### Issue: SignupForm doesn't redirect to Stripe
**Solution**: stripe-checkout edge function is failing. Check:
1. STRIPE_SECRET_KEY is set in edge functions
2. Edge function is deployed
3. Organization was created successfully
4. Browser console for error messages

## Deployment Steps

1. **Set Supabase Secrets**
   ```bash
   supabase secrets set STRIPE_SECRET_KEY=sk_test_...
   supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
   supabase secrets set APP_URL=https://yourdomain.com
   ```

2. **Configure Stripe Webhook**
   - URL: `https://[project].supabase.co/functions/v1/stripe-webhook`
   - Events: checkout.session.completed, customer.subscription.*

3. **Verify Database Migration**
   - Ensure `20251119120000_remove_auto_subscription_creation.sql` is applied
   - Trigger should NOT create subscriptions automatically

4. **Deploy Frontend**
   ```bash
   npm run build
   # Deploy dist/ folder to hosting
   ```

5. **Test End-to-End**
   - Sign up with new test email
   - Complete Stripe checkout with test card
   - Verify dashboard access

## Success Metrics

- 100% of new signups must complete Stripe checkout
- 0% dashboard access without valid subscription
- Average polling time: 2-5 seconds
- Timeout rate: <1% of signups
- Payment completion rate: Target >95%

---

**Last Updated**: November 2024
**Status**: Fully Implemented ✅
