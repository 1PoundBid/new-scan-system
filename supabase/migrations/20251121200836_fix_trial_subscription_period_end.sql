/*
  # Fix Trial Subscription Period End Dates

  1. Problem
    - Trial subscriptions may have NULL or invalid `current_period_end` values
    - This causes the UI to display "01/01/1970" as the next billing date
    - The `trial_end` field contains the correct date

  2. Changes
    - Update all trialing subscriptions where current_period_end is NULL
    - Set current_period_end = trial_end for these records
    - This ensures consistent billing date display in the UI

  3. Security
    - No RLS changes needed
    - Only updates data consistency for existing records
*/

-- Fix trialing subscriptions with NULL current_period_end
UPDATE organization_subscriptions
SET 
  current_period_end = trial_end,
  updated_at = NOW()
WHERE 
  status = 'trialing'
  AND current_period_end IS NULL
  AND trial_end IS NOT NULL;

-- Log the fix for debugging
DO $$
DECLARE
  fixed_count INTEGER;
BEGIN
  GET DIAGNOSTICS fixed_count = ROW_COUNT;
  RAISE NOTICE 'Fixed % trialing subscriptions with NULL current_period_end', fixed_count;
END $$;
