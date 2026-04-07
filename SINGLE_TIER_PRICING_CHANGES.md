# Single Tier Pricing Implementation - Complete

## Summary

Successfully transformed the application from a multi-tier pricing model (Free/Starter/Pro/Enterprise) to a single Pro plan at £39.99/month with a mandatory 1-month free trial and required payment details at signup.

## Changes Made

### 1. Database Migration

**File Created:** `supabase/migrations/20251110120000_single_pro_plan_pricing.sql`

- Deactivated all existing plans (free, starter, professional, enterprise, lifetime)
- Created/updated single "Pro" plan with:
  - Price: £39.99/month
  - Trial: 30 days (1 month)
  - All features included (14+ premium features)
  - Unlimited usage for all limits
- Created view `active_subscription_plan` that returns only the Pro plan
- Added helper function `get_pro_plan()` for easy access

### 2. Landing Page Updates

**File:** `src/pages/LandingPage.tsx`

- Updated hero section CTAs from "Choose Your Plan" / "Try Free Forever" to "Start 1 Month Free Trial" / "View Pricing"
- Changed trial messaging from "14-day free trial" to "1 month free trial • Then £39.99/month"
- Updated pricing section stats from "30 Days" to "1 Month" and "11+" to "14+" features
- Removed plan query parameters from signup links
- Updated CTA button text to "Start 1 Month Free Trial"
- Changed footer messaging to reflect credit card requirement: "Credit card required • First month free • Then £39.99/month"

### 3. Signup Page Simplification

**File:** `src/pages/Signup.tsx`

- Removed plan selection state and logic
- Hard-coded `selectedPlan` to always be 'pro'
- Removed plan details object (free, starter, pro, enterprise)
- Simplified to single plan display:
  - Name: Pro
  - Price: £39.99/month
  - Description: 1 month free trial
- Removed "Switch to Free Plan" button

### 4. Signup Form Updates

**File:** `src/components/auth/SignupForm.tsx`

- Default plan changed from 'free' to 'pro'
- Set `isPaidPlan` to always be `true`
- Removed free tier bypass logic
- Always redirects to Stripe checkout after account creation
- Updated trial days from 14 to 30 in checkout request
- Changed messaging:
  - "Start your 1 month free trial"
  - "Card will be charged £39.99 after the 1 month trial ends"
  - Button text: "Continue to Payment"
- Payment info notice always visible (not conditional)

### 5. Pricing Component Updates

**File:** `src/components/PricingPlans.tsx`

- Updated trial period display from "30 Days" to "1 Month"
- Changed feature count from "11" to "14+"
- Updated footer text: "Credit card required • First month free • Then £39.99/month"
- Changed support email from generic to hello@scan2tray.com
- Maintained single Pro plan display logic

### 6. Blog Page Updates

**File:** `src/pages/Blog.tsx`

- Removed `?plan=free` query parameters from signup links
- Changed button text from "Try Scan2Tray Free" to "Start 1 Month Free Trial"
- Changed "Start Free Today" to "Start 1 Month Free Trial"

### 7. Stripe Checkout Function

**File:** `supabase/functions/stripe-checkout/index.ts`

- Hard-coded price to £39.99/month
- Fixed trial period to 30 days
- Removed billing cycle logic (only monthly now)
- Defaulted `plan_slug` to 'pro'
- Simplified cancel URL (removed plan parameter)

### 8. Subscription Helpers

**File:** `src/utils/subscriptionHelpers.ts`

- No changes needed - already flexible enough to work with single plan
- Existing functions like `isPlanUpgrade()` and `isPlanDowngrade()` handle Pro plan correctly

## What Happens Now

### User Journey

1. **Landing Page:** User sees single Pro plan at £39.99/month with 1-month free trial
2. **Click Signup:** User clicks "Start 1 Month Free Trial"
3. **Account Creation:** User enters email and password
4. **Payment Required:** User is immediately redirected to Stripe to enter card details
5. **Trial Starts:** After entering payment details, 30-day trial begins
6. **Auto-Billing:** After 30 days, card is automatically charged £39.99/month

