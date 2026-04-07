/*
  # Add pending_payment Status to Subscriptions
  
  ## Changes
  
  1. **Update Status Check Constraint**
     - Add 'pending_payment' as a valid subscription status
     - This status indicates user needs to complete Stripe checkout
  
  ## Valid Statuses
  - pending_payment: User signed up but hasn't entered payment details
  - trialing: User has entered payment details and is in trial period
  - active: User's trial ended and they are being charged
  - canceled: User canceled their subscription
  - past_due: Payment failed
  - incomplete: Stripe checkout not completed properly
*/

-- Drop the existing check constraint
ALTER TABLE organization_subscriptions
  DROP CONSTRAINT IF EXISTS organization_subscriptions_status_check;

-- Add updated check constraint with pending_payment
ALTER TABLE organization_subscriptions
  ADD CONSTRAINT organization_subscriptions_status_check
  CHECK (status IN ('pending_payment', 'trialing', 'active', 'canceled', 'past_due', 'incomplete', 'incomplete_expired', 'unpaid'));

-- Update existing users with trialing status but no Stripe customer to pending_payment
UPDATE organization_subscriptions
SET status = 'pending_payment'
WHERE status = 'trialing'
  AND stripe_customer_id IS NULL
  AND stripe_subscription_id IS NULL;
