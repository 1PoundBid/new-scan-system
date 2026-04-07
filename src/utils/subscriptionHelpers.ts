import { supabase } from '../lib/supabase';
import type { SubscriptionPlan, OrganizationSubscription } from '../lib/supabase';

export interface SubscriptionInfo {
  subscription: OrganizationSubscription;
  plan: SubscriptionPlan;
  isActive: boolean;
  isTrialing: boolean;
  isPastDue: boolean;
  daysUntilRenewal: number;
  willCancelAtPeriodEnd: boolean;
}

export async function getOrganizationSubscription(orgId: string): Promise<SubscriptionInfo | null> {
  try {
    const { data, error } = await supabase
      .from('organization_subscriptions')
      .select(`
        *,
        plan:subscription_plans(*)
      `)
      .eq('org_id', orgId)
      .maybeSingle();

    if (error) throw error;
    if (!data || !data.plan) return null;

    const subscription = data as OrganizationSubscription;
    const plan = data.plan as unknown as SubscriptionPlan;

    const now = new Date();

    let periodEndDate: Date;
    let effectivePeriodEnd = subscription.current_period_end;

    if (subscription.status === 'trialing' && subscription.trial_end) {
      if (!subscription.current_period_end || new Date(subscription.current_period_end).getTime() < new Date('2020-01-01').getTime()) {
        console.warn('[subscriptionHelpers] Trial subscription has invalid current_period_end, using trial_end as fallback');
        effectivePeriodEnd = subscription.trial_end;
      }
    }

    periodEndDate = new Date(effectivePeriodEnd);

    if (isNaN(periodEndDate.getTime()) || periodEndDate.getTime() < new Date('2020-01-01').getTime()) {
      console.error('[subscriptionHelpers] Invalid period end date:', effectivePeriodEnd);
      periodEndDate = new Date();
    }

    const daysUntilRenewal = Math.ceil((periodEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    return {
      subscription,
      plan,
      isActive: subscription.status === 'active',
      isTrialing: subscription.status === 'trialing',
      isPastDue: subscription.status === 'past_due',
      daysUntilRenewal,
      willCancelAtPeriodEnd: subscription.cancel_at_period_end,
    };
  } catch (error) {
    console.error('Error fetching subscription:', error);
    return null;
  }
}

export async function getAllPlans(): Promise<SubscriptionPlan[]> {
  try {
    const { data, error } = await supabase
      .from('subscription_plans')
      .select('*')
      .eq('is_active', true)
      .order('sort_order');

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Error fetching plans:', error);
    return [];
  }
}

export function calculateYearlySavings(monthlyPrice: number, yearlyPrice: number): number {
  const monthlyTotal = monthlyPrice * 12;
  return monthlyTotal - yearlyPrice;
}

export function calculateYearlySavingsPercentage(monthlyPrice: number, yearlyPrice: number): number {
  if (monthlyPrice === 0) return 0;
  const savings = calculateYearlySavings(monthlyPrice, yearlyPrice);
  const monthlyTotal = monthlyPrice * 12;
  return Math.round((savings / monthlyTotal) * 100);
}

export function isPlanUpgrade(currentPlan: SubscriptionPlan, newPlan: SubscriptionPlan): boolean {
  if (currentPlan.slug === 'lifetime') return false;
  if (newPlan.slug === 'lifetime') return false;

  const legacyPlans = ['free', 'starter', 'professional', 'enterprise'];
  const isCurrentLegacy = legacyPlans.includes(currentPlan.slug);
  const isNewPro = newPlan.slug === 'pro';

  return isCurrentLegacy && isNewPro;
}

export function isPlanDowngrade(currentPlan: SubscriptionPlan, newPlan: SubscriptionPlan): boolean {
  if (currentPlan.slug === 'lifetime') return false;
  if (newPlan.slug === 'lifetime') return false;

  const isCurrentPro = currentPlan.slug === 'pro';
  const legacyPlans = ['free', 'starter', 'professional', 'enterprise'];
  const isNewLegacy = legacyPlans.includes(newPlan.slug);

  return isCurrentPro && isNewLegacy;
}

export function getFeatureDifference(
  currentPlan: SubscriptionPlan,
  newPlan: SubscriptionPlan
): { added: string[]; removed: string[] } {
  const currentFeatures = new Set(currentPlan.features);
  const newFeatures = new Set(newPlan.features);

  const added = newPlan.features.filter(f => !currentFeatures.has(f));
  const removed = currentPlan.features.filter(f => !newFeatures.has(f));

  return { added, removed };
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(price);
}

export function formatLimitValue(value: number): string {
  if (value === -1) return 'Unlimited';
  if (value >= 1000) return `${(value / 1000).toFixed(0)}k`;
  return value.toString();
}

export function canAccessFeature(
  featureName: string,
  currentPlan: SubscriptionPlan
): boolean {
  return currentPlan.features.some(f =>
    f.toLowerCase().includes(featureName.toLowerCase())
  );
}

export async function updateSubscriptionStatus(
  subscriptionId: string,
  status: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete'
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('organization_subscriptions')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', subscriptionId);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Error updating subscription status:', error);
    return false;
  }
}

export async function cancelSubscriptionAtPeriodEnd(orgId: string): Promise<boolean> {
  try {
    console.log('[cancelSubscriptionAtPeriodEnd] Starting cancellation for org:', orgId);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      console.error('[cancelSubscriptionAtPeriodEnd] No session found');
      throw new Error('Not authenticated');
    }

    console.log('[cancelSubscriptionAtPeriodEnd] Making request to edge function');

    const response = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-cancel-subscription`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ orgId }),
      }
    );

    console.log('[cancelSubscriptionAtPeriodEnd] Response status:', response.status);

    const result = await response.json();
    console.log('[cancelSubscriptionAtPeriodEnd] Response data:', result);

    if (!response.ok) {
      console.error('[cancelSubscriptionAtPeriodEnd] Request failed:', result.error);
      throw new Error(result.error || 'Failed to cancel subscription');
    }

    console.log('[cancelSubscriptionAtPeriodEnd] Success:', result.success);
    return result.success === true;
  } catch (error) {
    console.error('[cancelSubscriptionAtPeriodEnd] Exception:', error);
    throw error; // Re-throw to show user the actual error
  }
}

export async function reactivateSubscription(orgId: string): Promise<boolean> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      throw new Error('Not authenticated');
    }

    const response = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-reactivate-subscription`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ orgId }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Failed to reactivate subscription');
    }

    return result.success === true;
  } catch (error) {
    console.error('Error reactivating subscription:', error);
    return false;
  }
}
