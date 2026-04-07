import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';

interface SubscriptionPollingProps {
  onSubscriptionActive: () => void;
}

export default function SubscriptionPolling({ onSubscriptionActive }: SubscriptionPollingProps) {
  const navigate = useNavigate();
  const { organization } = useOrganization();
  const [status, setStatus] = useState<'polling' | 'success' | 'timeout'>('polling');
  const [pollingCount, setPollingCount] = useState(0);
  const maxPolls = 30; // 30 seconds total

  useEffect(() => {
    if (!organization?.id) return;

    console.log('[SubscriptionPolling] Starting to poll for subscription activation');

    const pollSubscription = async () => {
      try {
        const { data, error } = await supabase
          .from('organization_subscriptions')
          .select('*')
          .eq('org_id', organization.id)
          .maybeSingle();

        if (error) {
          console.error('Error polling subscription:', error);
          return;
        }

        if (data && ['active', 'trialing'].includes(data.status)) {
          console.log('[SubscriptionPolling] Subscription found with status:', data.status);
          // Clear the signup checkout pending flag since payment was successful
          sessionStorage.removeItem('signup_checkout_pending');
          console.log('[SubscriptionPolling] Cleared signup_checkout_pending flag');
          setStatus('success');
          setTimeout(() => {
            onSubscriptionActive();
          }, 1500);
        }
      } catch (error) {
        console.error('Exception polling subscription:', error);
      }
    };

    // Initial poll
    pollSubscription();

    // Set up polling interval
    const interval = setInterval(() => {
      setPollingCount(prev => {
        const newCount = prev + 1;

        if (newCount >= maxPolls) {
          clearInterval(interval);
          setStatus('timeout');
          // Clear the flag on timeout so user can try again
          sessionStorage.removeItem('signup_checkout_pending');
          console.log('[SubscriptionPolling] Timeout - cleared signup_checkout_pending flag');
          return newCount;
        }

        pollSubscription();
        return newCount;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [organization?.id, onSubscriptionActive]);

  if (status === 'success') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="flex items-center justify-center mb-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Subscription Activated!
          </h2>
          <p className="text-gray-600">
            Your trial has started. Redirecting to dashboard...
          </p>
        </div>
      </div>
    );
  }

  if (status === 'timeout') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="flex items-center justify-center mb-6">
            <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-yellow-600" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Taking Longer Than Expected
          </h2>
          <p className="text-gray-600 mb-6">
            Your payment is being processed. This can take a few moments. You can try refreshing the page or contact support if this persists.
          </p>
          <div className="space-y-3">
            <button
              onClick={() => window.location.reload()}
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-semibold"
            >
              Refresh Page
            </button>
            <button
              onClick={() => navigate('/complete-payment')}
              className="w-full bg-gray-200 text-gray-700 py-3 rounded-lg hover:bg-gray-300 transition-colors font-semibold"
            >
              Try Payment Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl p-8 max-w-md w-full text-center">
        <div className="flex items-center justify-center mb-6">
          <Loader2 className="w-16 h-16 text-blue-600 animate-spin" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">
          Setting Up Your Account
        </h2>
        <p className="text-gray-600 mb-4">
          Please wait while we activate your subscription...
        </p>
        <div className="text-sm text-gray-500">
          This usually takes just a few seconds
        </div>
        <div className="mt-4">
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-1000"
              style={{ width: `${(pollingCount / maxPolls) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
