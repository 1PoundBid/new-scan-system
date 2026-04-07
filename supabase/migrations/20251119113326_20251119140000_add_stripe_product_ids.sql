/*
  # Add Stripe Product IDs to Subscription Plans

  ## Overview
  Adds columns to store Stripe product and price IDs for subscription plans,
  and updates the Pro plan with the provided product ID.

  ## Changes
  1. Add stripe_product_id column to subscription_plans
  2. Add stripe_price_id column to subscription_plans
  3. Update Pro plan with the Stripe product ID: prod_TS3iL66n8TNAhf

  ## Notes
  - These IDs are used when creating Stripe checkout sessions
  - The price ID will be added separately once available from Stripe
*/

-- Add Stripe product and price ID columns
ALTER TABLE subscription_plans 
ADD COLUMN IF NOT EXISTS stripe_product_id text,
ADD COLUMN IF NOT EXISTS stripe_price_id text;

-- Add indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_subscription_plans_stripe_product_id 
  ON subscription_plans(stripe_product_id);
  
CREATE INDEX IF NOT EXISTS idx_subscription_plans_stripe_price_id 
  ON subscription_plans(stripe_price_id);

-- Update the Pro plan with the Stripe product ID
UPDATE subscription_plans
SET 
  stripe_product_id = 'prod_TS3iL66n8TNAhf',
  updated_at = now()
WHERE slug = 'pro';

-- Add comments
COMMENT ON COLUMN subscription_plans.stripe_product_id IS 'Stripe product ID for this subscription plan';
COMMENT ON COLUMN subscription_plans.stripe_price_id IS 'Stripe price ID for this subscription plan (can be monthly or yearly)';