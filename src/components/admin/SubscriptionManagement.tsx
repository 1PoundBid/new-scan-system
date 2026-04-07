import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import {
  CreditCard,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Calendar,
  DollarSign,
  Search,
  Filter,
  Trash2,
  UserX
} from 'lucide-react';

interface SubscriptionData {
  id: string;
  org_id: string;
  status: string;
  current_period_start: string;
  current_period_end: string;
  stripe_customer_id?: string;
  stripe_subscription_id?: string;
  organization: {
    name: string;
    slug: string;
  };
  plan: {
    name: string;
    slug: string;
    monthly_price: number;
    yearly_price: number;
  };
  usage?: {
    orders_count: number;
    users_count: number;
  };
  user_email?: string;
  user_id?: string;
}

export default function SubscriptionManagement() {
  const [subscriptions, setSubscriptions] = useState<SubscriptionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'trialing' | 'past_due' | 'canceled'>('all');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    loadSubscriptions();
  }, []);

  async function loadSubscriptions() {
    try {
      setLoading(true);

      const { data: subs, error } = await supabase
        .from('organization_subscriptions')
        .select(`
          *,
          organizations!inner(name, slug),
          subscription_plans!inner(name, slug, monthly_price, yearly_price)
        `)
        .order('current_period_end', { ascending: true });

      if (error) throw error;

      // Get usage data and owner email for each subscription
      const subsWithUsage = await Promise.all(
        (subs || []).map(async (sub: any) => {
          const [ordersResult, usersResult, ownerResult] = await Promise.all([
            supabase
              .from('orders')
              .select('id', { count: 'exact', head: true })
              .eq('org_id', sub.org_id),
            supabase
              .from('organization_members')
              .select('id', { count: 'exact', head: true })
              .eq('org_id', sub.org_id)
              .eq('status', 'active'),
            supabase
              .from('organization_members')
              .select('user_id, user_profiles(email)')
              .eq('org_id', sub.org_id)
              .eq('role', 'owner')
              .maybeSingle(),
          ]);

          return {
            id: sub.id,
            org_id: sub.org_id,
            status: sub.status,
            current_period_start: sub.current_period_start,
            current_period_end: sub.current_period_end,
            stripe_customer_id: sub.stripe_customer_id,
            stripe_subscription_id: sub.stripe_subscription_id,
            organization: {
              name: sub.organizations.name,
              slug: sub.organizations.slug,
            },
            plan: {
              name: sub.subscription_plans.name,
              slug: sub.subscription_plans.slug,
              monthly_price: sub.subscription_plans.monthly_price,
              yearly_price: sub.subscription_plans.yearly_price,
            },
            usage: {
              orders_count: ordersResult.count || 0,
              users_count: usersResult.count || 0,
            },
            user_email: ownerResult.data?.user_profiles?.email || 'Unknown',
            user_id: ownerResult.data?.user_id,
          };
        })
      );

      setSubscriptions(subsWithUsage);
    } catch (error) {
      console.error('Error loading subscriptions:', error);
    } finally {
      setLoading(false);
    }
  }

  const filteredSubs = subscriptions.filter((sub) => {
    const matchesSearch =
      sub.organization.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.organization.slug.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || sub.status === statusFilter;
    const matchesPlan = planFilter === 'all' || sub.plan.slug === planFilter;
    return matchesSearch && matchesStatus && matchesPlan;
  });

  const stats = {
    active: subscriptions.filter((s) => s.status === 'active').length,
    trialing: subscriptions.filter((s) => s.status === 'trialing').length,
    past_due: subscriptions.filter((s) => s.status === 'past_due').length,
    canceled: subscriptions.filter((s) => s.status === 'canceled').length,
    totalMRR: subscriptions
      .filter((s) => s.status === 'active')
      .reduce((sum, s) => sum + s.plan.monthly_price, 0),
  };

  function getStatusColor(status: string) {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-700';
      case 'trialing':
        return 'bg-blue-100 text-blue-700';
      case 'past_due':
        return 'bg-red-100 text-red-700';
      case 'canceled':
        return 'bg-gray-100 text-gray-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  }

  function getStatusIcon(status: string) {
    switch (status) {
      case 'active':
        return CheckCircle;
      case 'past_due':
        return AlertCircle;
      default:
        return CreditCard;
    }
  }

  function getDaysUntilRenewal(endDate: string) {
    const end = new Date(endDate);
    const now = new Date();
    const diff = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  }

  async function handleDeleteCustomer(userId: string, orgId: string, email: string) {
    if (!userId) {
      alert('Cannot delete customer: User ID not found');
      return;
    }

    if (!confirm(`Are you sure you want to delete the account for ${email}? This will permanently delete:\n\n- User account\n- Organization data\n- All orders and items\n- All boxes and scan logs\n\nThis action cannot be undone!`)) {
      return;
    }

    try {
      setDeleting(orgId);

      // Call the admin delete function
      const { data, error } = await supabase.rpc('admin_delete_customer', {
        target_user_id: userId
      });

      if (error) {
        console.error('Delete error:', error);
        alert(`Failed to delete customer: ${error.message}`);
        return;
      }

      alert('Customer account deleted successfully');

      // Reload subscriptions
      await loadSubscriptions();
    } catch (error: any) {
      console.error('Error deleting customer:', error);
      alert(`Error: ${error.message}`);
    } finally {
      setDeleting(null);
      setDeleteConfirm(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  const uniquePlans = Array.from(new Set(subscriptions.map((s) => s.plan.slug)));

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Active</p>
              <p className="text-2xl font-bold text-green-600">{stats.active}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Trialing</p>
              <p className="text-2xl font-bold text-blue-600">{stats.trialing}</p>
            </div>
            <Calendar className="w-8 h-8 text-blue-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Past Due</p>
              <p className="text-2xl font-bold text-red-600">{stats.past_due}</p>
            </div>
            <AlertCircle className="w-8 h-8 text-red-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Canceled</p>
              <p className="text-2xl font-bold text-gray-600">{stats.canceled}</p>
            </div>
            <CreditCard className="w-8 h-8 text-gray-500" />
          </div>
        </div>
        <div className="bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg shadow-sm p-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-purple-100">Total MRR</p>
              <p className="text-2xl font-bold">£{stats.totalMRR.toLocaleString()}</p>
            </div>
            <TrendingUp className="w-8 h-8 text-purple-200" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search organizations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="trialing">Trialing</option>
          <option value="past_due">Past Due</option>
          <option value="canceled">Canceled</option>
        </select>
        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
        >
          <option value="all">All Plans</option>
          {uniquePlans.map((plan) => (
            <option key={plan} value={plan}>
              {plan.charAt(0).toUpperCase() + plan.slice(1)}
            </option>
          ))}
        </select>
      </div>

      {/* Subscriptions List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Organization
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Customer Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Plan
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  MRR
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Usage
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Renewal
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredSubs.map((sub) => {
                const StatusIcon = getStatusIcon(sub.status);
                const daysUntilRenewal = getDaysUntilRenewal(sub.current_period_end);

                return (
                  <tr key={sub.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {sub.organization.name}
                        </div>
                        <div className="text-sm text-gray-500">{sub.organization.slug}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{sub.user_email}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-gray-900">{sub.plan.name}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 inline-flex items-center gap-1 text-xs leading-5 font-semibold rounded-full ${getStatusColor(
                          sub.status
                        )}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {sub.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      £{sub.plan.monthly_price}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div>{sub.usage?.orders_count} orders</div>
                      <div>{sub.usage?.users_count} users</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {daysUntilRenewal > 0 ? (
                        <span className={daysUntilRenewal <= 7 ? 'text-orange-600 font-medium' : ''}>
                          {daysUntilRenewal} days
                        </span>
                      ) : (
                        <span className="text-red-600 font-medium">Expired</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        onClick={() => handleDeleteCustomer(sub.user_id!, sub.org_id, sub.user_email!)}
                        disabled={deleting === sub.org_id || !sub.user_id}
                        className="inline-flex items-center gap-2 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {deleting === sub.org_id ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                            Deleting...
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-4 h-4" />
                            Delete
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {filteredSubs.length === 0 && (
        <div className="text-center py-12 text-gray-500">No subscriptions found</div>
      )}
    </div>
  );
}
