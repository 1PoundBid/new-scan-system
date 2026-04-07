import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Shield, UserPlus, Trash2, AlertTriangle, Check, X } from 'lucide-react';

interface SuperAdmin {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  is_super_admin: boolean;
  last_login_at: string | null;
  created_at: string;
}

interface AuditLog {
  id: string;
  admin_user_id: string;
  action_type: string;
  target_user_id: string | null;
  details: any;
  created_at: string;
  admin_email?: string;
}

export default function SuperAdminManagement() {
  const [admins, setAdmins] = useState<SuperAdmin[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null);

  useEffect(() => {
    loadAdmins();
    loadAuditLogs();
  }, []);

  const loadAdmins = async () => {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('is_super_admin', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAdmins(data || []);
    } catch (err: any) {
      console.error('Error loading admins:', err);
      setError('Failed to load super admins');
    } finally {
      setLoading(false);
    }
  };

  const loadAuditLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('admin_audit_log')
        .select(`
          *,
          admin_email:admin_user_id(email)
        `)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setAuditLogs(data || []);
    } catch (err: any) {
      console.error('Error loading audit logs:', err);
    }
  };

  const grantSuperAdmin = async () => {
    setError(null);
    setSuccess(null);

    if (!newAdminEmail || !newAdminEmail.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    try {
      const { data: userData, error: userError } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('email', newAdminEmail)
        .maybeSingle();

      if (userError) throw userError;

      if (!userData) {
        setError('User not found. They must create an account first.');
        return;
      }

      if (userData.is_super_admin) {
        setError('This user is already a super admin');
        return;
      }

      const { error: updateError } = await supabase
        .from('user_profiles')
        .update({ is_super_admin: true })
        .eq('user_id', userData.user_id);

      if (updateError) throw updateError;

      setSuccess(`Successfully granted super admin access to ${newAdminEmail}`);
      setNewAdminEmail('');
      setShowAddForm(false);
      await loadAdmins();
      await loadAuditLogs();
    } catch (err: any) {
      console.error('Error granting super admin:', err);
      setError(err.message || 'Failed to grant super admin access');
    }
  };

  const revokeSuperAdmin = async (userId: string, email: string) => {
    setError(null);
    setSuccess(null);

    if (admins.length <= 1) {
      setError('Cannot revoke the last super admin');
      return;
    }

    try {
      const { error: updateError } = await supabase
        .from('user_profiles')
        .update({ is_super_admin: false })
        .eq('user_id', userId);

      if (updateError) throw updateError;

      setSuccess(`Successfully revoked super admin access from ${email}`);
      setConfirmRevoke(null);
      await loadAdmins();
      await loadAuditLogs();
    } catch (err: any) {
      console.error('Error revoking super admin:', err);
      setError(err.message || 'Failed to revoke super admin access');
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleString();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-medium text-red-900">Error</h3>
            <p className="text-sm text-red-700 mt-1">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="ml-auto text-red-600 hover:text-red-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
          <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-medium text-green-900">Success</h3>
            <p className="text-sm text-green-700 mt-1">{success}</p>
          </div>
          <button
            onClick={() => setSuccess(null)}
            className="ml-auto text-green-600 hover:text-green-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Shield className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-bold text-gray-900">Super Admin Management</h2>
          </div>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Add Super Admin
          </button>
        </div>

        {showAddForm && (
          <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <h3 className="font-medium text-gray-900 mb-3">Grant Super Admin Access</h3>
            <div className="flex gap-3">
              <input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="Enter user email address"
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                onKeyPress={(e) => e.key === 'Enter' && grantSuperAdmin()}
              />
              <button
                onClick={grantSuperAdmin}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Grant Access
              </button>
              <button
                onClick={() => {
                  setShowAddForm(false);
                  setNewAdminEmail('');
                }}
                className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
            </div>
            <p className="text-sm text-gray-600 mt-2">
              Note: The user must already have an account in the system.
            </p>
          </div>
        )}

        <div className="space-y-3">
          {admins.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No super admins found
            </div>
          ) : (
            admins.map((admin) => (
              <div
                key={admin.id}
                className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <Shield className="w-5 h-5 text-blue-600" />
                    <div>
                      <h4 className="font-medium text-gray-900">
                        {admin.full_name || admin.email}
                      </h4>
                      <p className="text-sm text-gray-600">{admin.email}</p>
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-gray-500">
                    <span>Last login: {formatDate(admin.last_login_at)}</span>
                    <span className="mx-2">•</span>
                    <span>Added: {formatDate(admin.created_at)}</span>
                  </div>
                </div>

                {confirmRevoke === admin.user_id ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-red-600 font-medium">Confirm revoke?</span>
                    <button
                      onClick={() => revokeSuperAdmin(admin.user_id, admin.email)}
                      className="px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700"
                    >
                      Yes, Revoke
                    </button>
                    <button
                      onClick={() => setConfirmRevoke(null)}
                      className="px-3 py-1 bg-gray-200 text-gray-700 text-sm rounded hover:bg-gray-300"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmRevoke(admin.user_id)}
                    disabled={admins.length <= 1}
                    className="flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title={admins.length <= 1 ? "Cannot revoke the last super admin" : "Revoke super admin access"}
                  >
                    <Trash2 className="w-4 h-4" />
                    Revoke
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Recent Admin Actions</h2>
        <div className="space-y-2">
          {auditLogs.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No audit logs found
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Timestamp</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Admin</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Action</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-700">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {formatDate(log.created_at)}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900">
                        {log.admin_email || 'Unknown'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {log.action_type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {log.details?.note || JSON.stringify(log.details).substring(0, 50)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
