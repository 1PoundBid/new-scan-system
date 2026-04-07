import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';
import { supabase } from '../lib/supabase';
import { Settings, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

export default function DiagnosticTool() {
  const { user, session } = useAuth();
  const { organization, membership } = useOrganization();
  const [diagnostics, setDiagnostics] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const runDiagnostics = async () => {
    setLoading(true);
    const results: any = {
      timestamp: new Date().toISOString(),
      checks: [],
    };

    // Check 1: Session Storage Flag
    const flag = sessionStorage.getItem('signup_checkout_pending');
    results.checks.push({
      name: 'Session Storage Flag',
      status: flag === null ? 'pass' : 'warning',
      value: flag || 'null (cleared)',
      message: flag ? 'Flag is set - signup may be in progress' : 'Flag cleared - normal state',
    });

    // Check 2: User Authentication
    results.checks.push({
      name: 'User Authentication',
      status: user ? 'pass' : 'fail',
      value: user?.email || 'Not authenticated',
      message: user ? 'User is authenticated' : 'No user session',
    });

    // Check 3: Session Valid
    results.checks.push({
      name: 'Session Validity',
      status: session ? 'pass' : 'fail',
      value: session ? `Expires: ${new Date(session.expires_at! * 1000).toLocaleString()}` : 'No session',
      message: session ? 'Valid session exists' : 'No active session',
    });

    // Check 4: Organization
    results.checks.push({
      name: 'Organization',
      status: organization ? 'pass' : 'fail',
      value: organization?.name || 'None',
      message: organization ? `Org ID: ${organization.id}` : 'No organization found',
    });

    // Check 5: Membership
    results.checks.push({
      name: 'Organization Membership',
      status: membership ? 'pass' : 'fail',
      value: membership?.role || 'None',
      message: membership ? `Role: ${membership.role}` : 'No membership found',
    });

    // Check 6: Subscription Status
    if (organization?.id) {
      try {
        const { data: sub, error } = await supabase
          .from('organization_subscriptions')
          .select('*')
          .eq('org_id', organization.id)
          .maybeSingle();

        results.checks.push({
          name: 'Subscription',
          status: sub ? (sub.status === 'active' || sub.status === 'trialing' ? 'pass' : 'warning') : 'fail',
          value: sub?.status || 'None',
          message: sub ? `Status: ${sub.status}, Plan: ${sub.plan_id}` : 'No subscription found',
        });
      } catch (err: any) {
        results.checks.push({
          name: 'Subscription',
          status: 'fail',
          value: 'Error',
          message: err.message,
        });
      }
    }

    // Check 7: Stripe Configuration (from test endpoint)
    try {
      const { data: stripeTest } = await supabase.functions.invoke('test-stripe-config');
      results.checks.push({
        name: 'Stripe Configuration',
        status: stripeTest?.stripe_secret_key_set ? 'pass' : 'fail',
        value: stripeTest?.stripe_secret_key_set ? 'Configured' : 'Not configured',
        message: stripeTest?.stripe_secret_key_set ? 'Stripe API key is set' : 'STRIPE_SECRET_KEY is missing',
      });
    } catch (err: any) {
      results.checks.push({
        name: 'Stripe Configuration',
        status: 'fail',
        value: 'Error',
        message: 'Could not check Stripe config',
      });
    }

    // Check 8: Recent Orders (data exists)
    if (organization?.id) {
      try {
        const { data: orders, error } = await supabase
          .from('orders')
          .select('id')
          .eq('org_id', organization.id)
          .limit(1);

        results.checks.push({
          name: 'Orders Data',
          status: orders && orders.length > 0 ? 'pass' : 'warning',
          value: orders ? `${orders.length} orders found` : '0 orders',
          message: orders && orders.length > 0 ? 'Organization has data' : 'No orders uploaded yet',
        });
      } catch (err: any) {
        results.checks.push({
          name: 'Orders Data',
          status: 'fail',
          value: 'Error',
          message: err.message,
        });
      }
    }

    setDiagnostics(results);
    setLoading(false);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pass':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'fail':
        return <XCircle className="w-5 h-5 text-red-600" />;
      case 'warning':
        return <AlertCircle className="w-5 h-5 text-yellow-600" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pass':
        return 'bg-green-50 border-green-200';
      case 'fail':
        return 'bg-red-50 border-red-200';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-xl shadow-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <Settings className="w-8 h-8 text-blue-600" />
            <h1 className="text-3xl font-bold text-gray-900">System Diagnostics</h1>
          </div>

          <p className="text-gray-600 mb-6">
            Run diagnostics to check the current state of authentication, organization, and subscription.
          </p>

          <button
            onClick={runDiagnostics}
            disabled={loading}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:opacity-50"
          >
            {loading ? 'Running Diagnostics...' : 'Run Diagnostics'}
          </button>

          {diagnostics && (
            <div className="mt-8 space-y-4">
              <div className="text-sm text-gray-500">
                Last run: {new Date(diagnostics.timestamp).toLocaleString()}
              </div>

              {diagnostics.checks.map((check: any, index: number) => (
                <div
                  key={index}
                  className={`border rounded-lg p-4 ${getStatusColor(check.status)}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3 flex-1">
                      {getStatusIcon(check.status)}
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900">{check.name}</h3>
                        <p className="text-sm text-gray-700 mt-1">{check.message}</p>
                        <p className="text-xs text-gray-500 mt-1 font-mono">{check.value}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                <h3 className="font-semibold text-gray-900 mb-2">Quick Actions</h3>
                <div className="space-y-2">
                  <button
                    onClick={() => {
                      sessionStorage.removeItem('signup_checkout_pending');
                      alert('Signup checkout flag cleared');
                      runDiagnostics();
                    }}
                    className="text-sm text-blue-600 hover:text-blue-800"
                  >
                    Clear Signup Checkout Flag
                  </button>
                  <br />
                  <button
                    onClick={async () => {
                      await supabase.auth.signOut();
                      window.location.href = '/login';
                    }}
                    className="text-sm text-red-600 hover:text-red-800"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
