import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Calendar, AlertCircle, Check, ArrowUpRight, Sparkles, Crown } from 'lucide-react';
import type { SubscriptionInfo } from '../utils/subscriptionHelpers';
import { getOrganizationSubscription, formatPrice, cancelSubscriptionAtPeriodEnd, reactivateSubscription } from '../utils/subscriptionHelpers';

interface SubscriptionManagerProps {
  orgId: string;
  onUpgrade?: () => void;
}

export function SubscriptionManager({ orgId, onUpgrade }: SubscriptionManagerProps) {
  console.log('[SubscriptionManager] Component mounted with orgId:', orgId);

  const navigate = useNavigate();
  const [subscriptionInfo, setSubscriptionInfo] = useState<SubscriptionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    console.log('[SubscriptionManager] useEffect triggered, loading subscription...');
    loadSubscription();
  }, [orgId]);

  async function loadSubscription() {
    try {
      const data = await getOrganizationSubscription(orgId);
      setSubscriptionInfo(data);
    } catch (error) {
      console.error('Error loading subscription:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelSubscription() {
    console.log('[SubscriptionManager] handleCancelSubscription called');
    console.log('[SubscriptionManager] subscriptionInfo:', subscriptionInfo);
    console.log('[SubscriptionManager] orgId:', orgId);

    if (!subscriptionInfo) {
      console.error('[SubscriptionManager] No subscription info available');
      alert('Subscription information not available. Please refresh the page.');
      return;
    }

    const confirmed = confirm('Are you sure you want to cancel your subscription? You will retain access until the end of your billing period.');
    console.log('[SubscriptionManager] User confirmed:', confirmed);

    if (!confirmed) {
      console.log('[SubscriptionManager] User cancelled the confirmation dialog');
      return;
    }

    setProcessing(true);
    try {
      console.log('[SubscriptionManager] Attempting to cancel subscription for org:', orgId);
      const success = await cancelSubscriptionAtPeriodEnd(orgId);
      console.log('[SubscriptionManager] Cancel result:', success);

      if (success) {
        await loadSubscription();
        const endDate = new Date(subscriptionInfo.subscription.current_period_end).toLocaleDateString();
        alert(`Subscription successfully canceled. You will retain access until ${endDate}.`);
      } else {
        alert('Failed to cancel subscription. Please check console for details or contact support.');
      }
    } catch (error: any) {
      console.error('[SubscriptionManager] Error canceling subscription:', error);
      const errorMessage = error?.message || 'Unknown error';
      alert(`Failed to cancel subscription: ${errorMessage}\n\nPlease contact support if this continues.`);
    } finally {
      setProcessing(false);
    }
  }

  async function handleReactivateSubscription() {
    if (!subscriptionInfo) return;

    setProcessing(true);
    try {
      const success = await reactivateSubscription(orgId);
      if (success) {
        await loadSubscription();
        alert('Subscription reactivated successfully! Your subscription will continue as normal.');
      } else {
        alert('Failed to reactivate subscription. Please try again or contact support.');
      }
    } catch (error) {
      console.error('Error reactivating subscription:', error);
      alert('Failed to reactivate subscription. Please try again or contact support.');
    } finally {
      setProcessing(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-gray-500">Loading subscription...</div>
      </div>
    );
  }

  if (!subscriptionInfo) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Subscription</h3>
          <p className="text-gray-600 mb-4">Start your free trial to access all features</p>
          <button
            onClick={() => navigate('/subscription')}
            className="bg-blue-500 text-white px-6 py-2 rounded-lg hover:bg-blue-600"
          >
            Start Free Trial
          </button>
        </div>
      </div>
    );
  }

  const { subscription, plan, isTrialing, willCancelAtPeriodEnd, daysUntilRenewal } = subscriptionInfo;
  const isLifetime = plan.slug === 'lifetime';
  const isPro = plan.slug === 'pro';
  const isLegacy = ['free', 'starter', 'professional', 'enterprise'].includes(plan.slug);

  console.log('[SubscriptionManager] Render state:', {
    planSlug: plan.slug,
    planPriceMonthly: plan.price_monthly,
    willCancelAtPeriodEnd,
    showCancelButton: !willCancelAtPeriodEnd && plan.price_monthly > 0
  });

  if (isLifetime) {
    return (
      <div className="bg-gradient-to-br from-yellow-50 to-orange-50 rounded-lg shadow-xl border-2 border-yellow-400">
        <div className="p-6 border-b border-yellow-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-yellow-500 rounded-full flex items-center justify-center">
              <Crown className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Lifetime Access</h2>
              <p className="text-gray-700">Unlimited forever</p>
            </div>
          </div>
        </div>
        <div className="p-6">
          <p className="text-gray-800 mb-4">
            You have lifetime access to all features with no expiration and no billing.
          </p>
          <div className="bg-white rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-3">Your Benefits</h3>
            <ul className="space-y-2">
              <li className="flex items-center text-sm text-gray-700">
                <Check className="w-4 h-4 text-yellow-500 mr-2" />
                All features unlocked forever
              </li>
              <li className="flex items-center text-sm text-gray-700">
                <Check className="w-4 h-4 text-yellow-500 mr-2" />
                No billing, ever
              </li>
              <li className="flex items-center text-sm text-gray-700">
                <Check className="w-4 h-4 text-yellow-500 mr-2" />
                Priority support
              </li>
              <li className="flex items-center text-sm text-gray-700">
                <Check className="w-4 h-4 text-yellow-500 mr-2" />
                Early access to new features
              </li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl font-bold text-gray-900">{plan.name} Plan</h2>
              {isPro && (
                <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm font-semibold">
                  <Sparkles className="w-4 h-4" />
                  Active
                </span>
              )}
              {isLegacy && (
                <span className="inline-flex items-center bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm font-semibold">
                  Legacy Plan
                </span>
              )}
            </div>
            <p className="text-gray-600">{plan.description}</p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-gray-900">
              {formatPrice(subscription.billing_cycle === 'monthly' ? plan.price_monthly : plan.price_yearly)}
            </div>
            <div className="text-gray-600">/{subscription.billing_cycle === 'monthly' ? 'month' : 'year'}</div>
          </div>
        </div>
      </div>

      {isTrialing && (
        <div className="bg-blue-50 border-l-4 border-blue-500 p-4 m-6">
          <div className="flex">
            <Sparkles className="w-5 h-5 text-blue-500 mr-3 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-blue-900">Free Trial Active</h3>
              <p className="text-sm text-blue-700">
                Your 1-month free trial ends on {new Date(subscription.trial_end!).toLocaleDateString()}.
                You will be charged {formatPrice(plan.price_monthly)} after the trial ends.
              </p>
            </div>
          </div>
        </div>
      )}

      {willCancelAtPeriodEnd && (
        <div className="bg-orange-50 border-l-4 border-orange-500 p-4 m-6">
          <div className="flex">
            <AlertCircle className="w-5 h-5 text-orange-500 mr-3" />
            <div className="flex-grow">
              <h3 className="text-sm font-semibold text-orange-900">Subscription Ending</h3>
              <p className="text-sm text-orange-700">
                Your subscription will end on {new Date(subscription.current_period_end).toLocaleDateString()}
              </p>
            </div>
            <button
              onClick={handleReactivateSubscription}
              disabled={processing}
              className="bg-orange-500 text-white px-4 py-2 rounded hover:bg-orange-600 text-sm disabled:opacity-50"
            >
              Reactivate
            </button>
          </div>
        </div>
      )}

      {isLegacy && (
        <div className="bg-green-50 border-l-4 border-green-500 p-4 m-6">
          <div className="flex">
            <AlertCircle className="w-5 h-5 text-green-500 mr-3" />
            <div>
              <h3 className="text-sm font-semibold text-green-900">Grandfathered Plan</h3>
              <p className="text-sm text-green-700">
                You are on a legacy plan. Upgrade to our new Pro plan for unlimited access to all features at {formatPrice(39.99)}/month.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between py-3 border-b border-gray-200">
          <div className="flex items-center text-gray-700">
            <CreditCard className="w-5 h-5 mr-3" />
            <span>Billing Cycle</span>
          </div>
          <span className="font-semibold text-gray-900 capitalize">{subscription.billing_cycle}</span>
        </div>

        <div className="flex items-center justify-between py-3 border-b border-gray-200">
          <div className="flex items-center text-gray-700">
            <Calendar className="w-5 h-5 mr-3" />
            <span>Next Billing Date</span>
          </div>
          <span className="font-semibold text-gray-900">
            {new Date(subscription.current_period_end).toLocaleDateString()}
            <span className="text-sm text-gray-500 ml-2">({daysUntilRenewal} days)</span>
          </span>
        </div>

        <div className="pt-4">
          <h3 className="font-semibold text-gray-900 mb-3">Plan Features</h3>
          <ul className="space-y-2">
            {plan.features.map((feature, index) => (
              <li key={index} className="flex items-start text-sm">
                <Check className="w-4 h-4 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
                <span className="text-gray-700">{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="p-6 bg-gray-50 border-t border-gray-200">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          {!willCancelAtPeriodEnd && plan.price_monthly > 0 && (
            <button
              onClick={() => {
                console.log('[SubscriptionManager] Cancel button clicked!');
                handleCancelSubscription();
              }}
              disabled={processing}
              className="text-red-600 hover:text-red-700 font-semibold disabled:opacity-50 py-2"
            >
              Cancel My Subscription
            </button>
          )}

          {isLegacy && (
            <button
              onClick={onUpgrade}
              className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-6 py-3 rounded-lg hover:from-blue-600 hover:to-blue-700 flex items-center justify-center font-semibold"
            >
              Upgrade to Pro Plan
              <ArrowUpRight className="w-4 h-4 ml-2" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
