# Manual Fix for Stuck Subscription

## For the Current User (Chris's Organization)

The user completed Stripe checkout but the subscription is stuck at `pending_payment` because webhooks aren't configured.

### Quick Fix - Activate Trial Manually

Run this SQL in your Supabase SQL Editor:

```sql
-- Manually activate the trial for this organization
UPDATE organization_subscriptions
SET
  status = 'trialing',
  trial_start = NOW(),
  trial_end = NOW() + INTERVAL '14 days',
  current_period_start = NOW(),
  current_period_end = NOW() + INTERVAL '14 days'
WHERE org_id = '2547b52f-2ad6-48bf-a37d-c3143fabf7b5'
  AND status = 'pending_payment';
```

After running this:
1. User should refresh their browser
2. They will be redirected to the dashboard automatically
3. Trial will be active for 14 days

### Find Stripe Subscription ID (Optional)

If you want to link the actual Stripe subscription:

1. Go to Stripe Dashboard → Customers
2. Search for customer email: the email they signed up with
3. Click on the customer
4. Copy the Subscription ID (starts with `sub_...`)
5. Copy the Customer ID (starts with `cus_...`)

Then run:

```sql
UPDATE organization_subscriptions
SET
  status = 'trialing',
  stripe_customer_id = 'cus_XXXXXX',        -- Replace with actual ID
  stripe_subscription_id = 'sub_XXXXXX',    -- Replace with actual ID
  trial_start = NOW(),
  trial_end = NOW() + INTERVAL '14 days',
  current_period_start = NOW(),
  current_period_end = NOW() + INTERVAL '14 days'
WHERE org_id = '2547b52f-2ad6-48bf-a37d-c3143fabf7b5';
```

### Verify Fix Worked

Run this query to verify:

```sql
SELECT
  org_id,
  status,
  stripe_customer_id,
  stripe_subscription_id,
  trial_start,
  trial_end,
  current_period_end
FROM organization_subscriptions
WHERE org_id = '2547b52f-2ad6-48bf-a37d-c3143fabf7b5';
```

Should show:
- status: `trialing`
- trial_end: 14 days from now
- Other fields populated

## For Future Users

**Configure Stripe webhooks** using `STRIPE_WEBHOOK_SETUP.md` to prevent this from happening again.

Once webhooks are configured, subscriptions will activate automatically without manual intervention.

## Alternative: Let User Try Again

If you don't want to manually fix:

1. Tell user to click "Try Payment Again" button
2. This will create a new Stripe checkout session
3. **But** it will have the same issue until webhooks are configured
4. So it's better to configure webhooks first, then let them try again
