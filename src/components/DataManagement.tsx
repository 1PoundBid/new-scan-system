import { useState } from 'react';
import { Download, Trash2, AlertCircle, Shield, FileText, CheckCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';

export default function DataManagement() {
  const { user } = useAuth();
  const { organization } = useOrganization();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const exportUserData = async () => {
    if (!user || !organization) return;

    setExporting(true);
    setMessage(null);

    try {
      const userData = {
        exported_at: new Date().toISOString(),
        user: {
          id: user.id,
          email: user.email,
          created_at: user.created_at,
        },
        organization: {},
        orders: [],
        items: [],
        boxes: [],
        warehouse_locations: [],
        subscriptions: [],
        usage_tracking: [],
      };

      const { data: orgData } = await supabase
        .from('organizations')
        .select('*')
        .eq('id', organization.id)
        .single();

      userData.organization = orgData || {};

      const { data: orders } = await supabase
        .from('orders')
        .select('*')
        .eq('org_id', organization.id);

      userData.orders = orders || [];

      const { data: items } = await supabase
        .from('items')
        .select('*')
        .in('order_id', (orders || []).map(o => o.id));

      userData.items = items || [];

      const { data: boxes } = await supabase
        .from('boxes')
        .select('*')
        .eq('org_id', organization.id);

      userData.boxes = boxes || [];

      const { data: locations } = await supabase
        .from('warehouse_locations')
        .select('*')
        .eq('org_id', organization.id);

      userData.warehouse_locations = locations || [];

      const { data: subscriptions } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('org_id', organization.id);

      userData.subscriptions = subscriptions || [];

      const { data: usage } = await supabase
        .from('usage_tracking')
        .select('*')
        .eq('org_id', organization.id);

      userData.usage_tracking = usage || [];

      const jsonString = JSON.stringify(userData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `scan2tray-data-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setMessage({ type: 'success', text: 'Your data has been exported successfully.' });
    } catch (error) {
      console.error('Export error:', error);
      setMessage({ type: 'error', text: 'Failed to export data. Please try again.' });
    } finally {
      setExporting(false);
    }
  };

  const deleteUserData = async () => {
    if (!user || !organization) return;
    if (deleteConfirmText !== 'DELETE MY DATA') {
      setMessage({ type: 'error', text: 'Please type "DELETE MY DATA" to confirm.' });
      return;
    }

    setDeleting(true);
    setMessage(null);

    try {
      // First, use the Edge Function to clear orders, items, boxes, etc.
      console.log('[Delete] Clearing operational data for org:', organization.id, organization.name);

      // Get a fresh, valid session token
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        console.error('[Delete] Session error:', sessionError);
        throw new Error('Authentication error. Please log out and log back in.');
      }

      // Check if token is about to expire and refresh if needed
      const expiresAt = session.expires_at;
      const now = Math.floor(Date.now() / 1000);
      const timeUntilExpiry = expiresAt ? expiresAt - now : 0;

      let validSession = session;

      if (timeUntilExpiry < 300) {
        console.log('[Delete] Session expiring soon, refreshing...');
        const { data: { session: refreshedSession }, error: refreshError } = await supabase.auth.refreshSession();

        if (refreshError || !refreshedSession) {
          console.error('[Delete] Token refresh failed:', refreshError);
          throw new Error('Session expired. Please log out and log back in.');
        }

        validSession = refreshedSession;
        console.log('[Delete] Token refreshed successfully');
      }

      console.log('[Delete] Using valid token, expires in:', timeUntilExpiry, 'seconds');

      const clearResponse = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/clear-all-orders`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${validSession.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!clearResponse.ok) {
        const errorData = await clearResponse.json().catch(() => ({ error: 'Unknown error' }));
        console.error('[Delete] Failed to clear operational data:', errorData);

        // If it's an auth error, provide specific guidance
        if (clearResponse.status === 401) {
          throw new Error('Authentication failed. Your session may have expired. Please log out and log back in, then try again.');
        }

        throw new Error(`Failed to clear data: ${errorData.error || 'Unknown error'}`);
      }

      const clearResult = await clearResponse.json();
      console.log('[Delete] Cleared operational data:', clearResult);

      // Now delete other org-specific data using direct queries
      await supabase
        .from('usage_tracking')
        .delete()
        .eq('org_id', organization.id);

      await supabase
        .from('whatnot_messages')
        .delete()
        .eq('org_id', organization.id);

      await supabase
        .from('broadcast_messages')
        .delete()
        .eq('org_id', organization.id);

      await supabase
        .from('product_listings')
        .delete()
        .eq('org_id', organization.id);

      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('stripe_subscription_id')
        .eq('org_id', organization.id)
        .single();

      if (subscription?.stripe_subscription_id) {
        setMessage({
          type: 'error',
          text: 'Please cancel your subscription before deleting your data. Visit the subscription page to cancel.'
        });
        setDeleting(false);
        return;
      }

      await supabase
        .from('organization_members')
        .delete()
        .eq('org_id', organization.id);

      await supabase
        .from('organizations')
        .delete()
        .eq('id', organization.id);

      await supabase.auth.signOut();

      setMessage({ type: 'success', text: 'Your data has been deleted. You will be logged out.' });

      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    } catch (error) {
      console.error('Delete error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete data. Please contact support.';
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
      setDeleteConfirmText('');
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-lg shadow-sm p-8">
        <div className="flex items-center gap-3 mb-6">
          <Shield className="w-8 h-8 text-blue-600" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Data Management</h2>
            <p className="text-sm text-gray-600">Manage your personal data and privacy rights</p>
          </div>
        </div>

        {message && (
          <div className={`mb-6 p-4 rounded-lg flex items-start gap-3 ${
            message.type === 'success' ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
          }`}>
            {message.type === 'success' ? (
              <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            )}
            <p className={message.type === 'success' ? 'text-green-800' : 'text-red-800'}>
              {message.text}
            </p>
          </div>
        )}

        <div className="space-y-6">
          <div className="border border-gray-200 rounded-lg p-6">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0">
                <Download className="w-6 h-6 text-blue-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Export Your Data (GDPR Right to Data Portability)
                </h3>
                <p className="text-gray-700 mb-4">
                  Download a complete copy of all your personal data in JSON format. This includes your account
                  information, orders, items, boxes, warehouse locations, and usage history.
                </p>
                <button
                  onClick={exportUserData}
                  disabled={exporting}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  {exporting ? 'Exporting...' : 'Export My Data'}
                </button>
              </div>
            </div>
          </div>

          <div className="border border-red-200 rounded-lg p-6 bg-red-50">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Delete Your Data (GDPR Right to Erasure)
                </h3>
                <p className="text-gray-700 mb-4">
                  Permanently delete all your personal data from our systems. This action cannot be undone.
                  You must cancel your subscription before deleting your data.
                </p>

                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-yellow-800">
                      <p className="font-semibold mb-1">Warning: This will permanently delete:</p>
                      <ul className="list-disc pl-5 space-y-1">
                        <li>Your account and profile information</li>
                        <li>All orders, items, and inventory data</li>
                        <li>All boxes and warehouse locations</li>
                        <li>Usage history and analytics</li>
                        <li>All messages and communications</li>
                        <li>Your organization (if you're the owner)</li>
                      </ul>
                      <p className="mt-2 font-semibold">This action cannot be undone!</p>
                    </div>
                  </div>
                </div>

                {!showDeleteConfirm ? (
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-colors flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete My Data
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">
                        Type "DELETE MY DATA" to confirm:
                      </label>
                      <input
                        type="text"
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                        placeholder="DELETE MY DATA"
                      />
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={deleteUserData}
                        disabled={deleting || deleteConfirmText !== 'DELETE MY DATA'}
                        className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {deleting ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        onClick={() => {
                          setShowDeleteConfirm(false);
                          setDeleteConfirmText('');
                        }}
                        disabled={deleting}
                        className="px-6 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded-lg font-semibold transition-colors disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              Your Privacy Rights
            </h3>
            <div className="space-y-3 text-sm text-gray-700">
              <p>
                <strong>Right to Access:</strong> You can request access to your personal data at any time by
                exporting it above.
              </p>
              <p>
                <strong>Right to Rectification:</strong> You can update your personal information in your account
                settings.
              </p>
              <p>
                <strong>Right to Erasure:</strong> You can request deletion of your personal data using the button
                above.
              </p>
              <p>
                <strong>Right to Restriction:</strong> Contact us at hello@scan2tray.com to restrict processing
                of your data.
              </p>
              <p>
                <strong>Right to Object:</strong> You can object to processing of your data for marketing purposes
                in your email preferences.
              </p>
              <p>
                <strong>Right to Data Portability:</strong> Export your data in a machine-readable format above.
              </p>
              <p className="mt-4">
                For more information about your privacy rights, see our{' '}
                <a href="/privacy" className="text-blue-600 hover:text-blue-700 underline">
                  Privacy Policy
                </a>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
