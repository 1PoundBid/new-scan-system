import { useState, useEffect, useRef } from 'react';
import { Box, Volume2, RotateCcw, Home, Package, ArrowDown, Camera, Lightbulb, CheckCircle, XCircle, Users, Activity } from 'lucide-react';
import { supabase, Order, Item, ScanLog } from '../lib/supabase';
import { voiceService } from '../utils/voiceService';
import { audioFeedbackService } from '../utils/audioFeedbackService';
import { visualFeedbackService } from '../utils/visualFeedbackService';
import { contextAwareFeedback } from '../utils/contextAwareFeedback';
import { achievementSystem } from '../utils/achievementSystem';
import CameraScannerModal from './CameraScannerModal';
import ScanResultOverlay from './ScanResultOverlay';
import ProgressVisualization from './ProgressVisualization';
import AchievementBadge from './AchievementBadge';
import TrackingVerificationModal from './TrackingVerificationModal';
import { findItemByBarcode } from '../utils/barcodeNormalizer';
import { findItemByScan, formatItemLabel } from '../utils/sequentialNumberLookup';
import { validateTrackingNumber } from '../utils/trackingValidator';
import { useOrganization } from '../contexts/OrganizationContext';
import { useProgress } from '../contexts/ProgressContext';
import { useRealtimeSync } from '../hooks/useRealtimeSync';

interface ScanToBoxProps {
  onBack: () => void;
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

export default function ScanToBox({ onBack }: ScanToBoxProps) {
  const { organization } = useOrganization();
  const { metrics: progressMetrics, refreshProgress } = useProgress();
  const { subscribe, getDeviceId } = useRealtimeSync();
  const [allOrders, setAllOrders] = useState<OrderWithItems[]>([]);
  const [scanInput, setScanInput] = useState('');
  const [recentScans, setRecentScans] = useState<ScanLog[]>([]);
  const [volume, setVolume] = useState(100);
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [showTrackingPrompt, setShowTrackingPrompt] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<OrderWithItems | null>(null);
  const [currentPackingOrderId, setCurrentPackingOrderId] = useState<string | null>(null);
  const [currentPackingTray, setCurrentPackingTray] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<{ result: 'success' | 'error' | 'duplicate' | 'wrong_customer' | null; message: string; itemNumber?: string }>({ result: null, message: '', itemNumber: '' });
  const [contextualTip, setContextualTip] = useState<string | null>(null);
  const [unlockedAchievement, setUnlockedAchievement] = useState<Achievement | null>(null);
  const [sessionStartTime] = useState(new Date());
  const [realtimeUpdateNotification, setRealtimeUpdateNotification] = useState<string | null>(null);
  const [updatedItemIds, setUpdatedItemIds] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const inactivityTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [secondsUntilReminder, setSecondsUntilReminder] = useState<number | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const myDeviceId = useRef<string>(getDeviceId());

  useEffect(() => {
    console.log('[ScanToBox] Component mounted, org:', organization?.id);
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

        if (event.payload.status === 'packed') {
          setRealtimeUpdateNotification('Another user just packed an item');
          setTimeout(() => setRealtimeUpdateNotification(null), 3000);
        }
      }
      loadOrders();
      loadRecentScans();
      refreshProgress();
    });

    const unsubscribeOrders = subscribe('order_updated', (event) => {
      // Check if update came from another device
      if (event.deviceId && event.deviceId !== myDeviceId.current) {
        if (event.payload.status === 'packing') {
          setRealtimeUpdateNotification('Another user started packing an order');
          setTimeout(() => setRealtimeUpdateNotification(null), 3000);
        } else if (event.payload.status === 'complete') {
          setRealtimeUpdateNotification('Another user completed an order');
          setTimeout(() => setRealtimeUpdateNotification(null), 3000);
        }
      }
      loadOrders();
      refreshProgress();
    });

    const unsubscribeScans = subscribe('scan_completed', async (event) => {
      if (event.payload.scan_type === 'to_box') {
        const { data: scanWithDetails } = await supabase
          .from('scan_logs')
          .select('*, items(*), orders(*)')
          .eq('id', event.payload.id)
          .maybeSingle();

        if (scanWithDetails) {
          setRecentScans(prev => [scanWithDetails, ...prev.slice(0, 4)]);
        }

        // Show notification if scan came from another device
        if (event.deviceId && event.deviceId !== myDeviceId.current) {
          setRealtimeUpdateNotification('Item packed by another user');
          setTimeout(() => setRealtimeUpdateNotification(null), 3000);
        }
      }
      loadOrders();
      loadRecentScans();
      refreshProgress();
    });

