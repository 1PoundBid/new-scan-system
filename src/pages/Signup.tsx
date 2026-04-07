import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';
import SignupForm from '../components/auth/SignupForm';
import { TRIAL_DAYS, SUBSCRIPTION_CONFIG } from '../config/constants';

export default function Signup() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { organization, loading } = useOrganization();
  const selectedPlan = 'pro';
  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);

  useEffect(() => {
    // Do NOT redirect to dashboard from signup page
    // User will be redirected to Stripe checkout by SignupForm
    // After Stripe checkout completes, they'll be redirected back to dashboard
    // This prevents premature redirects before payment is completed
  }, [user, organization, loading, navigate, isProcessingCheckout]);

  const currentPlan = {
    name: 'Pro',
    price: `£${SUBSCRIPTION_CONFIG.PRO_PLAN_PRICE_GBP}/month`,
    description: `${TRIAL_DAYS}-day free trial, then £${SUBSCRIPTION_CONFIG.PRO_PLAN_PRICE_GBP}/month`,
    trial: true
  };

  return (
    <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img
            src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png"
            alt="Whatnot Scanning System"
            className="h-24 w-auto mx-auto mb-4"
          />
          <h1 className="text-heading-2 text-gray-900">
            Whatnot Scanning System
          </h1>
          <div className="mt-4 bg-white rounded-lg shadow-md p-4 border-2 border-blue-200">
            <div className="text-sm text-gray-600 mb-1">Plan:</div>
            <div className="text-xl font-bold text-blue-600">{currentPlan.name}</div>
            <div className="text-lg text-gray-700">{currentPlan.price}</div>
            <div className="text-sm text-gray-500 mt-1">{currentPlan.description}</div>
          </div>
        </div>

        <SignupForm
          selectedPlan={selectedPlan}
          onSuccess={() => navigate('/dashboard')}
          onSwitchToLogin={() => navigate('/login')}
          onCheckoutStart={() => setIsProcessingCheckout(true)}
        />

        <div className="mt-6 text-center">
          <button
            onClick={() => navigate('/')}
            className="text-gray-600 hover:text-gray-800 text-sm"
          >
            Back to Home
          </button>
        </div>
      </div>
    </div>
  );
}
