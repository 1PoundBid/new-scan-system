import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import {
  Building2,
  Users,
  Crown,
  Calendar,
  Activity,
  Search,
  ChevronDown,
  ChevronUp,
  Package,
  CreditCard,
  Trash2,
  AlertTriangle
} from 'lucide-react';

interface Organization {
  id: string;
  name: string;
  slug: string;
  created_at: string;
  updated_at: string;
  is_legacy: boolean;
  owner_id?: string;
  owner_email?: string;
  member_count?: number;
  order_count?: number;
  subscription?: {
    plan_name: string;
    plan_slug: string;
    status: string;
    current_period_end: string;
  };
}

export default function OrganizationsOverview() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'created' | 'members' | 'orders'>('created');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [expandedOrg, setExpandedOrg] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{org: Organization, show: boolean} | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadOrganizations();
  }, []);

  async function loadOrganizations() {
    try {
      setLoading(true);

      // Get all organizations with owner info
      const { data: orgs, error: orgsError } = await supabase
        .from('organizations')
        .select(`
          *,
          owner:owner_id(id, email)
        `)
        .order('created_at', { ascending: false });

      if (orgsError) throw orgsError;

      // Get member counts
      const { data: memberCounts } = await supabase
        .from('organization_members')
        .select('org_id')
        .eq('status', 'active');

      // Get order counts
      const { data: orderCounts } = await supabase
        .from('orders')
        .select('org_id');

      // Get subscriptions
      const { data: subscriptions } = await supabase
        .from('organization_subscriptions')
        .select(`
          org_id,
          status,
          current_period_end,
          subscription_plans!inner(name, slug)
        `)
        .eq('status', 'active');

      // Combine data
      const enrichedOrgs: Organization[] = (orgs || []).map((org) => {
        const members = memberCounts?.filter((m) => m.org_id === org.id).length || 0;
        const orders = orderCounts?.filter((o) => o.org_id === org.id).length || 0;
        const sub = subscriptions?.find((s) => s.org_id === org.id);
        const owner = (org as any).owner;

        return {
          ...org,
          owner_id: owner?.id,
          owner_email: owner?.email,
          member_count: members,
          order_count: orders,
          subscription: sub
            ? {
                plan_name: (sub.subscription_plans as any).name,
                plan_slug: (sub.subscription_plans as any).slug,
                status: sub.status,
                current_period_end: sub.current_period_end,
              }
            : undefined,
        };
      });

      setOrganizations(enrichedOrgs);
    } catch (error) {
      console.error('Error loading organizations:', error);
    } finally {
      setLoading(false);
    }
  }

  const filteredOrgs = organizations
    .filter((org) =>
      org.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      org.slug.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'created':
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case 'members':
          comparison = (a.member_count || 0) - (b.member_count || 0);
          break;
        case 'orders':
          comparison = (a.order_count || 0) - (b.order_count || 0);
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });

  function toggleSort(field: 'name' | 'created' | 'members' | 'orders') {
    if (sortBy === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortDirection('desc');
    }
  }

  async function handleDeleteAccount(org: Organization) {
    if (!org.owner_id) {
      alert('Cannot delete: No owner found for this organization');
      return;
    }

    setDeleting(true);
    try {
      const { data, error } = await supabase.rpc('admin_delete_customer_account', {
        target_user_id: org.owner_id
      });

      if (error) throw error;

      if (data && data.success) {
        alert(`Account deleted successfully!\n\nDeleted:\n- ${data.orders_deleted} orders\n- ${data.items_deleted} items\n- ${data.boxes_deleted} boxes`);
        setDeleteConfirm(null);
        loadOrganizations();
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
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">All Organizations</h2>
          <p className="text-sm text-gray-500">{filteredOrgs.length} total organizations</p>
        </div>
        <button
          onClick={loadOrganizations}
          className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
        >
          Refresh
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
        <input
          type="text"
          placeholder="Search organizations..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
        />
      </div>

      {/* Organizations Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleSort('name')}
                >
                  <div className="flex items-center gap-2">
                    Organization
                    {sortBy === 'name' && (
                      sortDirection === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Plan
                </th>
                <th
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleSort('members')}
                >
                  <div className="flex items-center gap-2">
                    Members
                    {sortBy === 'members' && (
                      sortDirection === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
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
                    Created
                    {sortBy === 'created' && (
                      sortDirection === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredOrgs.map((org) => (
                <tr
                  key={org.id}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() => setExpandedOrg(expandedOrg === org.id ? null : org.id)}
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 bg-purple-100 rounded-lg flex items-center justify-center">
                        {org.subscription?.plan_slug === 'lifetime' ? (
                          <Crown className="h-6 w-6 text-yellow-600" />
                        ) : (
                          <Building2 className="h-6 w-6 text-purple-600" />
                        )}
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">{org.name}</div>
                        <div className="text-sm text-gray-500">{org.slug}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getPlanBadgeColor(
                        org.subscription?.plan_slug
                      )}`}
                    >
                      {org.subscription?.plan_name || 'Free'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-1 text-sm text-gray-900">
                      <Users className="w-4 h-4 text-gray-400" />
                      {org.member_count || 0}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-1 text-sm text-gray-900">
                      <Package className="w-4 h-4 text-gray-400" />
                      {org.order_count?.toLocaleString() || 0}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(org.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="flex items-center gap-1 text-sm">
                      <Activity className={`w-4 h-4 ${org.subscription ? 'text-green-500' : 'text-gray-400'}`} />
                      {org.subscription ? 'Active' : 'Free'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirm({ org, show: true });
                      }}
                      disabled={org.subscription?.plan_slug === 'lifetime'}
                      className="flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title={org.subscription?.plan_slug === 'lifetime' ? 'Cannot delete lifetime accounts' : 'Delete account'}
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

      {filteredOrgs.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          No organizations found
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
                  <li>• Organization: <strong>{deleteConfirm.org.name}</strong></li>
                  <li>• Owner: <strong>{deleteConfirm.org.owner_email}</strong></li>
                  <li>• All orders ({deleteConfirm.org.order_count || 0})</li>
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
                onClick={() => handleDeleteAccount(deleteConfirm.org)}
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
