import { useState, useEffect } from 'react';
import {
  Package,
  Scan,
  Box,
  MessageSquare,
  Warehouse,
  List,
  BarChart3,
  Radio,
  DollarSign,
  Hash,
  ShoppingBag,
  Menu,
  X,
  Upload,
  CheckCircle,
  Clock,
  FileText,
  Trash2,
  Edit,
  TrendingUp,
  Bell,
  Scale,
  Sparkles,
  MapPin
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';
import { useProgress } from '../contexts/ProgressContext';
import { useRealtimeSync } from '../hooks/useRealtimeSync';

export default function MobileDashboard() {
  const { organization } = useOrganization();
  const { metrics: progressMetrics } = useProgress();
  const { subscribe } = useRealtimeSync();
  const [showMenu, setShowMenu] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearing, setClearing] = useState(false);

  const stats = {
    totalOrders: progressMetrics.totalOrders,
    pending: progressMetrics.pendingOrders,
    inTray: progressMetrics.inTrayOrders,
    readyToBox: progressMetrics.readyToBoxOrders,
    packing: progressMetrics.packingOrders,
    complete: progressMetrics.completeOrders,
    totalItems: progressMetrics.totalItems,
    itemsInTray: progressMetrics.itemsInTray,
    itemsPacked: progressMetrics.itemsPacked,
    damagedItems: progressMetrics.damagedItems,
    totalBoxes: progressMetrics.totalBoxes
  };

  const progressPercentage = progressMetrics.overallProgress;

  useEffect(() => {
    const unsubscribeScans = subscribe('scan_completed', () => {
      // Progress metrics will update automatically via ProgressContext
    });

    const unsubscribeItems = subscribe('item_updated', () => {
      // Progress metrics will update automatically via ProgressContext
    });

    const unsubscribeOrders = subscribe('order_updated', () => {
      // Progress metrics will update automatically via ProgressContext
    });

    return () => {
      unsubscribeScans();
      unsubscribeItems();
      unsubscribeOrders();
    };
  }, [subscribe]);

  const handleClearData = async () => {
    if (!organization?.id) {
      alert('Organization not loaded. Please refresh the page.');
      return;
    }

    setClearing(true);
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error('Authentication error. Please log out and log back in.');
      }

      const clearResponse = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/clear-all-orders`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!clearResponse.ok) {
        const errorData = await clearResponse.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(`Failed to clear data: ${errorData.error || errorData.details || 'Unknown error'}`);
      }

      const result = await clearResponse.json();

      if (result.organization_id !== organization.id) {
        throw new Error('Data clear mismatch: wrong organization!');
      }

      alert(`Successfully cleared ${result.deleted.orders} orders and ${result.deleted.items} items for ${result.organization_name}`);
      setShowClearModal(false);
      window.location.href = '/?view=upload';
    } catch (error) {
      console.error('[MobileDashboard] Error clearing data:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert(`Failed to clear data: ${errorMessage}`);
    } finally {
      setClearing(false);
    }
  };

  const navigationItems = [
    { id: 'upload', label: 'Upload Orders', icon: Upload, path: '/' },
    { id: 'dashboard', label: 'Dashboard', icon: Package, path: '/' },
    { id: 'scan-tray', label: 'Scan to Tray (Desktop)', icon: Scan, path: '/' },
    { id: 'scan-box', label: 'Scan to Box', icon: Box, path: '/mobile-box' },
    { id: 'items', label: 'Items', icon: List, path: '/mobile-items' },
    { id: 'boxes', label: 'Boxes', icon: Box, path: '/mobile-boxes' },
    { id: 'whatnot', label: 'Whatnot Messages', icon: MessageSquare, path: '/' },
    { id: 'warehouse', label: 'Warehouse', icon: Warehouse, path: '/' },
    { id: 'reports', label: 'Reports', icon: BarChart3, path: '/' },
    { id: 'broadcast', label: 'Broadcast', icon: Radio, path: '/' },
    { id: 'postage', label: 'Postage', icon: DollarSign, path: '/' },
    { id: 'barcodes', label: 'Barcodes', icon: Hash, path: '/' },
    { id: 'products', label: 'Product Lister', icon: ShoppingBag, path: '/' }
  ];

  const handleNavigate = (item: typeof navigationItems[0]) => {
    if (item.path === '/') {
      window.location.href = `/?view=${item.id}`;
    } else {
      window.location.href = item.path;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-primary">
      <div className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Logo" className="h-12 w-auto flex-shrink-0" />
            <div className="min-w-0">
              <h1 className="text-base font-bold text-gray-900 truncate">Whatnot Scanner</h1>
              <p className="text-xs text-gray-600 truncate">Mobile Dashboard</p>
            </div>
          </div>
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors flex-shrink-0"
          >
            {showMenu ? <X className="w-6 h-6 text-gray-700" /> : <Menu className="w-6 h-6 text-gray-700" />}
          </button>
        </div>
      </div>

      {showMenu && (
        <div className="fixed inset-0 z-40 bg-white overflow-y-auto">
          <div className="px-4 pt-20 pb-6">
            <div className="space-y-2">
              {navigationItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      handleNavigate(item);
                      setShowMenu(false);
                    }}
                    className="w-full p-4 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl transition-all flex items-center gap-3 active:scale-[0.98]"
                  >
                    <Icon className="w-5 h-5 text-gray-700 flex-shrink-0" />
                    <span className="text-sm font-medium text-gray-900 truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="p-4 max-w-7xl mx-auto">
        <div className="mb-6">
          <div className="flex flex-col items-center gap-3 mb-4">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-24 w-auto" />
            <div className="text-center">
              <h1 className="text-heading-2 text-gray-900 mb-2">Whatnot Scanning System</h1>
              <p className="text-gray-600 text-sm">Real-time order tracking and management</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="card-stat p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <FileText className="w-5 h-5 text-blue-600" />
              </div>
              <span className="text-2xl font-bold text-gray-900">{stats.totalOrders}</span>
            </div>
            <h3 className="text-gray-600 font-semibold text-sm">Number of Customers</h3>
          </div>

          <div className="card-stat p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                <Clock className="w-5 h-5 text-yellow-600" />
              </div>
              <span className="text-2xl font-bold text-gray-900">{stats.pending + stats.inTray}</span>
            </div>
            <h3 className="text-gray-600 font-semibold text-sm">In Progress</h3>
          </div>

          <div className="card-stat p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <Package className="w-5 h-5 text-red-600" />
              </div>
              <span className="text-2xl font-bold text-gray-900">{stats.damagedItems}</span>
            </div>
            <h3 className="text-gray-600 font-semibold text-sm">Damaged Items</h3>
          </div>

          <div className="card-stat p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-green-600" />
              </div>
              <span className="text-2xl font-bold text-gray-900">{stats.complete}</span>
            </div>
            <h3 className="text-gray-600 font-semibold text-sm">Customers Orders Completed</h3>
          </div>

          <button
            onClick={() => setShowClearModal(true)}
            className="col-span-2 bg-red-50 border-2 border-red-200 rounded-xl shadow-lg p-4 hover:bg-red-100 hover:border-red-300 hover:shadow-2xl transition-all"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
            </div>
            <h3 className="text-red-700 font-semibold text-left text-sm">Clear All Data</h3>
            <p className="text-red-600 text-xs mt-1 text-left">For a new upload</p>
          </button>
        </div>

        <div className="card p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold text-gray-900">Overall Progress</h2>
          </div>

          <div className="mb-4">
            <div className="flex justify-between text-xs mb-2">
              <span className="text-gray-600">Orders Completed</span>
              <span className="font-bold text-gray-900">{progressPercentage}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-5">
              <div
                className="bg-gradient-to-r from-blue-500 to-green-500 h-5 rounded-full transition-all duration-1000 flex items-center justify-end pr-2"
                style={{ width: `${progressPercentage}%` }}
              >
                {progressPercentage > 10 && (
                  <span className="text-white text-xs font-bold">{progressPercentage}%</span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="text-xl font-bold text-gray-900">{stats.totalItems}</div>
              <div className="text-xs text-gray-700">Total Items</div>
            </div>
            <div className="bg-blue-50 rounded-lg p-3">
              <div className="text-xl font-bold text-blue-900">{stats.itemsInTray}</div>
              <div className="text-xs text-blue-700">Items in Trays</div>
            </div>
            <div className="bg-green-50 rounded-lg p-3">
              <div className="text-xl font-bold text-green-900">{stats.itemsPacked}</div>
              <div className="text-xs text-green-700">Items Packed</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            onClick={() => window.location.href = '/?view=barcodes'}
            className="bg-gradient-to-r from-teal-600 to-teal-700 text-white rounded-xl p-4 hover:from-teal-700 hover:to-teal-800 transition-all shadow-xl hover:shadow-2xl"
          >
            <Hash className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Barcode Labels</h3>
            <p className="text-teal-100 text-xs">Step 1: Generate barcode labels</p>
          </button>

          <button
            onClick={() => window.location.href = '/?view=upload'}
            className="bg-gradient-to-r from-slate-600 to-slate-700 text-white rounded-xl p-4 hover:from-slate-700 hover:to-slate-800 transition-all shadow-xl hover:shadow-2xl"
          >
            <FileText className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Upload New PDF</h3>
            <p className="text-slate-100 text-xs">Step 2: Upload Whatnot labels</p>
          </button>

          <button
            onClick={() => window.location.href = '/?view=scan-tray'}
            disabled={stats.totalOrders === 0}
            className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl p-4 hover:from-blue-700 hover:to-blue-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xl hover:shadow-2xl"
          >
            <Package className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Scan to Tray</h3>
            <p className="text-blue-100 text-xs">Step 3: Sort to trays</p>
          </button>

          <button
            onClick={() => window.location.href = '/mobile-box'}
            disabled={stats.readyToBox === 0 && stats.packing === 0}
            className="bg-gradient-to-r from-green-600 to-green-700 text-white rounded-xl p-4 hover:from-green-700 hover:to-green-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xl hover:shadow-2xl"
          >
            <Box className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Scan to Box</h3>
            <p className="text-green-100 text-xs">Step 4: Pack boxes</p>
          </button>

          <button
            onClick={() => window.location.href = '/?view=items'}
            className="bg-gradient-to-r from-teal-600 to-teal-700 text-white rounded-xl p-4 hover:from-teal-700 hover:to-teal-800 transition-all shadow-xl hover:shadow-2xl"
          >
            <Edit className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Item Management</h3>
            <p className="text-teal-100 text-xs">View and edit items</p>
          </button>

          <button
            onClick={() => window.location.href = '/?view=boxes'}
            className="bg-gradient-to-r from-orange-600 to-orange-700 text-white rounded-xl p-4 hover:from-orange-700 hover:to-orange-800 transition-all shadow-xl hover:shadow-2xl"
          >
            <Box className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Box Management</h3>
            <p className="text-orange-100 text-xs">Track shipping boxes</p>
          </button>

          <button
            onClick={() => window.location.href = '/?view=reports'}
            disabled={stats.totalOrders === 0}
            className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl p-4 hover:from-blue-700 hover:to-blue-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xl hover:shadow-2xl"
          >
            <TrendingUp className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Reports & Analytics</h3>
            <p className="text-blue-100 text-xs">View performance data</p>
          </button>

          <button
            onClick={() => window.location.href = '/?view=warehouse'}
            disabled={stats.totalOrders === 0}
            className="bg-gradient-to-r from-cyan-600 to-cyan-700 text-white rounded-xl p-4 hover:from-cyan-700 hover:to-cyan-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xl hover:shadow-2xl"
          >
            <MapPin className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Warehouse Locations</h3>
            <p className="text-cyan-100 text-xs">View all locations</p>
          </button>

          <button
            onClick={() => window.location.href = '/?view=broadcast'}
            className="bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl p-4 hover:from-red-700 hover:to-red-800 transition-all shadow-xl hover:shadow-2xl"
          >
            <Bell className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Broadcast Manager</h3>
            <p className="text-red-100 text-xs">Warehouse announcements</p>
          </button>

          <button
            onClick={() => window.location.href = '/?view=postage'}
            className="bg-gradient-to-r from-amber-600 to-amber-700 text-white rounded-xl p-4 hover:from-amber-700 hover:to-amber-800 transition-all shadow-xl hover:shadow-2xl"
          >
            <Scale className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Whatnot Postage</h3>
            <p className="text-amber-100 text-xs">Weight & size calculator</p>
          </button>

          <button
            onClick={() => window.location.href = '/?view=product-lister'}
            className="bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-xl p-4 hover:from-emerald-700 hover:to-emerald-800 transition-all shadow-xl hover:shadow-2xl"
          >
            <Sparkles className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-base font-bold mb-1">Product Lister</h3>
            <p className="text-emerald-100 text-xs">AI descriptions & images</p>
          </button>
        </div>

        <div className="text-center text-gray-400 text-xs py-6 border-t border-gray-200">
          <p>Mobile-optimized interface</p>
          <p className="mt-1">v1.0.0</p>
        </div>
      </div>

      {showClearModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900">Clear All Data?</h2>
            </div>
            <p className="text-gray-600 mb-6 text-sm">
              This will permanently delete all orders, items, boxes, and scan logs from the database. This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowClearModal(false)}
                disabled={clearing}
                className="flex-1 px-4 py-3 bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 transition-colors font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleClearData}
                disabled={clearing}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-semibold disabled:opacity-50"
              >
                {clearing ? 'Clearing...' : 'Clear All Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
