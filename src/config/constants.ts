/**
 * Application-wide constants and configuration
 */

// Trial period configuration
export const TRIAL_DAYS = 14;

// Lifetime access accounts
export const LIFETIME_EMAILS = [
  'admin@hiltonhall.co.uk',
  'rb@hiltonhall.co.uk',
  'neilsen4tools@hotmail.co.uk'
];

// Subscription configuration
export const SUBSCRIPTION_CONFIG = {
  PRO_PLAN_SLUG: 'pro',
  PRO_PLAN_PRICE_GBP: 39.99,
  BILLING_CYCLE: 'monthly' as const,
  TRIAL_DAYS: TRIAL_DAYS,
};

// Organization creation retry configuration
export const ORG_CREATION_CONFIG = {
  MAX_RETRIES: 15,
  RETRY_DELAY_MS: 1000,
  TOTAL_TIMEOUT_MS: 15000,
};

// Email validation
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Password requirements
export const PASSWORD_MIN_LENGTH = 6;
