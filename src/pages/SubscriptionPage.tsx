import { useState, useEffect } from 'react';
import { ArrowLeft, Crown, Zap, CreditCard } from 'lucide-react';
import { useOrganization } from '../contexts/OrganizationContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useAuth } from '../contexts/AuthContext';
import { SubscriptionManager } from '../components/SubscriptionManager';
import { PricingPlans } from '../components/PricingPlans';
import BillingManagement from '../components/BillingManagement';
import { createCheckoutSession } from '../utils/stripeHelpers';
import type { SubscriptionPlan } from '../lib/supabase';

interface SubscriptionPageProps {
  onBack?: () => void;
}

export default function SubscriptionPage({ onBack }: SubscriptionPageProps) {
  const { organization } = useOrganization();
  const { subscription, loading } = useSubscription();
  const { session } = useAuth();
  const [showPlans, setShowPlans] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'billing'>('overview');
  const [processingCheckout, setProcessingCheckout] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLifetime = subscription?.plan?.slug === 'lifetime';

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('success') === 'true') {
      setError(null);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (params.get('cancelled') === 'true') {
      setError('Checkout was cancelled');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleSelectPlan = async (plan: SubscriptionPlan) => {
    if (!organization || !session) return;

    if (plan.slug === 'lifetime') {
      setShowPlans(false);
      return;
    }

    try {
      setProcessingCheckout(true);
      setError(null);

      const result = await createCheckoutSession(
        {
          orgId: organization.id,
          planSlug: plan.slug,
          billingCycle: 'monthly',
        },
        session.access_token
      );

      window.location.href = result.url;
    } catch (err: any) {
      console.error('Error creating checkout session:', err);
      setError(err.message || 'Failed to start checkout process');
      setProcessingCheckout(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center py-12">
            <div className="text-gray-500">Loading subscription information...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <button
            onClick={onBack}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Dashboard
          </button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3">
                Subscription Management
                {isLifetime && (
                  <span className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-400 to-yellow-600 text-white rounded-full text-lg font-semibold shadow-lg">
                    <Crown className="w-5 h-5" />
                    Lifetime Access
                  </span>
                )}
              </h1>
              {organization && (
                <p className="text-gray-600 mt-2">{organization.name}</p>
              )}
            </div>
          </div>

          <div className="mt-6 border-b border-gray-200">
            <nav className="flex gap-4 sm:gap-6 overflow-x-auto">
              <button
                onClick={() => setActiveTab('overview')}
                className={`pb-3 px-1 border-b-2 font-medium transition-colors ${
                  activeTab === 'overview'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setActiveTab('billing')}
                className={`pb-3 px-1 border-b-2 font-medium transition-colors flex items-center gap-2 ${
                  activeTab === 'billing'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                Billing
              </button>
            </nav>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        {activeTab === 'overview' && (
          <>
            {isLifetime && (
              <div className="mb-8 bg-gradient-to-r from-yellow-50 to-orange-50 border-2 border-yellow-300 rounded-xl p-6 shadow-lg">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-yellow-500 rounded-full flex items-center justify-center flex-shrink-0">
                    <Crown className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1">
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">
                      You Have Lifetime Access
                    </h2>
                    <p className="text-gray-700 mb-4">
                      Congratulations! Your account has unlimited access to all features forever. No billing, no limits, no expiration.
                    </p>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="bg-white rounded-lg p-3 shadow-sm">
                        <div className="text-xs text-gray-600 mb-1">Orders</div>
                        <div className="text-lg font-bold text-yellow-600">Unlimited</div>
                      </div>
                      <div className="bg-white rounded-lg p-3 shadow-sm">
                        <div className="text-xs text-gray-600 mb-1">Users</div>
                        <div className="text-lg font-bold text-yellow-600">Unlimited</div>
                      </div>
                      <div className="bg-white rounded-lg p-3 shadow-sm">
                        <div className="text-xs text-gray-600 mb-1">Storage</div>
                        <div className="text-lg font-bold text-yellow-600">Unlimited</div>
                      </div>
                      <div className="bg-white rounded-lg p-3 shadow-sm">
                        <div className="text-xs text-gray-600 mb-1">Support</div>
                        <div className="text-lg font-bold text-yellow-600">Priority</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              <div className="lg:col-span-2">
                {organization && !showPlans && (
                  <SubscriptionManager
                    orgId={organization.id}
                    onUpgrade={() => setShowPlans(true)}
                  />
                )}

                {showPlans && (
                  <div className="bg-white rounded-lg shadow p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h2 className="text-2xl font-bold text-gray-900">Available Plans</h2>
                      {!isLifetime && (
                        <button
                          onClick={() => setShowPlans(false)}
                          className="text-gray-600 hover:text-gray-900"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    {processingCheckout ? (
                      <div className="text-center py-12">
                        <div className="text-gray-600">Redirecting to checkout...</div>
                      </div>
                    ) : (
                      <PricingPlans
                        currentPlanSlug={subscription?.plan?.slug}
                        onSelectPlan={handleSelectPlan}
                      />
                    )}
                  </div>
                )}
              </div>

              <div className="lg:col-span-1">
                {isLifetime && (
                  <div className="mt-6 bg-white rounded-lg shadow p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <Zap className="w-6 h-6 text-yellow-500" />
                      <h3 className="text-lg font-bold text-gray-900">VIP Benefits</h3>
                    </div>
                    <ul className="space-y-3">
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Crown className="w-4 h-4 text-yellow-500 flex-shrink-0 mt-0.5" />
                        <span>Priority customer support</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Crown className="w-4 h-4 text-yellow-500 flex-shrink-0 mt-0.5" />
                        <span>Early access to new features</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Crown className="w-4 h-4 text-yellow-500 flex-shrink-0 mt-0.5" />
                        <span>Unlimited everything forever</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Crown className="w-4 h-4 text-yellow-500 flex-shrink-0 mt-0.5" />
                        <span>Lifetime free updates</span>
                      </li>
                      <li className="flex items-start gap-2 text-sm text-gray-700">
                        <Crown className="w-4 h-4 text-yellow-500 flex-shrink-0 mt-0.5" />
                        <span>No billing, ever</span>
                      </li>
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {!isLifetime && (
              <div className="bg-gradient-to-br from-blue-50 to-slate-50 border-2 border-blue-200 rounded-xl p-8 text-center">
                <h3 className="text-2xl font-bold text-gray-900 mb-3">
                  Simple, Powerful, Affordable
                </h3>
                <p className="text-gray-600 mb-4 text-lg">
                  Our Pro plan at £39.99/month includes everything you need. Start with 14 days free and cancel anytime.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-3xl mx-auto">
                  <div className="bg-white rounded-lg p-4 shadow-sm">
                    <div className="text-3xl font-bold text-blue-600 mb-1">14 Days</div>
                    <div className="text-sm text-gray-600">Free trial</div>
                  </div>
                  <div className="bg-white rounded-lg p-4 shadow-sm">
                    <div className="text-3xl font-bold text-blue-600 mb-1">£39.99</div>
                    <div className="text-sm text-gray-600">Per month after</div>
                  </div>
                  <div className="bg-white rounded-lg p-4 shadow-sm">
                    <div className="text-3xl font-bold text-blue-600 mb-1">11+</div>
                    <div className="text-sm text-gray-600">Features included</div>
                  </div>
                </div>
                <p className="text-gray-500 mt-4">
                  Questions? <a href="mailto:support@example.com" className="text-blue-500 hover:underline font-semibold">Contact us</a>
                </p>
              </div>
            )}
          </>
        )}

        {activeTab === 'billing' && (
          <BillingManagement />
        )}
      </div>
    </div>
  );
}
