import type { SubscriptionPlan } from '../lib/supabase';

export interface CheckoutSessionParams {
  orgId: string;
  planSlug: string;
  billingCycle: 'monthly' | 'yearly';
  successUrl?: string;
  cancelUrl?: string;
}

export interface StripeCheckoutResponse {
  sessionId: string;
  url: string;
}

export interface StripePortalResponse {
  url: string;
}

export interface SubscriptionUpdateParams {
  orgId: string;
  newPlanSlug: string;
  billingCycle?: 'monthly' | 'yearly';
}

export async function createCheckoutSession(
  params: CheckoutSessionParams,
  accessToken: string
): Promise<StripeCheckoutResponse> {
  const { orgId, planSlug, billingCycle, successUrl, cancelUrl } = params;

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-checkout`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        orgId,
        planSlug,
        billingCycle,
        successUrl: successUrl || `${window.location.origin}/subscription?success=true`,
        cancelUrl: cancelUrl || `${window.location.origin}/subscription?cancelled=true`,
      }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create checkout session');
  }

  return await response.json();
}

export async function openCustomerPortal(
  orgId: string,
  accessToken: string,
  returnUrl?: string
): Promise<void> {
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-customer-portal`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        orgId,
        returnUrl: returnUrl || window.location.href,
      }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to open customer portal');
  }

  const { url } = await response.json();
  window.location.href = url;
}

export async function updateSubscription(
  params: SubscriptionUpdateParams,
  accessToken: string
): Promise<void> {
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-update-subscription`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to update subscription');
  }

  return await response.json();
}

export function formatCurrency(amount: number, currency: string = 'GBP'): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amount);
}

export function getTrialEndDate(trialDays: number = 14): Date {
  const date = new Date();
  date.setDate(date.getDate() + trialDays);
  return date;
}

export function calculateProration(
  currentPrice: number,
  newPrice: number,
  daysRemaining: number,
  daysInPeriod: number = 30
): number {
  const remainingValue = (currentPrice / daysInPeriod) * daysRemaining;
  const newValue = (newPrice / daysInPeriod) * daysRemaining;
  return newValue - remainingValue;
}

export function getPlanComparisonText(
  currentPlan: SubscriptionPlan,
  newPlan: SubscriptionPlan
): string {
  const currentPrice = currentPlan.price_monthly;
  const newPrice = newPlan.price_monthly;

  if (newPrice > currentPrice) {
    return 'upgrade';
  } else if (newPrice < currentPrice) {
    return 'downgrade';
  }
  return 'change';
}

export function isLifetimePlan(planSlug: string): boolean {
  return planSlug === 'lifetime';
}

export function canUpgradePlan(currentPlanSlug: string, newPlanSlug: string): boolean {
  if (currentPlanSlug === 'lifetime') return false;
  if (newPlanSlug === 'lifetime') return false;

  const legacyPlans = ['free', 'starter', 'professional', 'enterprise'];
  const isCurrentLegacy = legacyPlans.includes(currentPlanSlug);
  const isNewPro = newPlanSlug === 'pro';

  return isCurrentLegacy && isNewPro;
}

export function getPlanFeatureComparison(
  currentPlan: SubscriptionPlan,
  newPlan: SubscriptionPlan
): {
  gained: string[];
  lost: string[];
  kept: string[];
} {
  const currentFeatures = new Set(currentPlan.features);
  const newFeatures = new Set(newPlan.features);

  const gained: string[] = [];
  const lost: string[] = [];
  const kept: string[] = [];

  currentPlan.features.forEach((feature) => {
    if (newFeatures.has(feature)) {
      kept.push(feature);
    } else {
      lost.push(feature);
    }
  });

  newPlan.features.forEach((feature) => {
    if (!currentFeatures.has(feature)) {
      gained.push(feature);
    }
  });

  return { gained, lost, kept };
}
