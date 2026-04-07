import { useState, useEffect, useRef } from 'react';
import { Package, Volume2, RotateCcw, ArrowRight, Home, ArrowDown, Camera, Lightbulb, Undo2, Users, Activity } from 'lucide-react';
import { supabase, Order, Item, ScanLog } from '../lib/supabase';
import { voiceService } from '../utils/voiceService';
import { audioFeedbackService } from '../utils/audioFeedbackService';
import { visualFeedbackService } from '../utils/visualFeedbackService';
import { contextAwareFeedback } from '../utils/contextAwareFeedback';
import { achievementSystem } from '../utils/achievementSystem';
import CameraScannerModal from './CameraScannerModal';
import ScanResultOverlay from './ScanResultOverlay';
import ProgressVisualization from './ProgressVisualization';
import TrayHeatMap from './TrayHeatMap';
import AchievementBadge from './AchievementBadge';
import UndoScanModal from './UndoScanModal';
import { findItemByBarcode } from '../utils/barcodeNormalizer';
import { findItemByScan, formatItemLabel } from '../utils/sequentialNumberLookup';
import { useOrganization } from '../contexts/OrganizationContext';
import { useProgress } from '../contexts/ProgressContext';
import { useRealtimeSync } from '../hooks/useRealtimeSync';

interface ScanToTrayProps {
  onComplete: () => void;
  onBack?: () => void;
}

interface OrderWithItems extends Order {
  items: Item[];
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: 'award' | 'zap' | 'target' | 'trending' | 'star' | 'crown';
  color: string;
  unlocked: boolean;
}