### Key Features

- **No Free Tier:** Users must subscribe to use the platform
- **Mandatory Payment:** Credit card required at signup (though not charged for 30 days)
- **Single Price Point:** £39.99/month - no yearly option, no alternative tiers
- **Full Feature Access:** All 14+ premium features included from day one
- **Unlimited Usage:** No restrictions on orders, team members, or data retention

## Next Steps to Complete Setup

### 1. Apply Database Migration

Run the new migration in your Supabase dashboard:

```sql
-- Execute: supabase/migrations/20251110120000_single_pro_plan_pricing.sql
```

Or via CLI:
```bash
supabase db push
```

### 2. Configure Stripe

1. Create Stripe Product:
   - Name: Pro
   - Price: £39.99 GBP recurring monthly
   - Copy the Price ID

2. Update Stripe Checkout Function:
   - In `supabase/functions/stripe-checkout/index.ts` line 135-144
   - Replace dynamic price creation with your Stripe Price ID:
   ```typescript
   price: 'price_your_stripe_price_id_here'
   ```

3. Set Up Webhook:
   - URL: `https://[your-project].supabase.co/functions/v1/stripe-webhook`
   - Events: checkout.session.completed, customer.subscription.*, invoice.*
   - Add webhook secret to environment variables

4. Add Environment Variables to Supabase:
   ```
   STRIPE_SECRET_KEY=sk_test_your_key
   STRIPE_WEBHOOK_SECRET=whsec_your_secret
   ```

5. Add to Frontend .env:
   ```
   VITE_STRIPE_PUBLISHABLE_KEY=pk_test_your_key
   ```

### 3. Deploy Edge Functions

```bash
supabase functions deploy stripe-checkout
supabase functions deploy stripe-webhook
supabase functions deploy stripe-customer-portal
supabase functions deploy stripe-update-subscription
```

### 4. Test the Flow

1. Visit your landing page
2. Click "Start 1 Month Free Trial"
3. Create an account with test email
4. Use Stripe test card: 4242 4242 4242 4242
5. Verify redirect to dashboard
6. Check subscription shows as "Trialing" with 30 days remaining

## Files Modified

1. `supabase/migrations/20251110120000_single_pro_plan_pricing.sql` - NEW
2. `src/pages/LandingPage.tsx` - MODIFIED
3. `src/pages/Signup.tsx` - MODIFIED
4. `src/components/auth/SignupForm.tsx` - MODIFIED
5. `src/components/PricingPlans.tsx` - MODIFIED
6. `src/pages/Blog.tsx` - MODIFIED
7. `supabase/functions/stripe-checkout/index.ts` - MODIFIED

## Build Status

✅ All changes compile successfully
✅ No TypeScript errors
✅ Build completed in 14.04s

## Benefits of Single Tier Model

1. **Simpler User Experience:** No decision paralysis about which plan to choose
2. **Higher Conversion:** Single clear path from landing to trial to paid
3. **Easier Maintenance:** Less code complexity, fewer edge cases
4. **Better Retention:** Card on file reduces friction after trial
5. **Clearer Value:** All features included, no upselling needed
6. **Predictable Revenue:** Single price point makes forecasting easier

## Important Notes

- All old plan references have been removed from the codebase
- Existing customers on old plans are not affected by this migration (plans marked inactive, not deleted)
- The lifetime plan remains in the database but is not offered to new customers
- All marketing copy now reflects the single Pro plan at £39.99/month
- Payment details are now mandatory at signup (no free tier escape route)

## Support

For questions about this implementation:
- Check: STRIPE_INTEGRATION_GUIDE.md
- Check: STRIPE_SETUP_READY.md
- Email: hello@scan2tray.com
