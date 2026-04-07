import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import {
  User,
  Crown,
  Search,
  ChevronDown,
  ChevronUp,
  Package,
  Trash2,
  AlertTriangle,
  Mail,
  Calendar
} from 'lucide-react';

interface CustomerAccount {
  user_id: string;
  email: string;
  created_at: string;
  last_login_at?: string;
  org_id: string;
  org_name: string;
  org_slug: string;
  role: string;
  order_count?: number;
  subscription?: {
    plan_name: string;
    plan_slug: string;
    status: string;
  };
}

export default function CustomerAccounts() {
  const [customers, setCustomers] = useState<CustomerAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'email' | 'created' | 'orders'>('created');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [deleteConfirm, setDeleteConfirm] = useState<{customer: CustomerAccount, show: boolean} | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadCustomers();
  }, []);

  async function loadCustomers() {
    try {
      setLoading(true);

      // Get all users with their profiles
      const { data: profiles, error: profilesError } = await supabase
        .from('user_profiles')
        .select('user_id, email, created_at, last_login_at')
        .order('created_at', { ascending: false });

      if (profilesError) throw profilesError;

      // Get organization memberships
      const { data: memberships } = await supabase
        .from('organization_members')
        .select(`
          user_id,
          org_id,
          role,
          organizations!inner(id, name, slug)
        `);

      // Get order counts per org
      const { data: orderCounts } = await supabase
        .from('orders')
        .select('org_id');

      // Get subscriptions
      const { data: subscriptions } = await supabase
        .from('organization_subscriptions')
        .select(`
          org_id,
          status,
          subscription_plans!inner(name, slug)
        `);

      // Combine data
      const enrichedCustomers: CustomerAccount[] = [];

      (profiles || []).forEach((profile) => {
        const membership = memberships?.find((m) => m.user_id === profile.user_id);
        if (!membership) return;

        const org = (membership.organizations as any);
        const orders = orderCounts?.filter((o) => o.org_id === membership.org_id).length || 0;
        const sub = subscriptions?.find((s) => s.org_id === membership.org_id);

        enrichedCustomers.push({
          user_id: profile.user_id,
          email: profile.email,
          created_at: profile.created_at,
          last_login_at: profile.last_login_at,
          org_id: membership.org_id,
          org_name: org.name,
          org_slug: org.slug,
          role: membership.role,
          order_count: orders,
          subscription: sub
            ? {
                plan_name: (sub.subscription_plans as any).name,
                plan_slug: (sub.subscription_plans as any).slug,
                status: sub.status,
              }
            : undefined,
        });
      });

      setCustomers(enrichedCustomers);
    } catch (error) {
      console.error('Error loading customers:', error);
    } finally {
      setLoading(false);
    }
  }

  const filteredCustomers = customers
    .filter(
      (customer) =>
        customer.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        customer.org_name.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'email':
          comparison = a.email.localeCompare(b.email);
          break;
        case 'created':
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case 'orders':
          comparison = (a.order_count || 0) - (b.order_count || 0);
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });

  function toggleSort(field: 'email' | 'created' | 'orders') {
    if (sortBy === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortDirection('desc');
    }
  }

  async function handleDeleteAccount(customer: CustomerAccount) {
    if (customer.role !== 'owner') {
      alert('Can only delete account owners. This user is not an owner.');
      return;
    }

    setDeleting(true);
    try {
      const { data, error } = await supabase.rpc('admin_delete_customer_account', {
        target_user_id: customer.user_id
      });

      if (error) throw error;

      if (data && data.success) {
        alert(`Account deleted successfully!\n\nDeleted:\n- ${data.orders_deleted} orders\n- ${data.items_deleted} items\n- ${data.boxes_deleted} boxes`);
        setDeleteConfirm(null);
        loadCustomers();
      } else {
        alert(`Failed to delete account: ${data?.error || 'Unknown error'}`);
      }
    } catch (error: any) {
      console.error('Error deleting account:', error);
      alert(`Error: ${error.message}`);
    } finally {
      setDeleting(false);
    }
  }

  function getPlanBadgeColor(planSlug?: string) {
    switch (planSlug) {
      case 'lifetime':
        return 'bg-gradient-to-r from-yellow-400 to-orange-500 text-white';
      case 'enterprise':
        return 'bg-purple-100 text-purple-700';
      case 'professional':
      case 'pro':
        return 'bg-blue-100 text-blue-700';
      case 'starter':
        return 'bg-green-100 text-green-700';
      case 'free':
      default:
        return 'bg-gray-100 text-gray-700';
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">All Customer Accounts</h2>
          <p className="text-sm text-gray-500">{filteredCustomers.length} total customers</p>
        </div>
        <button
          onClick={loadCustomers}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Refresh
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
        <input
          type="text"
          placeholder="Search by email or organization..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {/* Customers Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleSort('email')}
                >
                  <div className="flex items-center gap-2">
                    Customer
                    {sortBy === 'email' && (
                      sortDirection === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Organization
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Plan
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Role
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleSort('orders')}
                >
                  <div className="flex items-center gap-2">
                    Orders
                    {sortBy === 'orders' && (
                      sortDirection === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleSort('created')}
                >
                  <div className="flex items-center gap-2">
                    Joined
                    {sortBy === 'created' && (
                      sortDirection === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredCustomers.map((customer) => (
                <tr key={customer.user_id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                        {customer.subscription?.plan_slug === 'lifetime' ? (
                          <Crown className="h-6 w-6 text-yellow-600" />
                        ) : (
                          <User className="h-6 w-6 text-blue-600" />
                        )}
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900 flex items-center gap-2">
                          <Mail className="w-4 h-4 text-gray-400" />
                          {customer.email}
                        </div>
                        {customer.last_login_at && (
                          <div className="text-xs text-gray-500">
                            Last login: {new Date(customer.last_login_at).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{customer.org_name}</div>
                    <div className="text-xs text-gray-500">{customer.org_slug}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getPlanBadgeColor(
                        customer.subscription?.plan_slug
                      )}`}
                    >
                      {customer.subscription?.plan_name || 'Free'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      customer.role === 'owner' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'
                    }`}>
                      {customer.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-1 text-sm text-gray-900">
                      <Package className="w-4 h-4 text-gray-400" />
                      {customer.order_count?.toLocaleString() || 0}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-1 text-sm text-gray-500">
                      <Calendar className="w-4 h-4 text-gray-400" />
                      {new Date(customer.created_at).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <button
                      onClick={() => setDeleteConfirm({ customer, show: true })}
                      disabled={customer.subscription?.plan_slug === 'lifetime' || customer.role !== 'owner'}
                      className="flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title={
                        customer.subscription?.plan_slug === 'lifetime'
                          ? 'Cannot delete lifetime accounts'
                          : customer.role !== 'owner'
                          ? 'Can only delete account owners'
                          : 'Delete account'
                      }
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {filteredCustomers.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          No customer accounts found
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm?.show && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Delete Customer Account</h3>
                <p className="text-sm text-gray-500">This action cannot be undone</p>
              </div>
            </div>

            <div className="mb-6 space-y-3">
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-sm text-red-800 font-medium mb-2">
                  You are about to permanently delete:
                </p>
                <ul className="text-sm text-red-700 space-y-1">
                  <li>• Email: <strong>{deleteConfirm.customer.email}</strong></li>
                  <li>• Organization: <strong>{deleteConfirm.customer.org_name}</strong></li>
                  <li>• All orders ({deleteConfirm.customer.order_count || 0})</li>
                  <li>• All items and data</li>
                  <li>• User account</li>
                </ul>
              </div>

              <p className="text-sm text-gray-600">
                This will completely remove the customer account, all their data, and cancel any active subscriptions.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                disabled={deleting}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteAccount(deleteConfirm.customer)}
                disabled={deleting}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {deleting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Delete Account
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