    return () => {
      console.log('[ScanToBox] Component unmounting/cleanup triggered');
      unsubscribeItems();
      unsubscribeOrders();
      unsubscribeScans();
      clearInterval(tipInterval);
      visualFeedbackService.cleanup();
      clearInactivityTimer();
    };
  }, [subscribe]);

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

  const clearInactivityTimer = () => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setSecondsUntilReminder(null);
  };

  const startInactivityTimer = async (orderId: string) => {
    clearInactivityTimer();

    let secondsRemaining = 30;
    setSecondsUntilReminder(secondsRemaining);

    countdownIntervalRef.current = setInterval(() => {
      secondsRemaining -= 1;
      setSecondsUntilReminder(secondsRemaining);

      if (secondsRemaining <= 0) {
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
      }
    }, 1000);

    inactivityTimerRef.current = setTimeout(async () => {
      if (!organization) return;

      const { data: remainingItems } = await supabase
        .from('items')
        .select('*')
        .eq('order_id', orderId)
        .eq('org_id', organization.id)
        .neq('status', 'packed');

      if (remainingItems && remainingItems.length > 0) {
        const itemCodes = remainingItems.map(item => {
          const itemNum = item.item_number.replace(/[^0-9]/g, '');
          const itemDigits = itemNum.split('').map((d: string) => d === '0' ? 'zero' : d).join(' ');
          return itemDigits;
        }).join(', ');

        const itemCount = remainingItems.length;
        const itemWord = itemCount === 1 ? 'item' : 'items';

        audioFeedbackService.playWarningAlarm();
        visualFeedbackService.flashScreen('warning', { duration: 500, opacity: 0.4 });

        setTimeout(() => {
          voiceService.speak(
            `Reminder: ${itemCount} ${itemWord} remaining. Missing item codes: ${itemCodes}`,
            true
          );
        }, 800);
      }

      setSecondsUntilReminder(null);
    }, 30000);
  };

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

  const handleScan = async (barcode: string) => {
    if (!barcode.trim()) return;

    const normalizedBarcode = barcode.trim().toUpperCase();

    console.log('='.repeat(80));
    console.log('[ScanToBox] SCAN STARTED');
    console.log('[ScanToBox] Scanned barcode:', barcode);
    console.log('[ScanToBox] Organization ID:', organization?.id);

    // When scanning to box, look for items that are 'in_tray' OR 'pending' (in case not scanned to tray yet)
    // This allows flexibility in the workflow
    const item = await findItemByScan(supabase, barcode, organization?.id, ['in_tray', 'pending']);

    if (!item) {
      console.error('[ScanToBox] ❌ ITEM NOT FOUND');
      console.log('[ScanToBox] Checking what items exist in database...');

      // Debug: Show a sample of items in the database for this org
      const { data: sampleItems, error: sampleError } = await supabase
        .from('items')
        .select('id, item_number, item_name, status, sequential_number')
        .eq('org_id', organization?.id)
        .limit(10);

      if (sampleError) {
        console.error('[ScanToBox] Error fetching sample items:', sampleError);
      } else {
        console.log('[ScanToBox] Sample items in database (first 10):');
        console.table(sampleItems);
      }

      // Check if item exists but with different status
      const { data: anyStatusItem } = await supabase
        .from('items')
        .select('id, item_number, status')
        .eq('org_id', organization?.id)
        .eq('item_number', barcode.trim())
        .maybeSingle();

      if (anyStatusItem) {
        console.warn('[ScanToBox] ⚠️ Item found but with status:', anyStatusItem.status);
        console.warn('[ScanToBox] Current status:', anyStatusItem.status, '| Expected: in_tray or pending');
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
        org_id: organization?.id,
        scan_type: 'to_box',
        result: 'not_found'
      });
      return;
    }

    console.log('[ScanToBox] ✅ ITEM FOUND');
    console.log('[ScanToBox] Item details:', {
      id: item.id,
      item_number: item.item_number,
      status: item.status,
      order_id: item.order_id
    });
    console.log('='.repeat(80));

    const itemOrder = item.orders as unknown as Order;
    const itemLabel = formatItemLabel(item);

    if (currentPackingOrderId && item.order_id !== currentPackingOrderId) {
      const wrongItemTrayNum = itemOrder.tray_location.replace(/[^0-9]/g, '');
      const wrongItemTrayDigits = wrongItemTrayNum.split('').join(' ');

      voiceService.speakWithErrorSound(
        `Wrong customer! Item ${itemLabel} belongs in tray ${wrongItemTrayDigits}. Continue scanning from tray ${currentPackingTray}`,
        true
      );
      audioFeedbackService.playWarningAlarm();
      visualFeedbackService.flashScreen('error', { duration: 500, opacity: 0.6 });
      visualFeedbackService.flashBorder('error');
      visualFeedbackService.shakeElement(inputRef.current!);
      setScanResult({ result: 'wrong_customer', message: `Wrong Customer: ${itemLabel}`, itemNumber: itemLabel });
      contextAwareFeedback.recordScan(false, item.id);
      achievementSystem.checkAchievements(false);

      await supabase.from('scan_logs').insert({
        org_id: organization?.id,
        item_id: item.id,
        order_id: item.order_id,
        scan_type: 'to_box',
        result: 'wrong_customer'
      });
      return;
    }

    if (item.status === 'packed') {
      const { data: updatedItems } = await supabase
        .from('items')
        .select('*')
        .eq('order_id', item.order_id)
        .eq('org_id', organization.id);

      if (updatedItems) {
        const remaining = updatedItems.filter(i => i.status !== 'packed').length;

        const boxIndex = allOrders
          .filter(o => o.status !== 'pending')
          .findIndex(o => o.id === item.order_id) + 1;

        const trayNum = itemOrder.tray_location.replace(/[^0-9]/g, '');
        const trayDigits = trayNum.split('').join(' ');

        voiceService.speak(
          `Item ${itemLabel} already packed. Tray ${trayDigits}. ${remaining} remaining`,
          true
        );
      } else {
        const trayNum = itemOrder.tray_location.replace(/[^0-9]/g, '');
        const trayDigits = trayNum.split('').join(' ');
        voiceService.speak(`Item ${itemLabel} already packed. Tray ${trayDigits}`, true);
      }
      visualFeedbackService.flashScreen('warning');
      visualFeedbackService.showOverlay(`Already Packed: ${itemLabel}`, 'warning', 1500);
      setScanResult({ result: 'duplicate', message: `Already Packed: ${itemLabel}`, itemNumber: itemLabel });
      contextAwareFeedback.recordScan(false, item.id);

      await supabase.from('scan_logs').insert({
        org_id: organization?.id,
        item_id: item.id,
        order_id: item.order_id,
        scan_type: 'to_box',
        result: 'duplicate'
      });
      return;
    }

    if (!currentPackingOrderId) {
      setCurrentPackingOrderId(item.order_id);
      const trayNum = itemOrder.tray_location.replace(/[^0-9]/g, '');
      const trayDigits = trayNum.split('').join(' ');
      setCurrentPackingTray(trayDigits);
    }

    await supabase
      .from('items')
      .update({
        status: 'packed',
        scanned_to_box_at: new Date().toISOString()
      })
      .eq('id', item.id);

    await supabase.from('scan_logs').insert({
      org_id: organization?.id,
      item_id: item.id,
      order_id: item.order_id,
      scan_type: 'to_box',
      result: 'success'
    });

    await supabase.from('item_history').insert({
      org_id: organization?.id,
      item_id: item.id,
      order_id: item.order_id,
      action: 'scanned_to_box',
      new_value: { status: 'packed' },
      notes: 'Scanned to box'
    });

    const { data: updatedItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', item.order_id)
      .eq('org_id', organization.id);

    if (updatedItems) {
      const remaining = updatedItems.filter(i => i.status !== 'packed').length;

      const trayNum = itemOrder.tray_location.replace(/[^0-9]/g, '');
      const trayDigits = trayNum.split('').join(' ');

      voiceService.speak(
        `Item ${itemLabel} packed. Tray ${trayDigits}. ${remaining} remaining`,
        true
      );

      audioFeedbackService.playSuccessChime();
      visualFeedbackService.flashScreen('success', { duration: 200 });
      visualFeedbackService.showOverlay(`${itemLabel} Packed!`, 'success', 1000);
      setScanResult({ result: 'success', message: `${itemLabel} → Box`, itemNumber: itemLabel });
      contextAwareFeedback.recordScan(true, item.id);
      achievementSystem.checkAchievements(true, false);

      const progress = (updatedItems.length - remaining) / updatedItems.length;
      audioFeedbackService.playProgressTone(progress);

      if (remaining > 0) {
        startInactivityTimer(item.order_id);
      }

      if (remaining === 0) {
        clearInactivityTimer();
        await supabase
          .from('orders')
          .update({
            status: 'complete',
            completed_at: new Date().toISOString()
          })
          .eq('id', item.order_id);

        const { data: completedOrderData } = await supabase
          .from('orders')
          .select('*')
          .eq('id', item.order_id)
          .maybeSingle();

        if (completedOrderData) {
          const orderWithItems = {
            ...completedOrderData,
            items: updatedItems
          };

          console.log('Box complete - showing tracking prompt', {
            order: completedOrderData.user_id,
            tracking: completedOrderData.tracking_number
          });

          setCompletedOrder(orderWithItems);
          setShowTrackingPrompt(true);

          audioFeedbackService.playCelebrationSound();
          visualFeedbackService.createConfetti();
          visualFeedbackService.showOverlay('Box Complete!', 'success', 3000);
          achievementSystem.checkAchievements(true, true);

          setTimeout(() => {
            voiceService.speak(`Box complete. Please scan tracking number to verify`, true);
          }, 1500);
        }

        setCurrentPackingOrderId(null);
        setCurrentPackingTray(null);
      } else {
        const remainingItems = updatedItems.filter(i => i.status !== 'packed');
        const floorItems = remainingItems.filter(i => i.is_floor_item === true);

        if (floorItems.length > 0 && floorItems.length === remaining) {
          setTimeout(() => {
            const itemNumbers = floorItems.map(i => i.item_number).join(', ');
            voiceService.speak(`The remaining items are on the floor. Item numbers: ${itemNumbers}`);
          }, 2000);
        }

        await supabase
          .from('orders')
          .update({ status: 'packing' })
          .eq('id', item.order_id);
      }
    }

    loadOrders();
    loadRecentScans();
    refreshProgress();
  };

  const handleTrackingVerified = async () => {
    if (!completedOrder) return;

    voiceService.speak('Tracking verified. Please apply postage label to package', true);
    audioFeedbackService.playCelebrationSound();

    await supabase
      .from('orders')
      .update({
        status: 'complete',
        completed_at: new Date().toISOString(),
        tracking_scanned_at: new Date().toISOString(),
        verification_status: 'verified'
      })
      .eq('id', completedOrder.id);

    await supabase.from('scan_logs').insert({
      org_id: organization?.id,
      order_id: completedOrder.id,
      scan_type: 'tracking_verified',
      result: 'success'
    });

    setShowTrackingPrompt(false);
    setCompletedOrder(null);
    loadOrders();
    refreshProgress();
    inputRef.current?.focus();
  };

  const handleTrackingCancelled = () => {
    voiceService.speak('Tracking verification cancelled', true);
    setShowTrackingPrompt(false);
    setCompletedOrder(null);
    inputRef.current?.focus();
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

    if (!confirm(`Reset all box scans for ${organization.name}? This will mark all packed items as in tray.`)) return;

    // CRITICAL: Always filter by org_id to prevent affecting other organizations
    await supabase
      .from('items')
      .update({
        status: 'in_tray',
        scanned_to_box_at: null
      })
      .eq('org_id', organization.id)
      .eq('status', 'packed');

    await supabase
      .from('orders')
      .update({
        status: 'ready_to_box',
        completed_at: null
      })
      .eq('org_id', organization.id)
      .in('status', ['packing', 'complete']);

    voiceService.speak('Box scans reset');
    loadOrders();
    refreshProgress();
  };

  const totalItems = progressMetrics.totalItems;
  const packedItems = progressMetrics.itemsPacked;
  const completedBoxes = progressMetrics.completeOrders;
  const totalBoxes = progressMetrics.totalOrders - progressMetrics.pendingOrders;
  const progressPercent = progressMetrics.scanToBoxProgress;

  const totalFloorItems = allOrders.reduce(
    (sum, order) => sum + order.items.filter(i => i.is_floor_item && i.status !== 'packed').length,
    0
  );

  return (
    <div className="min-h-screen bg-gray-100 p-3 md:p-6">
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
          <div className="flex items-center gap-2 md:gap-4">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-20 md:h-32 w-auto" />
            <div>
              <h1 className="text-xl md:text-3xl font-bold text-gray-900">SCAN ITEMS TO BOX</h1>
              <p className="text-sm md:text-base text-gray-500 hidden md:block">Scan barcodes to pack items into shipping boxes</p>
            </div>
          </div>
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-4 py-2 bg-slate-600 hover:bg-slate-700 text-white rounded-lg transition-colors text-sm md:text-base"
          >
            <Home className="w-5 h-5" />
            Dashboard
          </button>
        </div>

        <div className="bg-white border-2 border-gray-200 rounded-xl p-6 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-purple-600 to-purple-700 rounded-lg p-6 border-2 border-purple-500 shadow-lg">
              <div className="text-4xl font-bold text-white text-center mb-2">
                {packedItems}/{totalItems}
              </div>
              <div className="text-sm text-white text-center font-medium">Items Packed to Box</div>
            </div>

            <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-lg p-6 border-2 border-green-500 shadow-lg">
              <div className="text-4xl font-bold text-white text-center mb-2">
                {completedBoxes}/{totalBoxes}
              </div>
              <div className="text-sm text-white text-center font-medium">Boxes Complete</div>
            </div>

            <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg p-6 border-2 border-blue-500 shadow-lg">
              <div className="text-4xl font-bold text-white text-center mb-2">
                {progressPercent}%
              </div>
              <div className="text-sm text-white text-center font-medium">Overall Progress</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 mb-6">
          <ProgressVisualization
            current={packedItems}
            total={totalItems}
            label="Items Progress"
            showEstimate={true}
            startTime={sessionStartTime}
          />
          <ProgressVisualization
            current={completedBoxes}
            total={totalBoxes}
            label="Boxes Progress"
          />
          <div className="bg-white rounded-xl p-6 border-2 border-gray-200 shadow-lg">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Performance</h3>
            <div className="space-y-3">
              <div>
                <div className="text-gray-600 text-sm">Accuracy</div>
                <div className="text-2xl font-bold text-gray-900">{contextAwareFeedback.getScanStats().accuracy}%</div>
              </div>
              <div>
                <div className="text-gray-600 text-sm">Total Scans</div>
                <div className="text-xl font-bold text-gray-900">{contextAwareFeedback.getScanStats().totalScans}</div>
              </div>
              <div>
                <div className="text-gray-600 text-sm">Achievements</div>
                <div className="text-xl font-bold text-blue-600">{achievementSystem.getUnlockedCount()}/{achievementSystem.getTotalCount()}</div>
              </div>
            </div>
          </div>
        </div>

        {totalFloorItems > 0 && (
          <div className="bg-gradient-to-r from-orange-900 to-orange-800 border-2 border-orange-600 rounded-xl p-6 mb-6 animate-pulse">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-orange-700 rounded-full flex items-center justify-center">
                <ArrowDown className="w-8 h-8 text-orange-200" />
              </div>
              <div className="flex-1">
                <div className="text-2xl font-bold text-gray-900 mb-1">
                  {totalFloorItems} Floor Item{totalFloorItems > 1 ? 's' : ''} to Collect
                </div>
                <div className="text-orange-200">
                  Don't forget to collect large items placed on the floor during tray scanning
                </div>
              </div>
              <div className="text-6xl font-bold text-orange-200">
                {totalFloorItems}
              </div>
            </div>
          </div>
        )}

        <div className="bg-white border-2 border-gray-200 rounded-xl p-6 mb-6">
          {currentPackingOrderId && currentPackingTray && (
            <div className="mb-4 bg-gradient-to-r from-blue-900 to-blue-800 border-2 border-blue-600 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-blue-400 animate-pulse"></div>
                  <div>
                    <div className="text-blue-200 text-sm font-semibold">CURRENTLY PACKING</div>
                    <div className="text-gray-900 text-xl font-bold">Tray {currentPackingTray}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {secondsUntilReminder !== null && secondsUntilReminder > 0 && (
                    <div className="flex items-center gap-2 px-3 py-2 bg-orange-600 rounded-lg">
                      <div className="w-2 h-2 rounded-full bg-orange-300 animate-pulse"></div>
                      <span className="text-white font-bold text-sm">{secondsUntilReminder}s</span>
                    </div>
                  )}
                  <button
                    onClick={() => {
                      setCurrentPackingOrderId(null);
                      setCurrentPackingTray(null);
                      clearInactivityTimer();
                      voiceService.speak('Packing session reset', true);
                    }}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-colors"
                  >
                    Reset Session
                  </button>
                </div>
              </div>
            </div>
          )}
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
                <Box className="w-5 h-5" />
                <span className="hidden sm:inline">Scan</span>
              </button>
            </form>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleTestVoice}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-gray-900 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap flex-shrink-0"
            >
              <Volume2 className="w-5 h-5" />
              Test Voice
            </button>

            <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 bg-white rounded-lg border border-slate-700 min-w-0">
              <Volume2 className="w-5 h-5 text-purple-400 flex-shrink-0" />
              <span className="text-gray-900 text-xs sm:text-sm font-semibold whitespace-nowrap">Volume:</span>
              <input
                type="range"
                min="0"
                max="100"
                value={volume}
                onChange={(e) => setVolume(parseInt(e.target.value))}
                className="flex-1 min-w-0"
              />
              <span className="text-purple-400 font-bold text-sm whitespace-nowrap">{volume}%</span>
            </div>

            <button
              onClick={handleResetScans}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap flex-shrink-0"
            >
              <RotateCcw className="w-5 h-5" />
              Reset Box Scans
            </button>
          </div>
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
                        {scan.orders.user_id} - Customer #{scan.orders.customer_number}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border-2 border-gray-200 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Box className="w-5 h-5 text-green-600" />
              <h2 className="text-xl font-bold text-gray-900">Current Box</h2>
            </div>

            {currentPackingOrderId ? (
              (() => {
                const currentOrder = allOrders.find(o => o.id === currentPackingOrderId);
                if (!currentOrder) return null;

                const packedCount = currentOrder.items.filter(i => i.status === 'packed').length;
                const totalCount = currentOrder.items.length;
                const progress = totalCount > 0 ? (packedCount / totalCount) * 100 : 0;
                const remainingCount = totalCount - packedCount;

                return (
                  <div className="bg-gradient-to-br from-blue-50 to-green-50 rounded-lg p-6 border-2 border-blue-300 shadow-lg animate-pulse-border">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <div className="text-sm text-blue-700 font-semibold mb-1">ACTIVELY PACKING</div>
                        <div className="text-gray-900 font-bold text-2xl mb-1">{currentOrder.user_id}</div>
                        <div className="text-sm text-gray-700">
                          <span className="font-semibold">Tray:</span> {currentOrder.tray_location}
                        </div>
                        <div className="text-sm text-gray-700">
                          <span className="font-semibold">Box Size:</span> {currentOrder.box_size}
                        </div>
                        {secondsUntilReminder !== null && secondsUntilReminder > 0 && (
                          <div className="mt-2 flex items-center gap-2 text-orange-600">
                            <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></div>
                            <span className="text-sm font-semibold">Reminder in {secondsUntilReminder}s</span>
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-gray-900 font-bold text-4xl mb-1">{packedCount}/{totalCount}</div>
                        <div className="text-sm text-gray-600 font-semibold">Items Packed</div>
                        <div className="text-lg text-orange-600 font-bold mt-2">{remainingCount} Remaining</div>
                      </div>
                    </div>

                    <div className="mb-4">
                      <div className="w-full bg-gray-300 rounded-full h-4 shadow-inner">
                        <div
                          className={`h-4 rounded-full transition-all duration-500 ${
                            progress === 100 ? 'bg-green-500' : 'bg-blue-500'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <div className="text-center mt-2 text-lg font-bold text-gray-900">{Math.round(progress)}%</div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {currentOrder.items.map((item) => (
                        <span
                          key={item.id}
                          className={`text-sm px-3 py-1.5 rounded font-semibold transition-all ${
                            item.status === 'packed'
                              ? 'bg-green-600 text-white'
                              : 'bg-gray-300 text-gray-800'
                          }`}
                        >
                          {item.item_number}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="text-center py-12">
                <div className="w-20 h-20 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                  <Package className="w-10 h-10 text-gray-400" />
                </div>
                <div className="text-gray-900 font-bold text-xl mb-2">No Active Box</div>
                <div className="text-gray-600">Scan an item to start packing a box</div>
              </div>
            )}
          </div>
        </div>

        <CameraScannerModal
          isOpen={showCameraScanner}
          onClose={() => setShowCameraScanner(false)}
          onScan={(barcode) => {
            setScanInput(barcode);
            handleScan(barcode);
          }}
          title="Scan Item to Box"
        />

        {showTrackingPrompt && completedOrder && (
          <TrackingVerificationModal
            order={completedOrder}
            items={completedOrder.items}
            onVerified={handleTrackingVerified}
            onCancel={handleTrackingCancelled}
          />
        )}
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
        @keyframes pulse-border {
          0%, 100% {
            border-color: rgb(147, 197, 253);
          }
          50% {
            border-color: rgb(59, 130, 246);
          }
        }
        .animate-pulse-border {
          animation: pulse-border 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
