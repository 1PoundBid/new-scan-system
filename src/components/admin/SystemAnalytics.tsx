import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import {
  Users,
  Building2,
  DollarSign,
  TrendingUp,
  Package,
  Scan,
  Activity,
  Calendar
} from 'lucide-react';

interface SystemStats {
  totalOrganizations: number;
  activeOrganizations: number;
  totalUsers: number;
  totalOrders: number;
  totalScans: number;
  monthlyRevenue: number;
  newOrgsThisMonth: number;
  activeSubscriptions: number;
}

interface SystemAnalyticsProps {
  detailed?: boolean;
}

export default function SystemAnalytics({ detailed = false }: SystemAnalyticsProps) {
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | '90d'>('30d');

  useEffect(() => {
    loadStats();
  }, [timeframe]);

  async function loadStats() {
    try {
      setLoading(true);

      const startDate = new Date();
      if (timeframe === '7d') startDate.setDate(startDate.getDate() - 7);
      if (timeframe === '30d') startDate.setDate(startDate.getDate() - 30);
      if (timeframe === '90d') startDate.setDate(startDate.getDate() - 90);

      // Get total organizations
      const { count: totalOrgs } = await supabase
        .from('organizations')
        .select('*', { count: 'exact', head: true });

      // Get active organizations (with recent activity)
      const { count: activeOrgs } = await supabase
        .from('organizations')
        .select('*', { count: 'exact', head: true })
        .gte('updated_at', startDate.toISOString());

      // Get total users
      const { count: totalUsers } = await supabase
        .from('organization_members')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'active');

      // Get total orders
      const { count: totalOrders } = await supabase
        .from('orders')
        .select('*', { count: 'exact', head: true });

      // Get total scans
      const { count: totalScans } = await supabase
        .from('scan_logs')
        .select('*', { count: 'exact', head: true });

      // Get active subscriptions
      const { count: activeSubs } = await supabase
        .from('organization_subscriptions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'active')
        .neq('plan_slug', 'free');

      // Get new orgs this month
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);

      const { count: newOrgs } = await supabase
        .from('organizations')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', monthStart.toISOString());

      // Calculate monthly revenue (approximate from active subscriptions)
      const { data: subscriptions } = await supabase
        .from('organization_subscriptions')
        .select(`
          *,
          subscription_plans!inner(monthly_price)
        `)
        .eq('status', 'active')
        .neq('plan_slug', 'free');

      const monthlyRevenue = subscriptions?.reduce((sum, sub: any) => {
        return sum + (sub.subscription_plans?.monthly_price || 0);
      }, 0) || 0;

      setStats({
        totalOrganizations: totalOrgs || 0,
        activeOrganizations: activeOrgs || 0,
        totalUsers: totalUsers || 0,
        totalOrders: totalOrders || 0,
        totalScans: totalScans || 0,
        monthlyRevenue,
        newOrgsThisMonth: newOrgs || 0,
        activeSubscriptions: activeSubs || 0,
      });
    } catch (error) {
      console.error('Error loading system stats:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="text-center py-12 text-gray-500">
        Failed to load statistics
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Organizations',
      value: stats.totalOrganizations,
      icon: Building2,
      color: 'blue',
      change: `+${stats.newOrgsThisMonth} this month`,
    },
    {
      label: 'Active Organizations',
      value: stats.activeOrganizations,
      icon: Activity,
      color: 'green',
      change: `${timeframe} timeframe`,
    },
    {
      label: 'Total Users',
      value: stats.totalUsers,
      icon: Users,
      color: 'purple',
      change: 'Across all orgs',
    },
    {
      label: 'Active Subscriptions',
      value: stats.activeSubscriptions,
      icon: DollarSign,
      color: 'emerald',
      change: 'Paying customers',
    },
    {
      label: 'Total Orders',
      value: stats.totalOrders.toLocaleString(),
      icon: Package,
      color: 'orange',
      change: 'All time',
    },
    {
      label: 'Total Scans',
      value: stats.totalScans.toLocaleString(),
      icon: Scan,
      color: 'pink',
      change: 'All time',
    },
    {
      label: 'Monthly Revenue',
      value: `£${stats.monthlyRevenue.toLocaleString()}`,
      icon: TrendingUp,
      color: 'indigo',
      change: 'Recurring MRR',
    },
    {
      label: 'New This Month',
      value: stats.newOrgsThisMonth,
      icon: Calendar,
      color: 'cyan',
      change: 'Organizations',
    },
  ];

  const colorClasses: Record<string, { bg: string; text: string; icon: string }> = {
    blue: { bg: 'bg-blue-50', text: 'text-blue-600', icon: 'text-blue-500' },
    green: { bg: 'bg-green-50', text: 'text-green-600', icon: 'text-green-500' },
    purple: { bg: 'bg-purple-50', text: 'text-purple-600', icon: 'text-purple-500' },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', icon: 'text-emerald-500' },
    orange: { bg: 'bg-orange-50', text: 'text-orange-600', icon: 'text-orange-500' },
    pink: { bg: 'bg-pink-50', text: 'text-pink-600', icon: 'text-pink-500' },
    indigo: { bg: 'bg-indigo-50', text: 'text-indigo-600', icon: 'text-indigo-500' },
    cyan: { bg: 'bg-cyan-50', text: 'text-cyan-600', icon: 'text-cyan-500' },
  };

  return (
    <div className="space-y-6">
      {/* Timeframe selector */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">System Overview</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setTimeframe('7d')}
            className={`px-3 py-1 rounded-lg text-sm font-medium ${
              timeframe === '7d'
                ? 'bg-purple-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            7 Days
          </button>
          <button
            onClick={() => setTimeframe('30d')}
            className={`px-3 py-1 rounded-lg text-sm font-medium ${
              timeframe === '30d'
                ? 'bg-purple-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            30 Days
          </button>
          <button
            onClick={() => setTimeframe('90d')}
            className={`px-3 py-1 rounded-lg text-sm font-medium ${
              timeframe === '90d'
                ? 'bg-purple-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            90 Days
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => {
          const colors = colorClasses[stat.color];
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={`p-2 rounded-lg ${colors.bg}`}>
                  <Icon className={`w-6 h-6 ${colors.icon}`} />
                </div>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">{stat.label}</p>
                <p className={`text-3xl font-bold ${colors.text}`}>{stat.value}</p>
                <p className="text-xs text-gray-400 mt-2">{stat.change}</p>
              </div>
            </div>
          );
        })}
      </div>

      {detailed && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Platform Health</h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-600">Active Organizations</span>
                <span className="text-gray-900 font-medium">
                  {Math.round((stats.activeOrganizations / stats.totalOrganizations) * 100)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-green-500 h-2 rounded-full"
                  style={{
                    width: `${(stats.activeOrganizations / stats.totalOrganizations) * 100}%`,
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-600">Conversion to Paid</span>
                <span className="text-gray-900 font-medium">
                  {Math.round((stats.activeSubscriptions / stats.totalOrganizations) * 100)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-emerald-500 h-2 rounded-full"
                  style={{
                    width: `${(stats.activeSubscriptions / stats.totalOrganizations) * 100}%`,
                  }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-600">Average Users per Org</span>
                <span className="text-gray-900 font-medium">
                  {(stats.totalUsers / stats.totalOrganizations).toFixed(1)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
