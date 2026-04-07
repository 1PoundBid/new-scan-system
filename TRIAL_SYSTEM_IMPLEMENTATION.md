# 14-Day Free Trial System Implementation

## Overview

This document outlines the implementation of the 14-day free trial system for paid subscription tiers (£10, £30, £100). Users must provide credit card information during signup for paid plans, with automatic billing starting after the trial period ends.

## Completed Implementation

### 1. Landing Page Updates ✅

**File**: `src/pages/LandingPage.tsx`

**Changes Made**:
- Updated all pricing tier CTAs to clarify trial requirements
- Added `slug` and `trial` properties to each pricing tier
- Modified hero section buttons:
  - Primary CTA: "Choose Your Plan" (scrolls to pricing)
  - Secondary CTA: "Try Free Forever" (goes to free signup)
- Updated all pricing tier buttons to pass plan slug in URL: `/signup?plan={slug}`
- Added "Card required • Charges after trial" notice under paid plan buttons
- Changed messaging to: "14-day free trial on paid plans • No credit card for free tier"

**Pricing Tiers Configuration**:
```javascript
Free Tier:
- Price: £0
- CTA: "Get Started Free"
- trial: false
- slug: 'free'
- No credit card required

Starter/Professional/Enterprise:
- 14-day free trial listed as first feature
- All set to 500 orders per month (as specified)
- CTA: "Start 14-Day Free Trial"
- trial: true
- slug: 'starter', 'pro', 'enterprise'
- Credit card required
```

### 2. Signup Flow Updates ✅

**File**: `src/pages/Signup.tsx`

**Changes Made**:
- Added URL parameter detection for `?plan=` query string
- Displays selected plan information prominently at top of signup form
- Shows plan details: name, price, description, trial status
- Allows users to switch to Free plan if they change their mind
- Passes selected plan to SignupForm component

**User Experience**:
1. User clicks plan button on landing page
2. Redirected to `/signup?plan=starter` (or pro/enterprise)
3. Signup page shows selected plan in blue card at top
4. User can see exactly what they're signing up for
5. Option to switch to Free plan if desired

### 3. Signup Form Updates ✅

**File**: `src/components/auth/SignupForm.tsx`

**Changes Made**:
- Added `selectedPlan` prop to accept plan selection
- Different flow for free vs. paid plans:

  **Free Plan Flow**:
  - Standard signup process
  - No credit card required
  - Immediate access to dashboard

  **Paid Plan Flow**:
  - Creates user account first
  - Gets org_id from organization membership
  - Calls `stripe-checkout` Edge Function
  - Redirects to Stripe hosted checkout page
  - User enters credit card details
  - Trial starts immediately, billing begins after 14 days

- Added blue info banner for paid plans explaining card requirement
- Updated button text:
  - Free: "Create Account"
  - Paid: "Continue to Payment"
- Added loading states: "Creating account & redirecting..."

### 4. Stripe Checkout Edge Function Updates ✅

**File**: `supabase/functions/stripe-checkout/index.ts`

**Changes Made**:
- Updated request interface to accept:
  - `org_id`: Organization ID
  - `plan_slug`: Plan identifier (starter/pro/enterprise)
  - `trial_days`: Number of trial days (default: 14)
  - `billing_cycle`: monthly or yearly (default: monthly)
  - `success_url`: Redirect after successful checkout (optional)
  - `cancel_url`: Redirect if checkout cancelled (optional)

- Stripe Checkout Session Configuration:
  ```typescript
  subscription_data: {
    trial_period_days: 14, // Configurable trial period
    metadata: {
      org_id,
      plan_id,
      plan_slug
    }
  }
  ```

- Default redirect URLs:
  - Success: `/dashboard?checkout=success`
  - Cancel: `/signup?plan={plan_slug}&checkout=cancelled`

- Payment method collection during trial (required)
- Automatic billing begins after 14 days

