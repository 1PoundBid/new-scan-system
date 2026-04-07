import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { AlertCircle, CheckCircle, XCircle } from 'lucide-react';

export default function TestStripeConfig() {
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const testConfig = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const { data, error: funcError } = await supabase.functions.invoke('test-stripe-config', {
        body: {}
      });

      if (funcError) {
        setError(funcError.message);
      } else {
        setResult(data);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-xl shadow-xl p-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-6">
            Stripe Configuration Test
          </h1>

          <p className="text-gray-600 mb-6">
            This page tests whether your Stripe environment variables are properly configured in Supabase Edge Functions.
          </p>

          <button
            onClick={testConfig}
            disabled={loading}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Testing...' : 'Run Configuration Test'}
          </button>

          {error && (
            <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
              <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-red-900">Error</h3>
                <p className="text-red-800 text-sm">{error}</p>
              </div>
            </div>
          )}

          {result && (
            <div className="mt-6 space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">Configuration Status</h2>

              <div className="space-y-3">
                <ConfigItem
                  label="Stripe Secret Key"
                  value={result.stripe_secret_key_set}
                  details={`Length: ${result.stripe_secret_key_length}, Starts with: ${result.stripe_secret_key_starts_with}`}
                />

                <ConfigItem
                  label="Stripe Webhook Secret"
                  value={result.stripe_webhook_secret_set}
                />

                <ConfigItem
                  label="App URL"
                  value={result.app_url_set}
                  details={result.app_url_value}
                />

                <ConfigItem
                  label="Supabase URL"
                  value={result.supabase_url_set}
                />

                <ConfigItem
                  label="Supabase Service Key"
                  value={result.supabase_service_key_set}
                />
              </div>

              <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-2">Available Environment Variables</h3>
                <p className="text-sm text-gray-600 mb-2">
                  (Non-sensitive keys only)
                </p>
                <div className="text-xs font-mono text-gray-700">
                  {result.all_env_vars && result.all_env_vars.length > 0 ? (
                    <ul className="list-disc list-inside">
                      {result.all_env_vars.map((key: string) => (
                        <li key={key}>{key}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>No environment variables found</p>
                  )}
                </div>
              </div>

              {!result.stripe_secret_key_set && (
                <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-semibold text-yellow-900 mb-2">Action Required</h3>
                      <p className="text-yellow-800 text-sm mb-3">
                        Your Stripe secret key is not configured. You need to set it in Supabase Dashboard.
                      </p>
                      <div className="text-sm text-yellow-800 space-y-2">
                        <p className="font-semibold">Steps to fix:</p>
                        <ol className="list-decimal list-inside space-y-1 ml-2">
                          <li>Go to <a href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer" className="underline">Supabase Dashboard</a></li>
                          <li>Select your project</li>
                          <li>Navigate to: Settings → Edge Functions → Manage secrets</li>
                          <li>Add secret: <code className="bg-yellow-100 px-1 py-0.5 rounded">STRIPE_SECRET_KEY</code></li>
                          <li>Add secret: <code className="bg-yellow-100 px-1 py-0.5 rounded">STRIPE_WEBHOOK_SECRET</code></li>
                          <li>Add secret: <code className="bg-yellow-100 px-1 py-0.5 rounded">APP_URL</code></li>
                          <li>Click Save for each secret</li>
                          <li>Run this test again to verify</li>
                        </ol>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {result.stripe_secret_key_set && (
                <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-green-900">Configuration Looks Good!</h3>
                    <p className="text-green-800 text-sm">
                      All required Stripe environment variables are set. You should be able to create checkout sessions now.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="font-semibold text-blue-900 mb-2">Need Help?</h3>
            <p className="text-blue-800 text-sm mb-3">
              See the detailed setup guide: <code className="bg-blue-100 px-1 py-0.5 rounded">STRIPE_SETUP_GUIDE.md</code>
            </p>
            <p className="text-blue-800 text-sm">
              Your Stripe keys are in the <code className="bg-blue-100 px-1 py-0.5 rounded">.env</code> file in your project root.
              You need to copy them to Supabase Dashboard.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ConfigItemProps {
  label: string;
  value: boolean;
  details?: string;
}

function ConfigItem({ label, value, details }: ConfigItemProps) {
  return (
    <div className="flex items-start justify-between p-3 bg-gray-50 rounded-lg">
      <div className="flex-1">
        <p className="font-medium text-gray-900">{label}</p>
        {details && <p className="text-sm text-gray-600 mt-1">{details}</p>}
      </div>
      <div className="flex items-center gap-2">
        {value ? (
          <>
            <CheckCircle className="w-5 h-5 text-green-600" />
            <span className="text-sm font-semibold text-green-700">SET</span>
          </>
        ) : (
          <>
            <XCircle className="w-5 h-5 text-red-600" />
            <span className="text-sm font-semibold text-red-700">NOT SET</span>
          </>
        )}
      </div>
    </div>
  );
}
