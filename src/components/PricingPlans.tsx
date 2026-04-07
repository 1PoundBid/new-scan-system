import React, { useEffect, useState } from 'react';
import { Check, Zap, ArrowRight, Sparkles } from 'lucide-react';
import type { SubscriptionPlan } from '../lib/supabase';
import { getAllPlans, formatPrice } from '../utils/subscriptionHelpers';

interface PricingPlansProps {
  currentPlanSlug?: string;
  onSelectPlan?: (plan: SubscriptionPlan) => void;
  showCompact?: boolean;
}

export function PricingPlans({ currentPlanSlug, onSelectPlan, showCompact = false }: PricingPlansProps) {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [proPlan, setProPlan] = useState<SubscriptionPlan | null>(null);

  useEffect(() => {
    loadPlans();
  }, []);

  async function loadPlans() {
    try {
      const data = await getAllPlans();
      setPlans(data);
      const pro = data.find(p => p.slug === 'pro');
      if (pro) setProPlan(pro);
    } catch (error) {
      console.error('Error loading plans:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="text-gray-500">Loading pricing...</div>
      </div>
    );
  }

  if (!proPlan) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="text-gray-500">Pricing information unavailable</div>
      </div>
    );
  }

  const isCurrentPlan = proPlan.slug === currentPlanSlug;
  const isLifetime = currentPlanSlug === 'lifetime';

  if (showCompact) {
    return (
      <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-8 text-white shadow-xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-2xl font-bold">Pro Plan</h3>
            <p className="text-blue-100 text-sm">Everything you need to scale</p>
          </div>
        </div>

        <div className="mb-6">
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-bold">{formatPrice(proPlan.price_monthly)}</span>
            <span className="text-blue-100 text-lg">/month</span>
          </div>
          <div className="mt-2 inline-flex items-center gap-2 bg-white/20 px-3 py-1 rounded-full">
            <Sparkles className="w-4 h-4" />
            <span className="text-sm font-semibold">14-Day Free Trial</span>
          </div>
        </div>

        <button
          onClick={() => onSelectPlan?.(proPlan)}
          disabled={isCurrentPlan || isLifetime}
          className={`w-full py-4 px-6 rounded-lg font-semibold text-lg transition-all flex items-center justify-center gap-2 ${
            isCurrentPlan || isLifetime
              ? 'bg-white/20 cursor-not-allowed'
              : 'bg-white text-blue-600 hover:bg-blue-50 shadow-lg hover:shadow-xl'
          }`}
        >
          {isLifetime ? 'Lifetime Active' : isCurrentPlan ? 'Current Plan' : 'Start Free Trial - Card Required'}
          {!isCurrentPlan && !isLifetime && <ArrowRight className="w-5 h-5" />}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      <div className="text-center mb-12">
        <h2 className="text-4xl font-bold text-gray-900 mb-4">Simple, Transparent Pricing</h2>
        <p className="text-xl text-gray-600 mb-2">One plan with everything included</p>
        <p className="text-lg text-blue-600 font-semibold">Start with 14 days free, cancel anytime</p>
      </div>

      <div className="max-w-4xl mx-auto">
        <div className="relative bg-white rounded-2xl shadow-2xl border-2 border-blue-500 overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-blue-500 via-blue-600 to-blue-500"></div>

          <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-6 py-2 rounded-full text-sm font-bold shadow-lg">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>MOST POPULAR</span>
            </div>
          </div>

          <div className="p-8 sm:p-12">
            <div className="flex flex-col sm:flex-row items-center justify-between mb-8 gap-6">
              <div className="text-center sm:text-left">
                <div className="flex items-center gap-3 justify-center sm:justify-start mb-2">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center">
                    <Zap className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-3xl font-bold text-gray-900">Pro Plan</h3>
                </div>
                <p className="text-gray-600 text-lg">{proPlan.description}</p>
              </div>

              <div className="text-center sm:text-right bg-gradient-to-br from-blue-50 to-blue-100 px-8 py-6 rounded-xl">
                <div className="flex items-baseline justify-center sm:justify-end gap-2">
                  <span className="text-5xl font-bold text-gray-900">
                    {formatPrice(proPlan.price_monthly)}
                  </span>
                  <span className="text-gray-600 text-xl">/month</span>
                </div>
                <div className="mt-3 inline-flex items-center gap-2 bg-blue-500 text-white px-4 py-2 rounded-full">
                  <Sparkles className="w-5 h-5" />
                  <span className="font-semibold">14-Day Free Trial</span>
                </div>
              </div>
            </div>

            <div className="mb-8">
              <h4 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <Check className="w-6 h-6 text-blue-500" />
                Everything Included
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {proPlan.features.map((feature, index) => (
                  <div key={index} className="flex items-start gap-3 bg-gray-50 rounded-lg p-4">
                    <div className="flex-shrink-0 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center mt-0.5">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-gray-800 font-medium">{feature}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-br from-blue-50 to-slate-50 rounded-xl p-6 mb-8">
              <h4 className="font-bold text-gray-900 mb-3 text-lg">What You Get:</h4>
              <ul className="space-y-2 text-gray-700">
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-blue-500 flex-shrink-0" />
                  <span>Unlimited orders and scans per month</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-blue-500 flex-shrink-0" />
                  <span>Unlimited team members</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-blue-500 flex-shrink-0" />
                  <span>Unlimited data retention</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-blue-500 flex-shrink-0" />
                  <span>Priority email support</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-blue-500 flex-shrink-0" />
                  <span>Regular feature updates</span>
                </li>
              </ul>
            </div>

            <button
              onClick={() => onSelectPlan?.(proPlan)}
              disabled={isCurrentPlan || isLifetime}
              className={`w-full py-5 px-8 rounded-xl font-bold text-xl transition-all shadow-lg flex items-center justify-center gap-3 ${
                isCurrentPlan || isLifetime
                  ? 'bg-gray-100 text-gray-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:from-blue-600 hover:to-blue-700 hover:shadow-xl transform hover:scale-[1.02]'
              }`}
            >
              {isLifetime
                ? 'Lifetime Plan Active'
                : isCurrentPlan
                ? 'Current Plan'
                : 'Start Your Free Trial'}
              {!isCurrentPlan && !isLifetime && <ArrowRight className="w-6 h-6" />}
            </button>

            <p className="text-center text-gray-500 mt-4 text-sm">
              Credit card required • First month free • Then £39.99/month • Cancel anytime
            </p>
          </div>
        </div>
      </div>

      <div className="mt-12 text-center max-w-3xl mx-auto">
        <div className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl p-8 border border-blue-200">
          <h3 className="text-2xl font-bold text-gray-900 mb-3">Why choose our Pro plan?</h3>
          <p className="text-gray-700 mb-6 text-lg">
            Get started immediately with full access to all features. No hidden fees, no surprises,
            just powerful scanning and inventory management tools at a fair price.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-4xl font-bold text-blue-600 mb-2">14 Days</div>
              <div className="text-gray-600">Free trial period</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-blue-600 mb-2">14+</div>
              <div className="text-gray-600">Premium features</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-blue-600 mb-2">∞</div>
              <div className="text-gray-600">Unlimited usage</div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 text-center">
        <p className="text-gray-600">
          Questions? <a href="mailto:hello@scan2tray.com" className="text-blue-500 hover:underline font-semibold">Contact us</a>
        </p>
      </div>
    </div>
  );
}
