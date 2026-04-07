import { useState, useEffect } from 'react';
import { Package, Box, CheckCircle, Clock, BarChart3, FileText, Trash2, MessageSquare, MapPin, Edit, TrendingUp, Bell, Scale, Hash, Sparkles } from 'lucide-react';
import { supabase, Order, ScanLog } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';
import { useProgress } from '../contexts/ProgressContext';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { useHelpTips } from '../contexts/HelpTipsContext';
import { usePageHelpTips } from '../hooks/usePageHelpTips';
import HelpTipBox from './HelpTipBox';
import HoverHelpWrapper from './HoverHelpWrapper';
import HelpModeIndicator from './HelpModeIndicator';

interface DashboardProps {
  onStartScanning: () => void;
  onStartPacking: () => void;
  onUploadNew: () => void;
  onShowWarehouse: () => void;
  onShowItemManagement: () => void;
  onShowBoxManagement: () => void;
  onShowReports: () => void;
  onShowBroadcast: () => void;
  onShowPostage: () => void;
  onShowBarcodes: () => void;
  onShowProductLister: () => void;
}

export default function EnhancedDashboard({
  onStartScanning,
  onStartPacking,
  onUploadNew,
  onShowWarehouse,
  onShowItemManagement,
  onShowBoxManagement,
  onShowReports,
  onShowBroadcast,
  onShowPostage,
  onShowBarcodes,
  onShowProductLister
}: DashboardProps) {
  const { organization } = useOrganization();
  const { metrics: progressMetrics } = useProgress();
  const { subscribe } = useRealtimeSync();
  const { currentTip, dismissTip } = useHelpTips();
  usePageHelpTips('dashboard');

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

  const [recentScans, setRecentScans] = useState<ScanLog[]>([]);
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    loadRecentScans();

    const unsubscribeScans = subscribe('scan_completed', async (event) => {
      const { data: scanWithDetails } = await supabase
        .from('scan_logs')
        .select('*, items(*), orders(*)')
        .eq('id', event.payload.id)
        .maybeSingle();

      if (scanWithDetails) {
        setRecentScans(prev => [scanWithDetails, ...prev.slice(0, 9)]);
      }
    });

    return () => {
      unsubscribeScans();
    };
  }, [subscribe]);

  const loadRecentScans = async () => {
    if (!organization) return;

    const { data: scans } = await supabase
      .from('scan_logs')
      .select('*, items(*), orders(*)')
      .eq('org_id', organization.id)
      .order('scanned_at', { ascending: false })
      .limit(10);

    if (scans) {
      setRecentScans(scans);
    }
  };

  const progressPercentage = progressMetrics.overallProgress;

  const handleClearData = async () => {
    if (!organization?.id) {
      alert('Organization not loaded. Please refresh the page.');
      return;
    }

    setClearing(true);
    try {
      console.log('[Dashboard] Clearing data for organization:', organization.id, organization.name);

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
        console.error('[Dashboard] Clear failed:', errorData);
        throw new Error(`Failed to clear data: ${errorData.error || errorData.details || 'Unknown error'}`);
      }

      const result = await clearResponse.json();
      console.log('[Dashboard] Clear result:', result);

      // Verify it was for the correct organization
      if (result.organization_id !== organization.id) {
        throw new Error('Data clear mismatch: wrong organization!');
      }

      alert(`Successfully cleared ${result.deleted.orders} orders and ${result.deleted.items} items for ${result.organization_name}`);

      setShowClearModal(false);
      onUploadNew();
    } catch (error) {
      console.error('[Dashboard] Error clearing data:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert(`Failed to clear data: ${errorMessage}`);
    } finally {
      setClearing(false);
    }
  };


  return (
    <div className="min-h-screen bg-gradient-primary p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="flex flex-col md:flex-row items-center gap-4 mb-6">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-24 md:h-32 w-auto" />
            <div className="text-center md:text-left">
              <h1 className="text-heading-1 text-gray-900 mb-2">Whatnot Scanning System</h1>
              <p className="text-gray-600 text-base md:text-lg">Real-time order tracking and management</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 md:gap-6 mb-6 md:mb-8 items-stretch">
          <HoverHelpWrapper helpId="total-customers">
            <div className="card-stat flex flex-col h-[140px]">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <FileText className="w-6 h-6 text-blue-600" />
                </div>
                <span className="text-3xl font-bold text-gray-900">{stats.totalOrders}</span>
              </div>
              <h3 className="text-gray-600 font-semibold">Number of Customers</h3>
            </div>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="in-progress">
            <div className="card-stat flex flex-col h-[140px]">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <Clock className="w-6 h-6 text-yellow-600" />
                </div>
                <span className="text-3xl font-bold text-gray-900">{stats.pending + stats.inTray}</span>
              </div>
              <h3 className="text-gray-600 font-semibold">In Progress</h3>
            </div>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="damaged-items">
            <div className="card-stat flex flex-col h-[140px]">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
                  <Package className="w-6 h-6 text-red-600" />
                </div>
                <span className="text-3xl font-bold text-gray-900">{stats.damagedItems}</span>
              </div>
              <h3 className="text-gray-600 font-semibold">Damaged Items</h3>
            </div>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="completed-orders">
            <div className="card-stat flex flex-col h-[140px]">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>
                <span className="text-3xl font-bold text-gray-900">{stats.complete}</span>
              </div>
              <h3 className="text-gray-600 font-semibold">Customers Orders Completed</h3>
            </div>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="clear-data">
            <button
              onClick={() => setShowClearModal(true)}
              className="bg-red-50 border-2 border-red-200 rounded-xl shadow-lg p-6 hover:bg-red-100 hover:border-red-300 hover:shadow-2xl transition-all cursor-pointer group w-full flex flex-col h-[140px]"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center group-hover:bg-red-200 transition-colors">
                  <Trash2 className="w-6 h-6 text-red-600" />
                </div>
              </div>
              <h3 className="text-red-700 font-semibold text-left">Clear All Data</h3>
              <p className="text-red-600 text-xs mt-1 text-left">For a new upload</p>
            </button>
          </HoverHelpWrapper>
        </div>

        <HoverHelpWrapper helpId="progress-bar">
          <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
            <div className="flex items-center gap-3 mb-6">
              <BarChart3 className="w-6 h-6 text-blue-600" />
              <h2 className="text-xl font-bold text-gray-900">Overall Progress</h2>
            </div>

            <div className="mb-6">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-600">Orders Completed</span>
              <span className="font-bold text-gray-900">{progressPercentage}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-6">
              <div
                className="bg-gradient-to-r from-blue-500 to-green-500 h-6 rounded-full transition-all duration-1000 flex items-center justify-end pr-2"
                style={{ width: `${progressPercentage}%` }}
              >
                {progressPercentage > 10 && (
                  <span className="text-gray-900 text-xs font-bold">{progressPercentage}%</span>
                )}
              </div>
            </div>
          </div>

            <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-4">
              <HoverHelpWrapper helpId="total-items">
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-gray-900">{stats.totalItems}</div>
                  <div className="text-sm text-gray-700">Total Items</div>
                </div>
              </HoverHelpWrapper>
              <HoverHelpWrapper helpId="items-in-tray">
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-blue-900">{stats.itemsInTray}</div>
                  <div className="text-sm text-blue-700">Items in Trays</div>
                </div>
              </HoverHelpWrapper>
              <HoverHelpWrapper helpId="items-packed">
                <div className="bg-green-50 rounded-lg p-4">
                  <div className="text-2xl font-bold text-green-900">{stats.itemsPacked}</div>
                  <div className="text-sm text-green-700">Items Packed</div>
                </div>
              </HoverHelpWrapper>
            </div>
          </div>
        </HoverHelpWrapper>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8 items-stretch">
          <HoverHelpWrapper helpId="barcodes-btn">
            <button
              onClick={onShowBarcodes}
              className="bg-gradient-to-r from-teal-600 to-teal-700 text-white rounded-xl p-6 hover:from-teal-700 hover:to-teal-800 transition-all shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <Hash className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Barcode Labels</h3>
              <p className="text-teal-100 text-sm">Step 1: Generate barcode labels to place on each sold item</p>
            </button>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="upload-orders-btn">
            <button
              onClick={onUploadNew}
              className="bg-gradient-to-r from-slate-600 to-slate-700 text-white rounded-xl p-6 hover:from-slate-700 hover:to-slate-800 transition-all shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <FileText className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Upload New PDF Labels</h3>
              <p className="text-slate-100 text-sm">Step 2: Upload Whatnot shipping & picking labels</p>
            </button>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="scan-to-tray-btn" enabled={stats.totalOrders > 0}>
            <button
              onClick={onStartScanning}
              disabled={stats.totalOrders === 0}
              className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl p-6 hover:from-blue-700 hover:to-blue-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <Package className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Scan to Tray</h3>
              <p className="text-blue-100 text-sm">Step 3: Scan barcode labels to sort orders to customers trays</p>
            </button>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="scan-to-box-btn">
            <button
              onClick={onStartPacking}
              className="bg-gradient-to-r from-green-600 to-green-700 text-white rounded-xl p-6 hover:from-green-700 hover:to-green-800 transition-all shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <Box className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Scan to Box</h3>
              <p className="text-green-100 text-sm">Step 4: Scan items to customers shipping box - zero mistakes</p>
            </button>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="item-management-btn">
            <button
              onClick={onShowItemManagement}
              className="bg-gradient-to-r from-orange-600 to-orange-700 text-white rounded-xl p-6 hover:from-orange-700 hover:to-orange-800 transition-all shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <Edit className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Item Management</h3>
              <p className="text-orange-100 text-sm">View and edit items</p>
            </button>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="box-management-btn">
            <button
              onClick={onShowBoxManagement}
              className="bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl p-6 hover:from-red-700 hover:to-red-800 transition-all shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <Box className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Box Management</h3>
              <p className="text-red-100 text-sm">Track shipping boxes</p>
            </button>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="reports-btn" enabled={stats.totalOrders > 0}>
            <button
              onClick={onShowReports}
              disabled={stats.totalOrders === 0}
              className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-xl p-6 hover:from-blue-700 hover:to-blue-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <TrendingUp className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Reports & Analytics</h3>
              <p className="text-blue-100 text-sm">View performance data</p>
            </button>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="warehouse-btn" enabled={stats.totalOrders > 0}>
            <button
              onClick={onShowWarehouse}
              disabled={stats.totalOrders === 0}
              className="bg-gradient-to-r from-cyan-600 to-cyan-700 text-white rounded-xl p-6 hover:from-cyan-700 hover:to-cyan-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <MapPin className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Warehouse Locations</h3>
              <p className="text-cyan-100 text-sm">View all locations</p>
            </button>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="broadcast-btn">
            <button
              onClick={onShowBroadcast}
              className="bg-gradient-to-r from-rose-600 to-rose-700 text-white rounded-xl p-6 hover:from-rose-700 hover:to-rose-800 transition-all shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <Bell className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Broadcast Manager</h3>
              <p className="text-rose-100 text-sm">Warehouse announcements</p>
            </button>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="postage-btn">
            <button
              onClick={onShowPostage}
              className="bg-gradient-to-r from-amber-600 to-amber-700 text-white rounded-xl p-6 hover:from-amber-700 hover:to-amber-800 transition-all shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <Scale className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Whatnot Postage</h3>
              <p className="text-amber-100 text-sm">Weight & size calculator</p>
            </button>
          </HoverHelpWrapper>

          <HoverHelpWrapper helpId="product-lister-btn">
            <button
              onClick={onShowProductLister}
              className="bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-xl p-6 hover:from-emerald-700 hover:to-emerald-800 transition-all shadow-xl hover:shadow-2xl w-full flex flex-col items-center justify-start h-[180px]"
            >
              <Sparkles className="w-10 h-10 mx-auto mb-3" />
              <h3 className="text-xl font-bold mb-2">Whatnot Product Lister</h3>
              <p className="text-emerald-100 text-sm">AI product descriptions & images</p>
            </button>
          </HoverHelpWrapper>
        </div>

        <HoverHelpWrapper helpId="recent-scans">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Recent Scan Activity</h2>
          <div className="space-y-2">
            {recentScans.length === 0 ? (
              <p className="text-gray-700 text-center py-8">No scan activity yet</p>
            ) : (
              recentScans.map((scan) => (
                <div
                  key={scan.id}
                  className={`flex items-center justify-between p-3 rounded-lg ${
                    scan.result === 'success'
                      ? 'bg-green-50 border border-green-200'
                      : scan.result === 'duplicate'
                      ? 'bg-yellow-50 border border-yellow-200'
                      : 'bg-red-50 border border-red-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {scan.result === 'success' && <CheckCircle className="w-5 h-5 text-green-600" />}
                    {scan.result === 'duplicate' && <Clock className="w-5 h-5 text-yellow-600" />}
                    {scan.result !== 'success' && scan.result !== 'duplicate' && (
                      <Package className="w-5 h-5 text-red-600" />
                    )}
                    <div>
                      <div className="font-semibold text-gray-900">
                        {scan.scan_type === 'to_tray' ? 'Tray Scan' : 'Box Scan'}
                      </div>
                      <div className="text-sm text-gray-600">
                        {scan.items?.item_number || 'Unknown item'}
                        {scan.items?.item_type === 'buy_it_now' && scan.items?.original_description && (
                          <div className="text-xs text-gray-500 mt-1">
                            {scan.items.original_description}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-xs font-semibold uppercase ${
                      scan.result === 'success' ? 'text-green-700' :
                      scan.result === 'duplicate' ? 'text-yellow-700' : 'text-red-700'
                    }`}>
                      {scan.result}
                    </div>
                    <div className="text-xs text-gray-500">
                      {new Date(scan.scanned_at).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        </HoverHelpWrapper>

        {showClearModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full mx-4">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                  <Trash2 className="w-6 h-6 text-red-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Clear All Data?</h2>
              </div>
              <p className="text-gray-600 mb-6">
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

        {currentTip && (
          <HelpTipBox
            tipId={currentTip.id}
            title={currentTip.tip_title}
            content={currentTip.tip_content}
            position={currentTip.position}
            tipType={currentTip.tip_type}
            targetElement={currentTip.element_selector || undefined}
            onDismiss={(tipId) => dismissTip(tipId, false)}
            onDismissForever={(tipId) => dismissTip(tipId, true)}
          />
        )}

        <HelpModeIndicator />
      </div>
    </div>
  );
}