export default function ScanToTray({ onComplete, onBack }: ScanToTrayProps) {
  const { organization } = useOrganization();
  const { metrics: progressMetrics } = useProgress();
  const { subscribe, getDeviceId } = useRealtimeSync();
  const [allOrders, setAllOrders] = useState<OrderWithItems[]>([]);
  const [scanInput, setScanInput] = useState('');
  const [recentScans, setRecentScans] = useState<ScanLog[]>([]);
  const [volume, setVolume] = useState(100);
  const [lastScannedItemId, setLastScannedItemId] = useState<string | null>(null);
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [showUndoModal, setShowUndoModal] = useState(false);
  const [scanResult, setScanResult] = useState<{ result: 'success' | 'error' | 'duplicate' | null; message: string; itemNumber?: string }>({ result: null, message: '', itemNumber: '' });
  const [contextualTip, setContextualTip] = useState<string | null>(null);
  const [unlockedAchievement, setUnlockedAchievement] = useState<Achievement | null>(null);
  const [sessionStartTime] = useState(new Date());
  const [realtimeUpdateNotification, setRealtimeUpdateNotification] = useState<string | null>(null);
  const [updatedItemIds, setUpdatedItemIds] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const inactivityTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastScanTimeRef = useRef<number>(Date.now());
  const myDeviceId = useRef<string>(getDeviceId());

  if (!organization) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 p-6 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Loading organization...</p>
        </div>
      </div>
    );
  }

  useEffect(() => {
    loadOrders();
    loadRecentScans();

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

    const unsubscribeItems = subscribe('item_updated', (event) => {
      // Check if update came from another device
      if (event.deviceId && event.deviceId !== myDeviceId.current) {
        const itemId = event.payload.id;
        setUpdatedItemIds(prev => new Set(prev).add(itemId));
        setTimeout(() => {
          setUpdatedItemIds(prev => {
            const newSet = new Set(prev);
            newSet.delete(itemId);
            return newSet;
          });
        }, 3000);

        if (event.payload.status === 'in_tray') {
          setRealtimeUpdateNotification('Another user just scanned an item');
          setTimeout(() => setRealtimeUpdateNotification(null), 3000);
        }
      }
      loadOrders();
      loadRecentScans();
    });

    const unsubscribeOrders = subscribe('order_updated', (event) => {
      // Check if update came from another device
      if (event.deviceId && event.deviceId !== myDeviceId.current && event.payload.status === 'ready_to_box') {
        setRealtimeUpdateNotification('Another user completed a tray');
        setTimeout(() => setRealtimeUpdateNotification(null), 3000);
      }
      loadOrders();
    });

    const unsubscribeScans = subscribe('scan_completed', async (event) => {
      if (event.payload.scan_type === 'to_tray' || event.payload.scan_type === 'to_box') {
        const { data: scanWithDetails } = await supabase
          .from('scan_logs')
          .select('*, items(*), orders(*)')
          .eq('id', event.payload.id)
          .maybeSingle();

        if (scanWithDetails) {
          setRecentScans(prev => [scanWithDetails, ...prev.slice(0, 4)]);
        }

        // Show notification if scan came from another device
        if (event.deviceId && event.deviceId !== myDeviceId.current && event.payload.scan_type === 'to_tray') {
          setRealtimeUpdateNotification('Item scanned by another user');
          setTimeout(() => setRealtimeUpdateNotification(null), 3000);
        }
      }
      loadOrders();
      loadRecentScans();
    });

    return () => {
      unsubscribeItems();
      unsubscribeOrders();
      unsubscribeScans();
      clearInterval(tipInterval);
      visualFeedbackService.cleanup();
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current);
      }
    };
  }, [subscribe]);

  useEffect(() => {
    startInactivityTimer();
  }, [allOrders]);

  const loadOrders = async () => {
    if (!organization) return;

    const { data: ordersData } = await supabase
      .from('orders')
      .select('*')
      .eq('org_id', organization.id)
      .order('customer_number');

    if (ordersData) {
      const ordersWithItems = await Promise.all(
        ordersData.map(async (order) => {
          const { data: itemsData } = await supabase
            .from('items')
            .select('*')
            .eq('order_id', order.id)
            .eq('org_id', organization.id);

          return {
            ...order,
            items: itemsData || []
          };
        })
      );

      setAllOrders(ordersWithItems);
    }
  };

  const loadRecentScans = async () => {
    if (!organization) return;

    const { data } = await supabase
      .from('scan_logs')
      .select('*, items(*), orders(*)')
      .eq('scan_type', 'to_tray')
      .eq('org_id', organization.id)
      .order('scanned_at', { ascending: false })
      .limit(5);

    if (data) {
      setRecentScans(data);
    }
  };

  const handleScan = async (barcode: string) => {
    if (!barcode.trim()) return;

    lastScanTimeRef.current = Date.now();
    startInactivityTimer();

    console.log('='.repeat(80));
    console.log('[ScanToTray] SCAN STARTED');
    console.log('[ScanToTray] Scanned barcode:', barcode);
    console.log('[ScanToTray] Organization ID:', organization.id);
    console.log('[ScanToTray] Organization name:', organization.name);

    const item = await findItemByScan(supabase, barcode, organization.id, ['pending', 'on_floor', 'in_tray']);

    if (!item) {
      console.error('[ScanToTray] ❌ ITEM NOT FOUND');
      console.log('[ScanToTray] Checking what items exist in database...');

      // Debug: Show a sample of items in the database for this org
      const { data: sampleItems, error: sampleError } = await supabase
        .from('items')
        .select('id, item_number, item_name, status, sequential_number, is_giveaway')
        .eq('org_id', organization.id)
        .limit(10);

      if (sampleError) {
        console.error('[ScanToTray] Error fetching sample items:', sampleError);
      } else {
        console.log('[ScanToTray] Sample items in database (first 10):');
        console.table(sampleItems);
      }

      // Check if any items have similar barcode
      const { data: similarItems } = await supabase
        .from('items')
        .select('id, item_number, status')
        .eq('org_id', organization.id)
        .ilike('item_number', `%${barcode.trim().substring(0, 5)}%`)
        .limit(5);

      if (similarItems && similarItems.length > 0) {
        console.log('[ScanToTray] Items with similar barcodes:');
        console.table(similarItems);
      }

      console.log('='.repeat(80));

      voiceService.speak('Item not found', true);
      audioFeedbackService.playErrorAlert();
      visualFeedbackService.flashScreen('error');
      visualFeedbackService.flashBorder('error');
      visualFeedbackService.shakeElement(inputRef.current!);
      setScanResult({ result: 'error', message: `Item Not Found: ${barcode}`, itemNumber: barcode });
      contextAwareFeedback.recordScan(false, barcode);
      achievementSystem.checkAchievements(false);
      await supabase.from('scan_logs').insert({
        org_id: organization.id,
        scan_type: 'to_tray',
        result: 'not_found'
      });
      return;
    }

    console.log('[ScanToTray] ✅ ITEM FOUND');
    console.log('[ScanToTray] Item details:', {
      id: item.id,
      item_number: item.item_number,
      item_name: item.item_name,
      status: item.status,
      sequential_number: item.sequential_number
    });
    console.log('='.repeat(80));

    const itemOrder = item.orders as unknown as Order;
    const itemLabel = formatItemLabel(item);

    if (item.status === 'in_tray' || item.status === 'on_floor') {
      const trayNum = itemOrder.tray_location.replace(/[^0-9]/g, '');
      const trayDigits = trayNum.split('').join(' ');
      const statusText = item.status === 'on_floor' ? 'floor item' : 'tray';
      voiceService.speak(`Item already in ${statusText} ${trayDigits}`, true);
      audioFeedbackService.playWarningBeep();
      visualFeedbackService.flashScreen('warning');
      visualFeedbackService.showOverlay(`Item Already in Tray ${trayNum}`, 'warning', 1500);
      setScanResult({ result: 'duplicate', message: `Item Already in Tray ${trayNum}: ${itemLabel}`, itemNumber: itemLabel });
      contextAwareFeedback.recordScan(false, item.id);
      await supabase.from('scan_logs').insert({
        org_id: organization.id,
        item_id: item.id,
        order_id: item.order_id,
        scan_type: 'to_tray',
        result: 'duplicate'
      });
      return;
    }

    await supabase
      .from('items')
      .update({
        status: 'in_tray',
        scanned_to_tray_at: new Date().toISOString(),
        location: itemOrder.tray_location
      })
      .eq('id', item.id);

    await supabase.from('scan_logs').insert({
      org_id: organization.id,
      item_id: item.id,
      order_id: item.order_id,
      scan_type: 'to_tray',
      result: 'success'
    });

    await supabase.from('item_history').insert({
      org_id: organization.id,
      item_id: item.id,
      order_id: item.order_id,
      action: 'scanned_to_tray',
      new_value: { status: 'in_tray', tray: itemOrder.tray_location },
      notes: 'Scanned to tray'
    });

    setLastScannedItemId(item.id);
    lastScanTimeRef.current = Date.now();
    startInactivityTimer();

    if (itemOrder) {
      await supabase
        .from('orders')
        .update({ status: 'in_tray' })
        .eq('id', itemOrder.id);
    }

    const { data: updatedItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', item.order_id)
      .eq('org_id', organization.id);

    const remainingItems = updatedItems?.filter(i => i.status === 'pending').length || 0;

    const trayNum = itemOrder.tray_location.replace(/[^0-9]/g, '');
    const trayDigits = trayNum.split('').join(' ');
    const customerName = itemOrder.user_id;
    const itemsText = remainingItems === 1 ? 'item remaining' : 'items remaining';

    voiceService.speak(
      `Tray ${trayDigits}, that's tray ${trayNum}, ${customerName}, ${remainingItems} ${itemsText}`,
      true
    );

    audioFeedbackService.playSuccessChime();
    visualFeedbackService.flashScreen('success', { duration: 200 });
    visualFeedbackService.showOverlay(`${itemLabel} Scanned!`, 'success', 1000);
    setScanResult({ result: 'success', message: `${itemLabel} → Tray ${trayNum}`, itemNumber: itemLabel });
    contextAwareFeedback.recordScan(true, item.id);
    achievementSystem.checkAchievements(true, false);

    if (updatedItems) {
      const progress = (updatedItems.length - remainingItems) / updatedItems.length;
      audioFeedbackService.playProgressTone(progress);
    }

    if (remainingItems === 0) {
      await supabase
        .from('orders')
        .update({ status: 'ready_to_box' })
        .eq('id', item.order_id);

      setTimeout(() => {
        voiceService.speak(`${itemOrder.user_id} ready to box`);
      }, 1500);
    }

    loadOrders();
    loadRecentScans();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (scanInput.trim()) {
      handleScan(scanInput.trim());
      setScanInput('');
    }
  };

  const handleTestVoice = () => {
    voiceService.speak('Voice test successful');
  };

  const handleResetScans = async () => {
    if (!organization?.id) {
      voiceService.speak('Organization not loaded', true);
      return;
    }

    if (!confirm(`Reset all tray scans for ${organization.name}? This will mark all items as pending.`)) return;

    // CRITICAL: Always filter by org_id to prevent affecting other organizations
    await supabase
      .from('items')
      .update({
        status: 'pending',
        scanned_to_tray_at: null,
        location: null
      })
      .eq('org_id', organization.id)
      .in('status', ['in_tray', 'on_floor']);

    await supabase
      .from('orders')
      .update({ status: 'pending' })
      .eq('org_id', organization.id)
      .in('status', ['in_tray', 'ready_to_box']);

    voiceService.speak('Tray scans reset');
    loadOrders();
  };

  const handleMarkFloorItem = async () => {
    if (!lastScannedItemId) {
      voiceService.speak('No item scanned yet', true);
      return;
    }

    const { data: item } = await supabase
      .from('items')
      .select('*, orders(*)')
      .eq('id', lastScannedItemId)
      .maybeSingle();

    if (!item) {
      voiceService.speak('Item not found', true);
      return;
    }

    await supabase
      .from('items')
      .update({
        status: 'on_floor',
        is_floor_item: true
      })
      .eq('id', lastScannedItemId);

    await supabase.from('item_history').insert({
      org_id: organization.id,
      item_id: lastScannedItemId,
      order_id: item.order_id,
      action: 'marked_as_floor_item',
      new_value: { status: 'on_floor', is_floor_item: true },
      notes: 'Marked as floor item - too large for tray'
    });

    voiceService.speak('Item marked as floor item');

    const { data: updatedItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', item.order_id)
      .eq('org_id', organization.id);

    const remainingItems = updatedItems?.filter(i => i.status === 'pending').length || 0;

    if (remainingItems === 0) {
      await supabase
        .from('orders')
        .update({ status: 'ready_to_box' })
        .eq('id', item.order_id);

      const itemOrder = item.orders as unknown as Order;
      setTimeout(() => {
        voiceService.speak(`${itemOrder.user_id} ready to box`);
      }, 1500);
    }

    loadOrders();
    loadRecentScans();
  };

  const startInactivityTimer = () => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }

    inactivityTimerRef.current = setTimeout(() => {
      checkForPendingItems();
    }, 60000);
  };

  const checkForPendingItems = () => {
    const timeSinceLastScan = Date.now() - lastScanTimeRef.current;

    if (timeSinceLastScan >= 60000) {
      const pendingCount = allOrders.reduce((count, order) => {
        return count + order.items.filter(item => item.status === 'pending').length;
      }, 0);

      if (pendingCount > 0) {
        const message = `Warning! Still ${pendingCount} item${pendingCount === 1 ? '' : 's'} pending. Please find missing items.`;
        voiceService.speak(message, false);

        startInactivityTimer();
      }
    }
  };

  const totalItems = progressMetrics.totalItems;
  const scannedItems = progressMetrics.itemsInTray + progressMetrics.itemsPacked;
  const completedTrays = progressMetrics.readyToBoxOrders + progressMetrics.packingOrders + progressMetrics.completeOrders;
  const totalTrays = progressMetrics.totalOrders;

  const trayHeatMapData = allOrders.map((order, index) => ({
    trayNumber: index + 1,
    totalItems: order.items.length,
    scannedItems: order.items.filter(i => i.status === 'in_tray' || i.status === 'on_floor').length,
    status: order.status === 'ready_to_box' || order.status === 'packing' || order.status === 'complete' ? 'complete' as const : order.status === 'in_tray' ? 'in_progress' as const : 'pending' as const
  }));

  return (
    <div className="min-h-screen bg-gradient-primary p-4 md:p-6">
      <ScanResultOverlay
        result={scanResult.result}
        message={scanResult.message}
        itemNumber={scanResult.itemNumber}
        onComplete={() => setScanResult({ result: null, message: '', itemNumber: '' })}
      />

      {unlockedAchievement && (
        <AchievementBadge
          achievement={unlockedAchievement}
          onClose={() => setUnlockedAchievement(null)}
        />
      )}

      {realtimeUpdateNotification && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[10002] max-w-md animate-slide-down">
          <div className="bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-xl p-4 shadow-2xl border-2 border-green-300 flex items-center gap-3">
            <div className="bg-white/20 rounded-full p-2">
              <Activity className="w-5 h-5 animate-pulse" />
            </div>
            <div className="flex-1">
              <div className="font-bold flex items-center gap-2">
                <Users className="w-4 h-4" />
                Real-Time Update
              </div>
              <div className="text-sm text-white/90">{realtimeUpdateNotification}</div>
            </div>
          </div>
        </div>
      )}

      {contextualTip && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-[10001] max-w-md animate-slide-down">
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-gray-900 rounded-xl p-4 shadow-2xl border-2 border-blue-400 flex items-start gap-3">
            <Lightbulb className="w-6 h-6 flex-shrink-0 animate-pulse" />
            <div className="flex-1">
              <div className="font-bold mb-1">Tip</div>
              <div className="text-sm">{contextualTip}</div>
            </div>
            <button onClick={() => setContextualTip(null)} className="text-blue-200 hover:text-gray-900">✕</button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 md:gap-4">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-20 md:h-24 w-auto" />
            <div>
              <h1 className="text-heading-2 text-gray-900">SCAN ITEMS TO TRAY</h1>
              <p className="text-sm md:text-base text-gray-600 hidden md:block">Scan barcodes to sort items into assigned trays</p>
            </div>
          </div>
          {onBack && (
            <button
              onClick={onBack}
              className="btn-secondary flex items-center gap-2 text-sm md:text-base"
            >
              <Home className="w-5 h-5" />
              Dashboard
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-6">
          <ProgressVisualization
            current={scannedItems}
            total={totalItems}
            label="Items Progress"
            showEstimate={true}
            startTime={sessionStartTime}
          />
          <ProgressVisualization
            current={completedTrays}
            total={totalTrays}
            label="Trays Progress"
          />
        </div>

        <div className="card p-6 mb-6">
          <div className="mb-4">
            <label className="text-cyan-400 text-sm font-semibold mb-2 block">
              Scan or Enter Barcode (Lot #)
            </label>
            <form onSubmit={handleSubmit} className="flex gap-2 sm:gap-3">
              <input
                ref={inputRef}
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="Enter lot number (e.g., #01, #02)"
                className="flex-1 min-w-0 px-3 sm:px-4 py-3 bg-white border-2 border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:border-purple-500 focus:outline-none text-base sm:text-lg"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowCameraScanner(true)}
                className="px-3 sm:px-6 py-3 bg-green-600 hover:bg-green-700 text-gray-900 rounded-lg font-semibold transition-colors flex items-center justify-center flex-shrink-0"
                title="Scan with camera"
              >
                <Camera className="w-5 h-5" />
              </button>
              <button
                type="submit"
                className="px-4 sm:px-8 py-3 bg-purple-600 hover:bg-purple-700 text-gray-900 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2 flex-shrink-0 whitespace-nowrap"
              >
                <Package className="w-5 h-5" />
                <span className="hidden sm:inline">Scan</span>
              </button>
            </form>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleTestVoice}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-gray-900 rounded-lg font-semibold transition-colors flex items-center gap-2"
            >
              <Volume2 className="w-5 h-5" />
              Test Voice
            </button>

            <div className="flex items-center gap-3 px-4 py-2 bg-white rounded-lg border border-slate-700">
              <Volume2 className="w-5 h-5 text-purple-400" />
              <span className="text-gray-900 text-sm font-semibold">Volume:</span>
              <input
                type="range"
                min="0"
                max="100"
                value={volume}
                onChange={(e) => setVolume(parseInt(e.target.value))}
                className="w-32"
              />
              <span className="text-purple-400 font-bold">{volume}%</span>
            </div>

            <button
              onClick={handleMarkFloorItem}
              disabled={!lastScannedItemId}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-gray-900 rounded-lg font-semibold transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ArrowDown className="w-5 h-5" />
              Item on Floor
            </button>

            <button
              onClick={() => setShowUndoModal(true)}
              className="px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg font-semibold transition-colors flex items-center gap-2"
            >
              <Undo2 className="w-5 h-5" />
              Undo Scan
            </button>

            <button
              onClick={handleResetScans}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-colors flex items-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              Reset Tray Scans
            </button>

            <button
              onClick={onComplete}
              className="ml-auto px-6 py-2 bg-purple-600 hover:bg-purple-700 text-gray-900 rounded-lg font-semibold transition-colors flex items-center gap-2"
            >
              Next: Scan to Box
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="mb-6">
          <TrayHeatMap trays={trayHeatMapData} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border-2 border-gray-200 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-3 h-3 rounded-full bg-pink-500"></div>
              <h2 className="text-xl font-bold text-gray-900">Recent Scans</h2>
            </div>

            <div className="space-y-2">
              {recentScans.length === 0 ? (
                <div className="text-center py-8 text-gray-600">No scans yet</div>
              ) : (
                recentScans.map((scan) => (
                  <div
                    key={scan.id}
                    className={`p-3 rounded-lg border-2 ${
                      scan.result === 'success'
                        ? 'bg-green-900/30 border-green-700'
                        : 'bg-red-900/30 border-red-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-gray-900 font-semibold">{scan.items?.item_number || 'Unknown'}</span>
                      <span className={`text-xs px-2 py-1 rounded ${
                        scan.result === 'success' ? 'bg-green-600' : 'bg-red-600'
                      } text-gray-900`}>
                        {scan.result.toUpperCase()}
                      </span>
                    </div>
                    {scan.orders && (
                      <div className="text-sm text-gray-700 mt-1">
                        {scan.orders.user_id} - Tray {scan.orders.tray_location}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border-2 border-gray-200 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Package className="w-5 h-5 text-blue-400" />
              <h2 className="text-xl font-bold text-gray-900">Tray Progress</h2>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto">
              {allOrders.slice(0, 9).map((order, index) => {
                const scannedCount = order.items.filter(i => i.status === 'in_tray' || i.status === 'on_floor').length;
                const totalCount = order.items.length;
                const progress = totalCount > 0 ? (scannedCount / totalCount) * 100 : 0;

                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-lg p-4 border-2 border-gray-200 shadow-sm"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <div className="text-gray-900 font-bold text-lg">Tray {index + 1}</div>
                        <div className="text-sm text-blue-600">User: {order.user_id}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-gray-900 font-bold text-lg">{scannedCount}/{totalCount}</div>
                        <div className="text-xs text-gray-600">Progress</div>
                      </div>
                    </div>

                    <div className="mb-2">
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full transition-all duration-500 ${
                            progress === 100 ? 'bg-green-500' : 'bg-cyan-500'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {order.items.slice(0, 12).map((item) => (
                        <span
                          key={item.id}
                          className={`text-xs px-2 py-1 rounded ${
                            item.status === 'in_tray' || item.status === 'on_floor'
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-200 text-gray-700'
                          }`}
                        >
                          {item.item_number}
                        </span>
                      ))}
                      {order.items.length > 12 && (
                        <span className="text-xs px-2 py-1 rounded bg-gray-200 text-gray-700">
                          +{order.items.length - 12}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <CameraScannerModal
          isOpen={showCameraScanner}
          onClose={() => setShowCameraScanner(false)}
          onScan={(barcode) => {
            setScanInput(barcode);
            handleScan(barcode);
          }}
          title="Scan Item to Tray"
        />

        <UndoScanModal
          isOpen={showUndoModal}
          onClose={() => setShowUndoModal(false)}
          onSuccess={() => {
            loadOrders();
            loadRecentScans();
          }}
        />
      </div>

      <style>{`
        @keyframes slide-down {
          from {
            transform: translateX(-50%) translateY(-100%);
            opacity: 0;
          }
          to {
            transform: translateX(-50%) translateY(0);
            opacity: 1;
          }
        }
        .animate-slide-down {
          animation: slide-down 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