**How It Works**:
1. User completes signup form
2. Account created in Supabase Auth
3. Organization created automatically
4. Frontend calls Edge Function with org_id and plan_slug
5. Function creates/retrieves Stripe customer
6. Creates checkout session with 14-day trial
7. Returns checkout URL
8. Frontend redirects user to Stripe
9. User enters credit card (required)
10. Card stored but not charged during trial
11. After 14 days, automatic charge occurs

## Still To Implement

### 5. Stripe Webhook Updates for Trial Handling ⏳

**File**: `supabase/functions/stripe-webhook/index.ts`

**Required Changes**:
- Add handling for `customer.subscription.trial_will_end` event (3 days before expiration)
- Update `handleSubscriptionUpdated` to properly handle trial status
- Update status mapping:
  ```typescript
  const status = subscription.status === "trialing" ? "trialing" :
                subscription.status === "active" ? "active" :
                subscription.status;
  ```
- Add `handlePaymentFailed` logic to lock accounts when payment fails after trial
- Account locking mechanism:
  ```typescript
  // When payment fails:
  1. Set subscription status to 'payment_failed'
  2. Add account_locked flag to organization
  3. Show "Payment Required" modal on login/dashboard
  4. Block all operations except viewing subscription page
  5. Send urgent payment email
  ```

### 6. Check Trial Expirations Cron Function ⏳

**File**: `supabase/functions/check-trial-expirations/index.ts` (NEW)

**Purpose**: Daily cron job to check for expiring trials and handle edge cases

**Implementation Needed**:
```typescript
Deno.serve(async (req: Request) => {
  // Run daily at midnight
  const today = new Date();

  // Find trials expiring today
  const { data: expiringTrials } = await supabase
    .from('organization_subscriptions')
    .select('*')
    .eq('status', 'trialing')
    .lte('trial_end', today.toISOString());

  for (const trial of expiringTrials) {
    // Check if payment method exists
    // Attempt first charge
    // If fails: lock account
    // If succeeds: update to active
    // Send notification email
  }

  // Find trials expiring in 1 day (reminder)
  // Find trials expiring in 3 days (early reminder)
  // Send reminder emails
});
```

### 7. Send Trial Reminders Function ⏳

**File**: `supabase/functions/send-trial-reminders/index.ts`

**Current State**: Exists but needs updates for specific trial messaging

**Required Updates**:
- 3-day reminder email template
- 1-day reminder email template
- Trial ended successfully email
- Payment failed email (with account lock notice)

**Email Templates Needed**:

```html
Subject: Your trial ends in 3 days
Body:
- Trial end date
- Current plan details
- What happens next (automatic billing)
- Link to update payment method
- Link to cancel if desired

Subject: Your trial ends tomorrow
Body:
- Urgent reminder
- Billing amount
- Billing date
- Last chance to update payment or cancel

Subject: Welcome to [Plan Name]!
Body:
- Trial ended successfully
- First payment processed
- Receipt/invoice link
- Next billing date
- Thank you message

Subject: URGENT: Payment Failed - Action Required
Body:
- Payment failed message
- Account locked notice
- Update payment method link
- Grace period information (if any)
- Downgrade option to Free tier
```

### 8. Subscription Context Updates ⏳

**File**: `src/contexts/SubscriptionContext.tsx`

**Required Changes**:
- Add `isTrialing` boolean to context
- Add `trialEndsAt` date to context
- Add `daysLeftInTrial` calculated value
- Add `accountLocked` boolean
- Update usage limit checks to include trial status

**Example**:
```typescript
const isTrialing = subscription?.status === 'trialing';
const trialEndsAt = subscription?.trial_end;
const daysLeftInTrial = trialEndsAt
  ? Math.ceil((new Date(trialEndsAt) - new Date()) / (1000 * 60 * 60 * 24))
  : 0;

// Usage limits during trial should use plan limits, not free limits
const effectiveLimits = isTrialing ? plan.limits :
                        subscription.status === 'active' ? plan.limits :
                        freePlanLimits;
```

### 9. Trial Status Banner on Dashboard ⏳

**File**: Create `src/components/TrialBanner.tsx` (NEW)

