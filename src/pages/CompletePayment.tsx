import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, AlertCircle, Loader2, Settings } from 'lucide-react';
import { useOrganization } from '../contexts/OrganizationContext';
import { supabase } from '../lib/supabase';

export default function CompletePayment() {
  const navigate = useNavigate();
  const { organization } = useOrganization();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagnostics, setDiagnostics] = useState<any>(null);

  // Clear any pending signup checkout flags when user manually navigates here
  useEffect(() => {
    const signupPending = sessionStorage.getItem('signup_checkout_pending');
    if (signupPending === 'true') {
      console.log('[CompletePayment] Clearing stale signup_checkout_pending flag');
      sessionStorage.removeItem('signup_checkout_pending');
    }
  }, []);

  const handleTestConfiguration = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('test-stripe-config');
      if (error) {
        setDiagnostics({ error: error.message });
      } else {
        setDiagnostics(data);
      }
      setShowDiagnostics(true);
    } catch (err: any) {
      setDiagnostics({ error: err.message });
      setShowDiagnostics(true);
    } finally {
      setLoading(false);
    }
  };

  const handleCompletePayment = async () => {
    if (!organization?.id) {
      setError('Organization not found. Please try logging out and back in.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      console.log('Calling stripe-checkout edge function with org_id:', organization.id);

      // Get the current session token
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setError('No active session. Please log in again.');
        setLoading(false);
        return;
      }

      // Use fetch directly to get the actual error response body
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      // Get the current app URL for redirects
      const appUrl = window.location.origin;
      const successUrl = `${appUrl}/dashboard?checkout=success`;
      const cancelUrl = `${appUrl}/signup?checkout=cancelled`;

      console.log('Using redirect URLs:', { successUrl, cancelUrl });

      const response = await fetch(`${supabaseUrl}/functions/v1/stripe-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
          'apikey': supabaseAnonKey,
        },
        body: JSON.stringify({
          org_id: organization.id,
          plan_slug: 'pro',
          trial_days: 14,
          success_url: successUrl,
          cancel_url: cancelUrl
        })
      });

      const responseData = await response.json();
      console.log('Edge function response:', { status: response.status, data: responseData });

      if (!response.ok) {
        // Extract the actual error message from the edge function
        const errorMessage = responseData.error || responseData.message || 'Unknown error';
        console.error('Edge function error:', errorMessage);
        setError(errorMessage);
        setLoading(false);
        return;
      }

      if (responseData?.checkout_url) {
        console.log('Redirecting to Stripe checkout:', responseData.checkout_url);
        window.location.href = responseData.checkout_url;
      } else {
        console.error('No checkout URL in response:', responseData);
        setError('Failed to get checkout URL. The edge function did not return a valid checkout URL.');
        setLoading(false);
      }
    } catch (err: any) {
      console.error('Checkout error:', err);
      setError(`An unexpected error occurred: ${err.message || 'Please try again.'}`);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl p-8 max-w-md w-full">
        <div className="flex items-center justify-center mb-6">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
            <CreditCard className="w-8 h-8 text-blue-600" />
          </div>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 text-center mb-4">
          Start Your Free Trial
        </h1>

        <p className="text-gray-600 text-center mb-6">
          Enter your payment details to start your 14-day free trial. You won't be charged until the trial ends.
        </p>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <h3 className="font-semibold text-blue-900 mb-2">What happens next:</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>• Start using all features immediately</li>
            <li>• 14 days free - no charge today</li>
            <li>• £39.99/month after trial ends</li>
            <li>• Cancel anytime during trial - no charge</li>
          </ul>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        <button
          onClick={handleCompletePayment}
          disabled={loading}
          className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Redirecting to payment...
            </>
          ) : (
            <>
              <CreditCard className="w-5 h-5" />
              Start Free Trial
            </>
          )}
        </button>

        <div className="mt-6 space-y-3">
          <button
            onClick={handleTestConfiguration}
            disabled={loading}
            className="w-full text-sm text-blue-600 hover:text-blue-800 flex items-center justify-center gap-2 py-2"
          >
            <Settings className="w-4 h-4" />
            Test Stripe Configuration
          </button>

          {showDiagnostics && diagnostics && (
            <div className="p-4 bg-gray-50 rounded-lg text-left">
              <h3 className="font-semibold text-gray-900 mb-2 text-sm">Configuration Status:</h3>
              <pre className="text-xs text-gray-700 overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(diagnostics, null, 2)}
              </pre>
              {!diagnostics.stripe_secret_key_set && (
                <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded">
                  <p className="text-xs text-red-800 font-semibold">
                    ❌ STRIPE_SECRET_KEY is NOT set in Supabase Edge Functions!
                  </p>
                  <p className="text-xs text-red-700 mt-1">
                    Go to Supabase Dashboard → Settings → Edge Functions → Manage secrets
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="text-center pt-3 border-t">
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                navigate('/login');
              }}
              className="text-gray-600 hover:text-gray-800 text-sm"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
