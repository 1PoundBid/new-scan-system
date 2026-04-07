import { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, Clock, Package, AlertTriangle, CheckCircle, Users, MapPin, Download, FileText } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { exportToCSV, prepareReportData, generatePDFReport } from '../utils/reportExport';
import { useOrganization } from '../contexts/OrganizationContext';

interface ActivityItem {
  id: string;
  action: string;
  created_at: string;
  notes?: string;
  details?: Record<string, unknown>;
}

interface Stats {
  totalOrders: number;
  totalItems: number;
  itemsPerLocation: { [key: string]: number };
  ordersByStatus: { [key: string]: number };
  itemsByCondition: { [key: string]: number };
  packingEfficiency: number;
  averageItemsPerOrder: number;
  damagedItems: number;
  missingItems: number;
  todayScans: number;
  recentActivity: ActivityItem[];
}

export default function ReportsAnalytics({ onBack }: { onBack: () => void }) {
  const { organization } = useOrganization();
  const [stats, setStats] = useState<Stats>({
    totalOrders: 0,
    totalItems: 0,
    itemsPerLocation: {},
    ordersByStatus: {},
    itemsByCondition: {},
    packingEfficiency: 0,
    averageItemsPerOrder: 0,
    damagedItems: 0,
    missingItems: 0,
    todayScans: 0,
    recentActivity: []
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!organization?.id) {
      setLoading(false);
      return;
    }
    loadStats();

    // Subscribe to real-time updates with org_id filtering
    const ordersChannel = supabase
      .channel(`orders_reports_${organization.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `org_id=eq.${organization.id}`
      }, () => {
        loadStats();
      })
      .subscribe();

    const itemsChannel = supabase
      .channel(`items_reports_${organization.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'items',
        filter: `org_id=eq.${organization.id}`
      }, () => {
        loadStats();
      })
      .subscribe();

    const scanLogsChannel = supabase
      .channel(`scan_logs_reports_${organization.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'scan_logs',
        filter: `org_id=eq.${organization.id}`
      }, () => {
        loadStats();
      })
      .subscribe();

    const historyChannel = supabase
      .channel(`history_reports_${organization.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'item_history',
        filter: `org_id=eq.${organization.id}`
      }, () => {
        loadStats();
      })
      .subscribe();

    return () => {
      ordersChannel.unsubscribe();
      itemsChannel.unsubscribe();
      scanLogsChannel.unsubscribe();
      historyChannel.unsubscribe();
    };
  }, [organization?.id]);

  const loadStats = async () => {
    if (!organization?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);

    // CRITICAL: All queries MUST filter by org_id for multi-tenant isolation
    const { data: orders } = await supabase
      .from('orders')
      .select('*')
      .eq('org_id', organization.id);

    const { data: items } = await supabase
      .from('items')
      .select('*, orders(tray_location)')
      .eq('org_id', organization.id);

    const { data: history } = await supabase
      .from('item_history')
      .select('*')
      .eq('org_id', organization.id)
      .order('created_at', { ascending: false })
      .limit(20);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data: todayScans } = await supabase
      .from('scan_logs')
      .select('*')
      .eq('org_id', organization.id)
      .gte('scanned_at', today.toISOString());

    if (orders && items) {
      const itemsPerLocation: { [key: string]: number } = {};
      const ordersByStatus: { [key: string]: number } = {};
      const itemsByCondition: { [key: string]: number } = {};

      orders.forEach(order => {
        ordersByStatus[order.status] = (ordersByStatus[order.status] || 0) + 1;
      });

      items.forEach(item => {
        const location = item.location || item.orders?.tray_location || 'Unknown';
        itemsPerLocation[location] = (itemsPerLocation[location] || 0) + 1;
        itemsByCondition[item.condition] = (itemsByCondition[item.condition] || 0) + 1;
      });

      const completedOrders = orders.filter(o => o.status === 'complete').length;
      const packingEfficiency = orders.length > 0 ? (completedOrders / orders.length) * 100 : 0;
      const averageItemsPerOrder = orders.length > 0 ? items.length / orders.length : 0;

      setStats({
        totalOrders: orders.length,
        totalItems: items.length,
        itemsPerLocation,
        ordersByStatus,
        itemsByCondition,
        packingEfficiency: Math.round(packingEfficiency),
        averageItemsPerOrder: Math.round(averageItemsPerOrder * 10) / 10,
        damagedItems: items.filter(i => i.condition === 'damaged').length,
        missingItems: items.filter(i => i.condition === 'missing').length,
        todayScans: todayScans?.length || 0,
        recentActivity: history || []
      });
    }

    setLoading(false);
  };

  const topLocations = Object.entries(stats.itemsPerLocation)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  const handleExportCSV = () => {
    const data = prepareReportData('operations', stats);
    exportToCSV(data, `operations-report-${new Date().toISOString().split('T')[0]}`);
  };

  const handleExportPDF = () => {
    generatePDFReport(stats, 'Operations Summary');
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-16 sm:h-24 lg:h-36 w-auto flex-shrink-0" />
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 mb-1 sm:mb-2 truncate">Reports & Analytics</h1>
              <p className="text-sm sm:text-base text-gray-600">Comprehensive warehouse performance insights</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button
              onClick={handleExportPDF}
              className="inline-flex items-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg transition-colors"
            >
              <FileText className="w-4 h-4" />
              Export PDF
            </button>
            <button
              onClick={onBack}
              className="bg-slate-600 hover:bg-slate-700 text-white px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
            >
              Back to Dashboard
            </button>
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center">
            <Clock className="w-12 h-12 mx-auto mb-4 text-gray-400 animate-spin" />
            <p className="text-gray-600">Loading analytics...</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg p-6 text-gray-900">
                <div className="flex items-center justify-between mb-4">
                  <Package className="w-12 h-12 opacity-80" />
                  <div className="text-right">
                    <div className="text-4xl font-bold">{stats.totalOrders}</div>
                    <div className="text-blue-100 text-sm">Total Orders</div>
                  </div>
                </div>
                <div className="text-sm opacity-90">
                  {stats.averageItemsPerOrder} items per order avg
                </div>
              </div>

              <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg p-6 text-gray-900">
                <div className="flex items-center justify-between mb-4">
                  <TrendingUp className="w-12 h-12 opacity-80" />
                  <div className="text-right">
                    <div className="text-4xl font-bold">{stats.packingEfficiency}%</div>
                    <div className="text-green-100 text-sm">Efficiency</div>
                  </div>
                </div>
                <div className="text-sm opacity-90">
                  Orders completed successfully
                </div>
              </div>

              <div className="bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl shadow-lg p-6 text-gray-900">
                <div className="flex items-center justify-between mb-4">
                  <BarChart3 className="w-12 h-12 opacity-80" />
                  <div className="text-right">
                    <div className="text-4xl font-bold">{stats.todayScans}</div>
                    <div className="text-orange-100 text-sm">Today's Scans</div>
                  </div>
                </div>
                <div className="text-sm opacity-90">
                  Scan activity today
                </div>
              </div>

              <div className="bg-gradient-to-br from-red-500 to-red-600 rounded-xl shadow-lg p-6 text-gray-900">
                <div className="flex items-center justify-between mb-4">
                  <AlertTriangle className="w-12 h-12 opacity-80" />
                  <div className="text-right">
                    <div className="text-4xl font-bold">{stats.damagedItems + stats.missingItems}</div>
                    <div className="text-red-100 text-sm">Issues</div>
                  </div>
                </div>
                <div className="text-sm opacity-90">
                  {stats.damagedItems} damaged, {stats.missingItems} missing
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <div className="bg-white rounded-xl shadow-lg p-6">
                <div className="flex items-center gap-3 mb-6">
                  <BarChart3 className="w-6 h-6 text-blue-600" />
                  <h2 className="text-xl font-bold text-gray-900">Order Status Breakdown</h2>
                </div>

                <div className="space-y-4">
                  {Object.entries(stats.ordersByStatus).map(([status, count]) => {
                    const percentage = (count / stats.totalOrders) * 100;
                    const colors: Record<string, string> = {
                      pending: 'bg-gray-500',
                      in_tray: 'bg-blue-500',
                      ready_to_box: 'bg-yellow-500',
                      packing: 'bg-orange-500',
                      complete: 'bg-green-500'
                    };

                    return (
                      <div key={status}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-semibold text-gray-700 capitalize">
                            {status.replace('_', ' ')}
                          </span>
                          <span className="text-sm font-bold text-gray-900">{count} ({Math.round(percentage)}%)</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-3">
                          <div
                            className={`${colors[status]} h-3 rounded-full transition-all duration-500`}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Package className="w-6 h-6 text-green-600" />
                  <h2 className="text-xl font-bold text-gray-900">Item Condition Report</h2>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {Object.entries(stats.itemsByCondition).map(([condition, count]) => {
                    const colors: Record<string, string> = {
                      good: 'from-green-400 to-green-500',
                      damaged: 'from-red-400 to-red-500',
                      missing: 'from-orange-400 to-orange-500',
                      hold: 'from-yellow-400 to-yellow-500'
                    };

                    const icons: Record<string, typeof CheckCircle> = {
                      good: CheckCircle,
                      damaged: AlertTriangle,
                      missing: Package,
                      hold: Clock
                    };

                    const Icon = icons[condition] || Package;

                    return (
                      <div key={condition} className={`bg-gradient-to-br ${colors[condition]} rounded-lg p-4 text-gray-900`}>
                        <Icon className="w-8 h-8 mb-2 opacity-80" />
                        <div className="text-3xl font-bold mb-1">{count}</div>
                        <div className="text-sm opacity-90 capitalize">{condition}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <div className="bg-white rounded-xl shadow-lg p-6">
                <div className="flex items-center gap-3 mb-6">
                  <MapPin className="w-6 h-6 text-teal-600" />
                  <h2 className="text-xl font-bold text-gray-900">Top Locations by Item Count</h2>
                </div>

                <div className="space-y-3">
                  {topLocations.length === 0 ? (
                    <p className="text-gray-700 text-center py-8">No location data available</p>
                  ) : (
                    topLocations.map(([location, count], index) => (
                      <div key={location} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-gray-900 ${
                          index === 0 ? 'bg-yellow-500' :
                          index === 1 ? 'bg-gray-400' :
                          index === 2 ? 'bg-orange-400' :
                          'bg-gray-300'
                        }`}>
                          {index + 1}
                        </div>
                        <div className="flex-1">
                          <div className="font-semibold text-gray-900">{location}</div>
                        </div>
                        <div className="text-lg font-bold text-gray-900">{count}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Clock className="w-6 h-6 text-indigo-600" />
                  <h2 className="text-xl font-bold text-gray-900">Recent Activity</h2>
                </div>

                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {stats.recentActivity.length === 0 ? (
                    <p className="text-gray-700 text-center py-8">No recent activity</p>
                  ) : (
                    stats.recentActivity.map((activity) => (
                      <div key={activity.id} className="p-3 bg-gray-50 rounded-lg border-l-4 border-blue-500">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-semibold text-gray-900 capitalize">{activity.action}</span>
                          <span className="text-xs text-gray-500">
                            {new Date(activity.created_at).toLocaleTimeString()}
                          </span>
                        </div>
                        {activity.notes && (
                          <div className="text-xs text-gray-600">{activity.notes}</div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-lg p-6">
              <div className="flex items-center gap-3 mb-6">
                <Users className="w-6 h-6 text-blue-600" />
                <h2 className="text-xl font-bold text-gray-900">Summary Statistics</h2>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg text-center">
                  <div className="text-3xl font-bold text-blue-900 mb-2">{stats.totalItems}</div>
                  <div className="text-sm text-blue-700 font-semibold">Total Items</div>
                </div>

                <div className="bg-green-50 p-4 rounded-lg text-center">
                  <div className="text-3xl font-bold text-green-900 mb-2">
                    {Object.keys(stats.itemsPerLocation).length}
                  </div>
                  <div className="text-sm text-green-700 font-semibold">Active Locations</div>
                </div>

                <div className="bg-orange-50 p-4 rounded-lg text-center">
                  <div className="text-3xl font-bold text-orange-900 mb-2">
                    {stats.itemsByCondition.good || 0}
                  </div>
                  <div className="text-sm text-orange-700 font-semibold">Good Condition</div>
                </div>

                <div className="bg-red-50 p-4 rounded-lg text-center">
                  <div className="text-3xl font-bold text-red-900 mb-2">
                    {stats.ordersByStatus.packing || 0}
                  </div>
                  <div className="text-sm text-red-700 font-semibold">Currently Packing</div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