**Purpose**: Show trial countdown on dashboard

**Implementation**:
```typescript
export default function TrialBanner() {
  const { subscription, isTrialing, daysLeftInTrial } = useSubscription();

  if (!isTrialing) return null;

  const urgency = daysLeftInTrial <= 3 ? 'red' :
                  daysLeftInTrial <= 7 ? 'yellow' :
                  'blue';

  return (
    <div className={`trial-banner ${urgency}`}>
      <span>Trial ends in {daysLeftInTrial} days</span>
      <span>Billing starts on {trialEndsAt}</span>
      <Link to="/subscription">Manage Subscription</Link>
    </div>
  );
}
```

**Add to**:
- `src/components/EnhancedDashboard.tsx` (top of dashboard)
- `src/App.tsx` (global banner)

### 10. Account Lock Modal ⏳

**File**: Create `src/components/AccountLockedModal.tsx` (NEW)

**Purpose**: Show when user tries to access system with failed payment

**Implementation**:
```typescript
export default function AccountLockedModal() {
  const { accountLocked } = useSubscription();

  if (!accountLocked) return null;

  return (
    <Modal open={true} onClose={() => {}}>
      <div className="text-center">
        <AlertCircle className="text-red-600 w-16 h-16 mx-auto mb-4" />
        <h2>Payment Required</h2>
        <p>Your trial has ended and payment failed.</p>
        <p>Please update your payment method to continue.</p>

        <div className="mt-6 space-y-3">
          <Link to="/subscription" className="btn-primary">
            Update Payment Method
          </Link>
          <button onClick={handleDowngradeToFree} className="btn-secondary">
            Downgrade to Free Plan
          </button>
        </div>
      </div>
    </Modal>
  );
}
```

## Database Schema Verification

The following tables already have the required fields:

**organization_subscriptions**:
- `status` (text) - Can be 'trialing', 'active', 'payment_failed', 'canceled'
- `trial_start` (timestamp)
- `trial_end` (timestamp)
- `stripe_customer_id` (text)
- `stripe_subscription_id` (text)
- `current_period_start` (timestamp)
- `current_period_end` (timestamp)

**organizations**:
- May need to add `account_locked` boolean field

### Migration Needed:

```sql
-- Add account_locked field to organizations
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS account_locked BOOLEAN DEFAULT false;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS lock_reason TEXT;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;

-- Create index for locked accounts
CREATE INDEX IF NOT EXISTS idx_organizations_account_locked
ON organizations(account_locked) WHERE account_locked = true;
```

## Testing Checklist

### Free Plan Testing:
- [ ] Click "Get Started Free" on landing page
- [ ] Verify redirected to `/signup?plan=free`
- [ ] Complete signup form
- [ ] Verify no Stripe redirect
- [ ] Verify immediate dashboard access
- [ ] Verify Free plan limits (50 orders/month)

### Starter Plan Testing:
- [ ] Click "Start 14-Day Free Trial" on Starter card
- [ ] Verify redirected to `/signup?plan=starter`
- [ ] See plan details at top (£10/month)
- [ ] Complete signup form
- [ ] Click "Continue to Payment"
- [ ] Verify redirect to Stripe checkout
- [ ] Enter test credit card (4242 4242 4242 4242)
- [ ] Complete checkout
- [ ] Verify redirect to `/dashboard?checkout=success`
- [ ] Verify subscription status = 'trialing'
- [ ] Verify trial_end date is 14 days from now
- [ ] Verify 500 orders/month limit available during trial
- [ ] See trial countdown banner on dashboard

### Professional Plan Testing:
- [ ] Same as Starter but with £30/month
- [ ] Verify 500 orders/month (as specified)

### Enterprise Plan Testing:
- [ ] Same flow with £100/month
- [ ] Verify 500 orders/month (as specified)

### Trial Expiration Testing:
- [ ] Use Stripe test mode to simulate trial end
- [ ] Verify webhook receives trial_will_end event
- [ ] Verify reminder emails sent (3 days, 1 day before)
- [ ] Verify automatic charge attempts after 14 days
- [ ] If payment succeeds: status changes to 'active'
- [ ] If payment fails: account locked

