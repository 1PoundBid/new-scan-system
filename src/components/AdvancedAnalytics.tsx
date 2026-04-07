import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  Calendar,
  Download,
  FileText,
  BarChart3,
  Activity,
  Target,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';

interface RevenueMetric {
  period_start: string;
  period_end: string;
  mrr: number;
  arr: number;
  total_customers: number;
  new_customers: number;
  churned_customers: number;
}

interface ChurnMetric {
  month: string;
  total_churned: number;
  churn_rate: number;
  avg_lifetime_days: number;
  avg_revenue: number;
}

interface UsageTrend {
  date: string;
  metric_name: string;
  value: number;
}

export function AdvancedAnalytics() {
  const { user } = useAuth();
  const { currentOrg } = useOrganization();
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [revenueMetrics, setRevenueMetrics] = useState<RevenueMetric[]>([]);
  const [churnMetrics, setChurnMetrics] = useState<ChurnMetric[]>([]);
  const [usageTrends, setUsageTrends] = useState<UsageTrend[]>([]);

  useEffect(() => {
    if (currentOrg) {
      loadAnalytics();
    }
  }, [currentOrg, timeRange]);

  const loadAnalytics = async () => {
    if (!currentOrg) return;

    setLoading(true);
    try {
      const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // Load revenue metrics
      const { data: revenue } = await supabase
        .from('revenue_metrics')
        .select('*')
        .eq('org_id', currentOrg.id)
        .gte('period_start', startDate.toISOString().split('T')[0])
        .order('period_start', { ascending: false });

      // Load churn metrics
      const { data: churn } = await supabase.rpc('get_churn_metrics', {
        p_start_date: startDate.toISOString().split('T')[0],
        p_end_date: new Date().toISOString().split('T')[0],
      });

      // Load usage trends
      const { data: usage } = await supabase.rpc('get_usage_trends', {
        p_org_id: currentOrg.id,
        p_days: days,
      });

      setRevenueMetrics(revenue || []);
      setChurnMetrics(churn || []);
      setUsageTrends(usage || []);
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportReport = async (format: 'csv' | 'pdf') => {
    if (!currentOrg || !user) return;

    try {
      const { data, error } = await supabase
        .from('report_exports')
        .insert({
          org_id: currentOrg.id,
          report_type: 'analytics_summary',
          format,
          generated_by: user.id,
          parameters: { timeRange, date: new Date().toISOString() },
        })
        .select()
        .single();

      if (error) throw error;

      // Generate the actual export
      await supabase.functions.invoke('generate-report-export', {
        body: { export_id: data.id },
      });

      alert(`Report export initiated! Check your downloads shortly.`);
    } catch (error) {
      console.error('Error exporting report:', error);
      alert('Failed to export report');
    }
  };

  const latestRevenue = revenueMetrics[0];
  const previousRevenue = revenueMetrics[1];
  const mrrGrowth = previousRevenue
    ? ((latestRevenue?.mrr - previousRevenue.mrr) / previousRevenue.mrr) * 100
    : 0;

  const groupedUsage = usageTrends.reduce((acc, trend) => {
    if (!acc[trend.metric_name]) {
      acc[trend.metric_name] = [];
    }
    acc[trend.metric_name].push(trend);
    return acc;
  }, {} as Record<string, UsageTrend[]>);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Advanced Analytics</h2>
          <p className="mt-1 text-sm text-gray-600">
            Comprehensive business metrics and insights
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as any)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
          <button
            onClick={() => exportReport('csv')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => exportReport('pdf')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <FileText className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Revenue Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-green-600" />
            </div>
            {mrrGrowth !== 0 && (
              <div
                className={`flex items-center gap-1 text-sm font-medium ${
                  mrrGrowth > 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {mrrGrowth > 0 ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <TrendingDown className="w-4 h-4" />
                )}
                {Math.abs(mrrGrowth).toFixed(1)}%
              </div>
            )}
          </div>
          <p className="text-sm text-gray-600 mb-1">Monthly Recurring Revenue</p>
          <p className="text-2xl font-bold text-gray-900">
            ${latestRevenue?.mrr.toLocaleString() || '0'}
          </p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <Target className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <p className="text-sm text-gray-600 mb-1">Annual Recurring Revenue</p>
          <p className="text-2xl font-bold text-gray-900">
            ${latestRevenue?.arr.toLocaleString() || '0'}
          </p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center">
              <Users className="w-5 h-5 text-indigo-600" />
            </div>
          </div>
          <p className="text-sm text-gray-600 mb-1">Total Customers</p>
          <p className="text-2xl font-bold text-gray-900">
            {latestRevenue?.total_customers || 0}
          </p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-red-600" />
            </div>
          </div>
          <p className="text-sm text-gray-600 mb-1">Churned Customers</p>
          <p className="text-2xl font-bold text-gray-900">
            {latestRevenue?.churned_customers || 0}
          </p>
        </div>
      </div>

      {/* Churn Analysis */}
      {churnMetrics.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-6">
            <Activity className="w-6 h-6 text-red-600" />
            <h3 className="text-lg font-semibold text-gray-900">Churn Analysis</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">
                    Month
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">
                    Churned
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">
                    Churn Rate
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">
                    Avg Lifetime
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">
                    Avg Revenue
                  </th>
                </tr>
              </thead>
              <tbody>
                {churnMetrics.map((metric) => (
                  <tr key={metric.month} className="border-b border-gray-100">
                    <td className="py-3 px-4 text-sm text-gray-900">{metric.month}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">
                      {metric.total_churned}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          metric.churn_rate < 5
                            ? 'bg-green-100 text-green-800'
                            : metric.churn_rate < 10
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {metric.churn_rate.toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900">
                      {metric.avg_lifetime_days} days
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900">
                      ${metric.avg_revenue.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Usage Trends */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-center gap-3 mb-6">
          <BarChart3 className="w-6 h-6 text-blue-600" />
          <h3 className="text-lg font-semibold text-gray-900">Usage Trends</h3>
        </div>

        {Object.keys(groupedUsage).length === 0 ? (
          <p className="text-center py-8 text-gray-500">No usage data available</p>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedUsage).map(([metricName, data]) => {
              const total = data.reduce((sum, d) => sum + d.value, 0);
              const avg = total / data.length;
              const trend = data[0]?.value > avg ? 'up' : 'down';

              return (
                <div key={metricName} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 capitalize">
                        {metricName.replace(/_/g, ' ')}
                      </h4>
                      <p className="text-xs text-gray-500">
                        Average: {avg.toFixed(0)} per day
                      </p>
                    </div>
                    <div
                      className={`flex items-center gap-1 text-sm font-medium ${
                        trend === 'up' ? 'text-green-600' : 'text-red-600'
                      }`}
                    >
                      {trend === 'up' ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : (
                        <TrendingDown className="w-4 h-4" />
                      )}
                      {trend === 'up' ? 'Increasing' : 'Decreasing'}
                    </div>
                  </div>
                  <div className="flex items-end gap-1 h-24">
                    {data.slice(0, 30).reverse().map((point, index) => {
                      const maxValue = Math.max(...data.map((d) => d.value));
                      const height = (point.value / maxValue) * 100;
                      return (
                        <div
                          key={index}
                          className="flex-1 bg-blue-500 rounded-t hover:bg-blue-600 transition-colors relative group"
                          style={{ height: `${height}%`, minHeight: '4px' }}
                          title={`${new Date(point.date).toLocaleDateString()}: ${
                            point.value
                          }`}
                        >
                          <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                            {new Date(point.date).toLocaleDateString()}: {point.value}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg p-6 text-white">
          <Calendar className="w-8 h-8 mb-3 opacity-80" />
          <p className="text-sm opacity-90 mb-1">Reporting Period</p>
          <p className="text-2xl font-bold">
            {timeRange === '7d'
              ? 'Last 7 days'
              : timeRange === '30d'
              ? 'Last 30 days'
              : 'Last 90 days'}
          </p>
        </div>

        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-lg p-6 text-white">
          <Users className="w-8 h-8 mb-3 opacity-80" />
          <p className="text-sm opacity-90 mb-1">New Customers</p>
          <p className="text-2xl font-bold">{latestRevenue?.new_customers || 0}</p>
        </div>

        <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg p-6 text-white">
          <Target className="w-8 h-8 mb-3 opacity-80" />
          <p className="text-sm opacity-90 mb-1">Customer Retention</p>
          <p className="text-2xl font-bold">
            {latestRevenue
              ? (
                  ((latestRevenue.total_customers - latestRevenue.churned_customers) /
                    latestRevenue.total_customers) *
                  100
                ).toFixed(1)
              : 0}
            %
          </p>
        </div>
      </div>
    </div>
  );
}
