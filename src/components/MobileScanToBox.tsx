import { useState, useEffect } from 'react';
import { Box, ArrowDown, CheckCircle, PackageOpen, List, Volume2, Camera, Lightbulb, Home, BarChart3 } from 'lucide-react';
import { supabase, Item, Order } from '../lib/supabase';
import { voiceService } from '../utils/voiceService';
import { audioFeedbackService } from '../utils/audioFeedbackService';
import { visualFeedbackService } from '../utils/visualFeedbackService';
import { contextAwareFeedback } from '../utils/contextAwareFeedback';
import { achievementSystem } from '../utils/achievementSystem';
import CameraScannerModal from './CameraScannerModal';
import ScanResultOverlay from './ScanResultOverlay';
import AchievementBadge from './AchievementBadge';
import TrackingVerificationModal from './TrackingVerificationModal';
import { useOrganization } from '../contexts/OrganizationContext';
import { useRealtimeSync } from '../hooks/useRealtimeSync';

interface ScanLog {
  id: string;
  result: 'success' | 'duplicate' | 'not_found';
  item_id?: string;
  order_id?: string;
  scan_type: string;
  scanned_at: string;
  items?: Item;
  orders?: Order;
}

interface ItemWithOrder extends Item {
  orders?: Order;
}

interface OrderWithItems extends Order {
  items?: Item[];
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: 'award' | 'zap' | 'target' | 'trending' | 'star' | 'crown';
  color: string;
  unlocked: boolean;
}