### Account Lock Testing:
- [ ] Simulate payment failure
- [ ] Verify account_locked = true
- [ ] Try to login
- [ ] See "Payment Required" modal
- [ ] Verify cannot access any features
- [ ] Can only view subscription page
- [ ] Can update payment method
- [ ] Can downgrade to Free plan

## Stripe Configuration Required

### In Stripe Dashboard:

1. **Webhook Endpoint**:
   - URL: `https://your-project.supabase.co/functions/v1/stripe-webhook`
   - Events to listen for:
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.trial_will_end`
     - `customer.subscription.deleted`
     - `invoice.paid`
     - `invoice.payment_failed`
     - `payment_method.attached`
     - `payment_method.detached`

2. **Test Mode Cards**:
   - Success: 4242 4242 4242 4242
   - Declined: 4000 0000 0000 0002
   - Requires authentication: 4000 0025 0000 3155

3. **Product Catalog** (Optional - can use inline prices):
   - Create products for each plan in Stripe Dashboard
   - Set up prices with billing intervals
   - Associate with plan slugs

## Environment Variables

Ensure these are set in Supabase:

```bash
# Required
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# For emails
RESEND_API_KEY=re_...
```

## Deployment Steps

1. ✅ **Update Frontend Code**:
   - Landing page updated
   - Signup flow updated
   - Form components updated

2. ✅ **Update stripe-checkout Function**:
   - Deployed with trial support

3. ⏳ **Update stripe-webhook Function**:
   - Add trial handling
   - Add account locking
   - Deploy to Supabase

4. ⏳ **Create check-trial-expirations Function**:
   - Write function
   - Deploy to Supabase
   - Set up daily cron schedule

5. ⏳ **Update send-trial-reminders Function**:
   - Update email templates
   - Deploy to Supabase

6. ⏳ **Add Database Migration**:
   - Add account_locked fields
   - Run migration in Supabase

7. ⏳ **Update Frontend Components**:
   - Add TrialBanner component
   - Add AccountLockedModal component
   - Update SubscriptionContext

8. ⏳ **Configure Stripe**:
   - Add webhook endpoint
   - Test webhook deliveries
   - Verify events are received

9. ⏳ **End-to-End Testing**:
   - Test all flows
   - Test trial expiration (use Stripe test clocks)
   - Test payment failures
   - Test account locking

10. ✅ **Build Project**:
    - Run `npm run build`
    - Verify no errors

## Current Status

### ✅ Completed (50%):
1. Landing page trial messaging
2. Signup flow with plan selection
3. Signup form with Stripe redirect
4. Stripe checkout Edge Function with trial support
5. Project builds successfully

### ⏳ In Progress:
- Stripe webhook updates
- Trial management system

### 📋 Remaining:
- Check trial expirations cron
- Trial reminder emails
- Subscription context updates
- Trial banner component
- Account lock modal
- Account lock database field
- Full testing suite

## Next Steps

To complete the implementation:

1. **Update stripe-webhook function** to handle trial events and account locking
2. **Create check-trial-expirations function** for daily trial management
3. **Update send-trial-reminders** with proper trial email templates
4. **Add database migration** for account_locked field
5. **Update SubscriptionContext** to track trial status
6. **Create TrialBanner component** and add to dashboard
7. **Create AccountLockedModal** for payment failures
8. **Configure Stripe webhook** in dashboard
9. **Test complete flow** with Stripe test cards
10. **Deploy to production** and monitor webhooks

## Notes

- All paid plans now offer 500 orders/month during trial (as specified)
- Credit card is required for all paid plans (£10, £30, £100)
- Free tier remains truly free with no card required
- Trial automatically converts to paid after 14 days
- Payment failure locks account until resolved
- Users can downgrade to Free tier anytime

---

**Last Updated**: November 2024
**Implementation Status**: 50% Complete (Frontend Complete, Backend Partial)