export default function MobileScanToBox() {
  const { organization } = useOrganization();
  const { subscribe } = useRealtimeSync();
  const [recentScans, setRecentScans] = useState<ScanLog[]>([]);
  const [floorItems, setFloorItems] = useState<ItemWithOrder[]>([]);
  const [pendingTrackingOrders, setPendingTrackingOrders] = useState<OrderWithItems[]>([]);
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [scanResult] = useState<{ result: 'success' | 'error' | 'duplicate' | null; message: string; itemNumber?: string }>({ result: null, message: '', itemNumber: '' });
  const [contextualTip, setContextualTip] = useState<string | null>(null);
  const [unlockedAchievement, setUnlockedAchievement] = useState<Achievement | null>(null);
  const [volume, setVolume] = useState(100);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [showProgress, setShowProgress] = useState(true);
  const [stats, setStats] = useState({ totalScanned: 0, completed: 0, floorItemsActive: 0, pendingTracking: 0 });
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [selectedOrderForTracking, setSelectedOrderForTracking] = useState<OrderWithItems | null>(null);

  useEffect(() => {
    loadRecentScans();
    loadFloorItems();
    loadPendingTrackingOrders();
    loadStats();

    achievementSystem.onAchievementUnlocked((achievement) => {
      setUnlockedAchievement(achievement);
      audioFeedbackService.playCelebrationSound();
      visualFeedbackService.createConfetti();
    });

    const tipInterval = setInterval(async () => {
      const tip = await contextAwareFeedback.getContextualTip();
      setContextualTip(tip);
      if (tip) {
        setTimeout(() => setContextualTip(null), 8000);
      }
    }, 30000);

    const unsubscribeScans = subscribe('scan_completed', async (event) => {
      if (event.payload.scan_type === 'to_box' || event.payload.scan_type === 'to_tray') {
        const { data: scanWithDetails } = await supabase
          .from('scan_logs')
          .select('*, items(*), orders(*)')
          .eq('id', event.payload.id)
          .maybeSingle();

        if (scanWithDetails && scanWithDetails.scan_type === 'to_box') {
          speakScanResult(scanWithDetails);
          setRecentScans(prev => [scanWithDetails, ...prev.slice(0, 4)]);
        }

        loadRecentScans();
        loadStats();
      }
    });

    const unsubscribeItems = subscribe('item_updated', () => {
      loadRecentScans();
      loadFloorItems();
      loadPendingTrackingOrders();
      loadStats();
    });

    const unsubscribeOrders = subscribe('order_updated', () => {
      loadPendingTrackingOrders();
      loadStats();
    });

    return () => {
      unsubscribeScans();
      unsubscribeItems();
      unsubscribeOrders();
      clearInterval(tipInterval);
      visualFeedbackService.cleanup();
    };
  }, [subscribe]);

  useEffect(() => {
    voiceService.setVolume(volume / 100);
    audioFeedbackService.setVolume(volume / 100);
  }, [volume]);

  const loadRecentScans = async () => {
    if (!organization) return;

    const { data } = await supabase
      .from('scan_logs')
      .select('*, items(*), orders(*)')
      .eq('scan_type', 'to_box')
      .eq('org_id', organization.id)
      .order('scanned_at', { ascending: false })
      .limit(5);

    if (data) {
      setRecentScans(data);
    }
  };

  const loadFloorItems = async () => {
    if (!organization) return;

    const { data } = await supabase
      .from('items')
      .select('*, orders(*)')
      .eq('is_floor_item', true)
      .eq('org_id', organization.id)
      .neq('status', 'packed')
      .order('created_at', { ascending: false });

    if (data) {
      setFloorItems(data);
    }
  };

  const loadPendingTrackingOrders = async () => {
    if (!organization) return;

    const { data } = await supabase
      .from('orders')
      .select('*, items:items(*)')
      .eq('status', 'complete')
      .eq('org_id', organization.id)
      .in('verification_status', ['pending', 'mismatch'])
      .order('completed_at', { ascending: false });

    if (data) {
      const ordersNeedingVerification = data.filter(order => {
        const allItems = order.items || [];
        const packedItems = allItems.filter((item: Item) => item.status === 'packed');
        return allItems.length > 0 && packedItems.length === allItems.length;
      });
      setPendingTrackingOrders(ordersNeedingVerification);
    }
  };

  const loadStats = async () => {
    if (!organization) return;

    const { data: scans } = await supabase
      .from('scan_logs')
      .select('*')
      .eq('scan_type', 'to_box')
      .eq('org_id', organization.id);

    const { data: orders } = await supabase
      .from('orders')
      .select('*')
      .eq('status', 'complete')
      .eq('org_id', organization.id);

    setStats({
      totalScanned: scans?.filter(s => s.result === 'success').length || 0,
      completed: orders?.length || 0,
      floorItemsActive: floorItems.length,
      pendingTracking: pendingTrackingOrders.length
    });
  };

  const handleEnableVoice = () => {
    voiceService.speak('Voice feedback enabled', true);
    setVoiceEnabled(true);
  };

  const handleCameraScan = () => {
    voiceService.speak('Camera scan detected');
    setShowCameraScanner(false);
  };

  const handleVerifyTracking = (order: OrderWithItems) => {
    setSelectedOrderForTracking(order);
    setShowTrackingModal(true);
  };

  const handleTrackingVerified = async () => {
    if (!selectedOrderForTracking) return;

    await supabase
      .from('orders')
      .update({
        tracking_scanned_at: new Date().toISOString(),
        verification_status: 'verified'
      })
      .eq('id', selectedOrderForTracking.id);

    setShowTrackingModal(false);
    setSelectedOrderForTracking(null);
    loadPendingTrackingOrders();
    loadStats();
  };

  const handleTrackingCancelled = () => {
    setShowTrackingModal(false);
    setSelectedOrderForTracking(null);
  };

  const speakScanResult = async (scanLog: ScanLog) => {
    if (scanLog.result === 'not_found') {
      voiceService.speak('Item not found', true);
      audioFeedbackService.playErrorAlert();
      if (navigator.vibrate) navigator.vibrate(200);
      return;
    }

    if (!scanLog.item_id || !scanLog.order_id) return;

    const { data: orderItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', scanLog.order_id);

    if (!orderItems) return;

    const remaining = orderItems.filter(i => i.status !== 'packed').length;

    if (scanLog.result === 'duplicate') {
      const { data: allOrders } = await supabase
        .from('orders')
        .select('*')
        .neq('status', 'pending')
        .order('customer_number');

      if (allOrders) {
        const boxIndex = allOrders.findIndex(o => o.id === scanLog.order_id) + 1;
        voiceService.speak(
          `Already packed. Box ${boxIndex}. ${remaining} remaining`,
          true
        );
      } else {
        voiceService.speak('Already packed', true);
      }
      if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
      return;
    }

    if (scanLog.result === 'success' && scanLog.orders) {
      voiceService.speak(
        `${scanLog.orders.user_id}. ${remaining} remaining`,
        true
      );
      audioFeedbackService.playSuccessChime();
      if (navigator.vibrate) navigator.vibrate(50);

      if (remaining === 0) {
        setTimeout(() => {
          voiceService.speak('Order complete');
          audioFeedbackService.playCelebrationSound();
          if (navigator.vibrate) navigator.vibrate([100, 50, 100, 50, 100]);
        }, 1500);
      }
    }
  };

  if (!supabase) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="text-gray-900 text-center">
          <p className="text-xl font-bold mb-2">Configuration Error</p>
          <p className="text-gray-500">Supabase is not configured</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="w-full">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-20 w-auto max-w-[80px] flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h1 className="text-xl font-bold text-gray-900 truncate">Box Scanning</h1>
                <p className="text-gray-700 text-xs truncate">Monitor packing progress</p>
              </div>
            </div>
            <button
              onClick={() => window.location.href = '/'}
              className="p-3 bg-slate-600 hover:bg-slate-700 text-white rounded-lg transition-colors"
            >
              <Home className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2 mb-4">
            <button
              onClick={() => window.location.href = '/mobile'}
              className="py-2 bg-blue-600 hover:bg-blue-700 text-gray-900 rounded-lg font-semibold transition-colors flex flex-col items-center justify-center gap-1 text-xs"
            >
              <PackageOpen className="w-4 h-4" />
              Tray
            </button>
            <button
              onClick={() => window.location.href = '/mobile-items'}
              className="py-2 bg-slate-600 hover:bg-gray-200 text-white rounded-lg font-semibold transition-colors flex flex-col items-center justify-center gap-1 text-xs"
            >
              <List className="w-4 h-4" />
              Items
            </button>
            <button
              onClick={() => window.location.href = '/mobile-boxes'}
              className="py-2 bg-orange-600 hover:bg-orange-700 text-gray-900 rounded-lg font-semibold transition-colors flex flex-col items-center justify-center gap-1 text-xs"
            >
              <Box className="w-4 h-4" />
              Boxes
            </button>
            <button
              onClick={() => setShowCameraScanner(true)}
              className="py-2 bg-purple-600 hover:bg-purple-700 text-gray-900 rounded-lg font-semibold transition-colors flex flex-col items-center justify-center gap-1 text-xs"
            >
              <Camera className="w-4 h-4" />
              Camera
            </button>
          </div>
        </div>

        <div className="mb-4 bg-white border-2 border-gray-200 rounded-xl p-4 shadow-lg">
          <button
            onClick={() => {
              if (!voiceEnabled) {
                handleEnableVoice();
              } else {
                voiceService.speak('Voice feedback disabled', true);
                setVoiceEnabled(false);
              }
            }}
            className={`w-full py-4 rounded-xl font-bold text-lg transition-all flex items-center justify-center gap-3 shadow-md ${
              voiceEnabled
                ? 'bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white'
                : 'bg-gray-300 hover:bg-gray-400 text-gray-700 animate-pulse'
            }`}
          >
            <Volume2 className="w-6 h-6" />
            <span>{voiceEnabled ? 'Voice Feedback: ON' : 'TAP TO ENABLE VOICE FEEDBACK'}</span>
          </button>

          {voiceEnabled && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                  <Volume2 className="w-4 h-4" />
                  Volume: {volume}%
                </label>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={volume}
                onChange={(e) => setVolume(parseInt(e.target.value))}
                className="w-full h-3 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #16a34a 0%, #16a34a ${volume}%, #e5e7eb ${volume}%, #e5e7eb 100%)`
                }}
              />
              <div className="flex justify-between mt-1 text-xs text-gray-500">
                <span>0%</span>
                <span>100%</span>
              </div>
            </div>
          )}
        </div>

        {contextualTip && (
          <div className="mb-4 bg-gradient-to-r from-yellow-900 to-yellow-800 border-2 border-yellow-600 rounded-lg p-3 animate-pulse">
            <div className="flex items-start gap-2">
              <Lightbulb className="w-5 h-5 text-yellow-300 flex-shrink-0 mt-0.5" />
              <p className="text-yellow-100 text-sm font-semibold">{contextualTip}</p>
            </div>
          </div>
        )}

        {showProgress && (
          <div className="mb-4">
            <button
              onClick={() => setShowProgress(!showProgress)}
              className="w-full mb-2 flex items-center justify-between px-3 py-2 bg-white border-2 border-gray-200 rounded-lg text-gray-900"
            >
              <span className="text-sm font-semibold flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Session Stats
              </span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-slate-950 border-2 border-purple-700 rounded-lg p-2 text-center">
                <div className="text-xl font-bold text-purple-400">{stats.totalScanned}</div>
                <div className="text-[10px] text-gray-500">Scanned</div>
              </div>
              <div className="bg-slate-950 border-2 border-green-700 rounded-lg p-2 text-center">
                <div className="text-xl font-bold text-green-400">{stats.completed}</div>
                <div className="text-[10px] text-gray-500">Complete</div>
              </div>
              <div className="bg-slate-950 border-2 border-orange-700 rounded-lg p-2 text-center">
                <div className="text-xl font-bold text-orange-400">{stats.floorItemsActive}</div>
                <div className="text-[10px] text-gray-500">Floor Items</div>
              </div>
              <div className="bg-slate-950 border-2 border-yellow-700 rounded-lg p-2 text-center">
                <div className="text-xl font-bold text-yellow-400">{stats.pendingTracking}</div>
                <div className="text-[10px] text-gray-500">Need Tracking</div>
              </div>
            </div>
          </div>
        )}

        {floorItems.length > 0 && (
          <div className="mb-6 bg-gradient-to-br from-orange-900 to-orange-800 border-4 border-orange-600 rounded-2xl p-6 animate-pulse shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-orange-700 rounded-full flex items-center justify-center">
                  <ArrowDown className="w-6 h-6 text-orange-200" />
                </div>
                <div>
                  <div className="text-xl font-bold text-gray-900">
                    {floorItems.length} Floor Item{floorItems.length > 1 ? 's' : ''}
                  </div>
                  <div className="text-xs text-orange-200">Ready to collect</div>
                </div>
              </div>
              <div className="text-5xl font-bold text-orange-200">
                {floorItems.length}
              </div>
            </div>

            <div className="space-y-2 mt-4">
              {floorItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-orange-950/50 border-2 border-orange-700 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-2 gap-2 min-w-0">
                    <span className="text-gray-900 font-bold text-lg truncate min-w-0 flex-1">
                      {item.item_number}
                    </span>
                    <span className="text-xs px-3 py-1 rounded-full font-semibold bg-orange-600 text-white flex-shrink-0 whitespace-nowrap">
                      FLOOR
                    </span>
                  </div>
                  {item.orders && (
                    <div className="text-sm text-orange-200 min-w-0">
                      <div className="font-semibold truncate">User: {item.orders.user_id}</div>
                      <div className="text-orange-300 truncate">Customer #{item.orders.customer_number}</div>
                      <div className="text-orange-300 truncate">Tray {item.orders.tray_location}</div>
                    </div>
                  )}
                  <div className="mt-3 pt-3 border-t border-orange-700">
                    <div className="text-orange-200 text-xs font-semibold flex items-center gap-2">
                      <ArrowDown className="w-4 h-4 flex-shrink-0" />
                      <span className="truncate">Collect this item before completing the box</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {floorItems.length === 0 && (
          <div className="mb-6 bg-slate-950 border-2 border-green-700 rounded-xl p-6">
            <div className="flex items-center justify-center gap-3">
              <CheckCircle className="w-8 h-8 text-green-400" />
              <div className="text-gray-900 text-lg font-semibold">No floor items to collect</div>
            </div>
          </div>
        )}

        {pendingTrackingOrders.length > 0 && (
          <div className="mb-6 bg-gradient-to-br from-yellow-900 to-yellow-800 border-4 border-yellow-500 rounded-2xl p-6 animate-pulse shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-yellow-600 rounded-full flex items-center justify-center">
                  <Box className="w-6 h-6 text-yellow-100" />
                </div>
                <div>
                  <div className="text-xl font-bold text-gray-900">
                    {pendingTrackingOrders.length} Box{pendingTrackingOrders.length > 1 ? 'es' : ''} Need Tracking Verification
                  </div>
                  <div className="text-xs text-yellow-200">Scan tracking number to complete</div>
                </div>
              </div>
              <div className="text-5xl font-bold text-yellow-200">
                {pendingTrackingOrders.length}
              </div>
            </div>

            <div className="space-y-2 mt-4">
              {pendingTrackingOrders.map((order, index: number) => (
                <div
                  key={order.id}
                  className="bg-yellow-950/50 border-2 border-yellow-600 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-2 gap-2 min-w-0">
                    <span className="text-gray-900 font-bold text-lg truncate min-w-0 flex-1">
                      Box {index + 1}: {order.user_id}
                    </span>
                    <span className="text-xs px-2 py-1 rounded-full font-semibold bg-yellow-500 text-yellow-950 flex-shrink-0 whitespace-nowrap">
                      VERIFY
                    </span>
                  </div>
                  <div className="text-sm text-yellow-200 min-w-0">
                    <div className="font-semibold truncate">Customer #{order.customer_number}</div>
                    <div className="text-yellow-300 truncate">Items: {order.items?.length || 0} (All Packed)</div>
                    {order.tracking_number && (
                      <div className="text-yellow-300 truncate mt-1 font-mono text-xs">
                        Tracking: {order.tracking_number}
                      </div>
                    )}
                  </div>
                  <div className="mt-3 pt-3 border-t border-yellow-600">
                    <button
                      onClick={() => handleVerifyTracking(order)}
                      className="w-full px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-colors flex items-center justify-center gap-2"
                    >
                      <CheckCircle className="w-4 h-4" />
                      Scan Tracking Number
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white border-2 border-gray-200 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 rounded-full bg-purple-500"></div>
            <h2 className="text-xl font-bold text-gray-900">Recent Box Scans</h2>
          </div>

          <div className="space-y-3">
            {recentScans.length === 0 ? (
              <div className="text-center py-8 text-gray-600">No scans yet</div>
            ) : (
              recentScans.map((scan) => (
                <div
                  key={scan.id}
                  className={`p-4 rounded-xl border-2 ${
                    scan.result === 'success'
                      ? 'bg-green-900/30 border-green-700'
                      : scan.result === 'duplicate'
                      ? 'bg-yellow-900/30 border-yellow-700'
                      : 'bg-red-900/30 border-red-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-gray-900 font-bold text-lg truncate min-w-0">
                      {scan.items?.item_number || 'Unknown'}
                    </span>
                    <span className={`text-xs px-3 py-1 rounded-full font-semibold flex-shrink-0 ${
                      scan.result === 'success'
                        ? 'bg-green-600 text-white'
                        : scan.result === 'duplicate'
                        ? 'bg-yellow-600 text-white'
                        : 'bg-red-600 text-white'
                    }`}>
                      {scan.result.toUpperCase()}
                    </span>
                  </div>
                  {scan.orders && (
                    <div className="text-sm text-gray-600 min-w-0">
                      <div className="font-semibold truncate">{scan.orders.user_id}</div>
                      <div className="text-gray-500 truncate">
                        Customer #{scan.orders.customer_number}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-6 text-center text-gray-600 text-sm">
          <p>This page syncs in real-time with your PC</p>
          <p className="mt-1">Scanning to box on PC updates here instantly</p>
          {pendingTrackingOrders.length > 0 && (
            <p className="mt-2 text-yellow-500 font-semibold">⚠ {pendingTrackingOrders.length} box{pendingTrackingOrders.length > 1 ? 'es' : ''} waiting for tracking verification</p>
          )}
        </div>
      </div>

      {showCameraScanner && (
        <CameraScannerModal
          isOpen={showCameraScanner}
          onScan={handleCameraScan}
          onClose={() => setShowCameraScanner(false)}
        />
      )}

      {scanResult.result && (
        <ScanResultOverlay
          result={scanResult.result}
          message={scanResult.message}
          itemNumber={scanResult.itemNumber}
        />
      )}

      {unlockedAchievement && (
        <AchievementBadge
          achievement={unlockedAchievement}
          onClose={() => setUnlockedAchievement(null)}
        />
      )}

      {showTrackingModal && selectedOrderForTracking && (
        <TrackingVerificationModal
          order={selectedOrderForTracking}
          items={selectedOrderForTracking.items || []}
          onVerified={handleTrackingVerified}
          onCancel={handleTrackingCancelled}
        />
      )}
    </div>
  );
}
