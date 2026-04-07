import { useState, useEffect, useRef } from 'react';
import { ArrowDown, CheckCircle, AlertCircle, Smartphone, Box, List, Volume2, Camera, Search, Lightbulb, Home, BarChart3 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { voiceService } from '../utils/voiceService';
import { audioFeedbackService } from '../utils/audioFeedbackService';
import { visualFeedbackService } from '../utils/visualFeedbackService';
import { contextAwareFeedback } from '../utils/contextAwareFeedback';
import { achievementSystem } from '../utils/achievementSystem';
import CameraScannerModal from './CameraScannerModal';
import ScanResultOverlay from './ScanResultOverlay';
import AchievementBadge from './AchievementBadge';
import VoiceSearchButton from './VoiceSearchButton';

export default function MobileScanControls() {
  const [recentScans, setRecentScans] = useState<any[]>([]);
  const [lastScannedItemId, setLastScannedItemId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [showProgress, setShowProgress] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResult, setSearchResult] = useState<any>(null);
  const [contextualTip, setContextualTip] = useState<string | null>(null);
  const [unlockedAchievement, setUnlockedAchievement] = useState<any>(null);
  const [scanResult] = useState<{ result: 'success' | 'error' | 'duplicate' | null; message: string; itemNumber?: string }>({ result: null, message: '', itemNumber: '' });
  const [volume, setVolume] = useState(100);
  const [stats, setStats] = useState({ totalScans: 0, successfulScans: 0, floorItems: 0, ordersReady: 0 });
  const itemRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  useEffect(() => {
    loadRecentScans();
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

    const scanLogsSubscription = supabase
      .channel('scan_logs_mobile')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'scan_logs' }, async (payload) => {
        if (payload.new.scan_type === 'to_tray') {
          const { data: scanWithDetails } = await supabase
            .from('scan_logs')
            .select('*, items(*), orders(*)')
            .eq('id', payload.new.id)
            .single();

          if (scanWithDetails) {
            speakScanResult(scanWithDetails);
          }

          if (payload.new.result === 'success') {
            setLastScannedItemId(payload.new.item_id);
            setHighlightedItemId(payload.new.item_id);

            setTimeout(() => {
              if (itemRefs.current[payload.new.item_id]) {
                itemRefs.current[payload.new.item_id]?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'center'
                });
              }
            }, 300);
          }
        }
        loadRecentScans();
        loadStats();
      })
      .subscribe();

    const itemsSubscription = supabase
      .channel('items_mobile')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'items' }, () => {
        loadRecentScans();
        loadStats();
      })
      .subscribe();

    return () => {
      scanLogsSubscription.unsubscribe();
      itemsSubscription.unsubscribe();
      clearInterval(tipInterval);
      visualFeedbackService.cleanup();
    };
  }, []);

  useEffect(() => {
    voiceService.setVolume(volume / 100);
    audioFeedbackService.setVolume(volume / 100);
  }, [volume]);

  const loadRecentScans = async () => {
    const { data } = await supabase
      .from('scan_logs')
      .select('*, items(*), orders(*)')
      .eq('scan_type', 'to_tray')
      .order('scanned_at', { ascending: false })
      .limit(5);

    if (data) {
      setRecentScans(data);

      const successfulScans = data.filter(s => s.result === 'success');
      if (successfulScans.length > 0 && successfulScans[0].item_id) {
        const { data: itemData } = await supabase
          .from('items')
          .select('*')
          .eq('id', successfulScans[0].item_id)
          .maybeSingle();

        if (itemData && itemData.status === 'in_tray') {
          setLastScannedItemId(successfulScans[0].item_id);
        }
      }
    }
  };

  const loadStats = async () => {
    const { data: scans } = await supabase
      .from('scan_logs')
      .select('*')
      .eq('scan_type', 'to_tray');

    const { data: items } = await supabase
      .from('items')
      .select('*')
      .eq('is_floor_item', true);

    const { data: orders } = await supabase
      .from('orders')
      .select('*')
      .eq('status', 'ready_to_box');

    if (scans) {
      setStats({
        totalScans: scans.length,
        successfulScans: scans.filter(s => s.result === 'success').length,
        floorItems: items?.length || 0,
        ordersReady: orders?.length || 0
      });
    }
  };

  const speakScanResult = async (scanLog: any) => {
    if (scanLog.result === 'not_found') {
      voiceService.speak('Item not found', true);
      audioFeedbackService.playErrorAlert();
      if (navigator.vibrate) navigator.vibrate(200);
      return;
    }

    if (scanLog.result === 'duplicate') {
      voiceService.speak('Already scanned', true);
      if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
      return;
    }

    if (scanLog.result === 'success' && scanLog.orders && scanLog.item_id) {
      const { data: orderItems } = await supabase
        .from('items')
        .select('*')
        .eq('order_id', scanLog.order_id);

      if (!orderItems) return;

      const remainingItems = orderItems.filter(i => i.status === 'pending').length;
      const trayNum = scanLog.orders.tray_location.replace(/[^0-9]/g, '');
      const trayDigits = trayNum.split('').join(' ');

      voiceService.speak(
        `Tray ${trayDigits}. Tray ${trayNum} belongs to ${scanLog.orders.user_id}. ${remainingItems} remaining`,
        true
      );
      audioFeedbackService.playSuccessChime();
      if (navigator.vibrate) navigator.vibrate(50);

      if (remainingItems === 0) {
        setTimeout(() => {
          voiceService.speak(`${scanLog.orders.user_id} ready to box`);
          audioFeedbackService.playCelebrationSound();
          if (navigator.vibrate) navigator.vibrate([100, 50, 100, 50, 100]);
        }, 1500);
      }
    }
  };

  const handleMarkFloorItem = async () => {
    if (!lastScannedItemId) {
      setMessage({ text: 'No item scanned yet', type: 'error' });
      setTimeout(() => setMessage(null), 3000);
      return;
    }

    const { data: item } = await supabase
      .from('items')
      .select('*, orders(*)')
      .eq('id', lastScannedItemId)
      .maybeSingle();

    if (!item) {
      setMessage({ text: 'Item not found', type: 'error' });
      setTimeout(() => setMessage(null), 3000);
      return;
    }

    if (item.status !== 'in_tray') {
      setMessage({ text: 'Item already marked as floor item', type: 'error' });
      setTimeout(() => setMessage(null), 3000);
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
      item_id: lastScannedItemId,
      order_id: item.order_id,
      action: 'marked_as_floor_item',
      new_value: { status: 'on_floor', is_floor_item: true },
      notes: 'Marked as floor item from mobile'
    });

    setMessage({ text: 'Item marked as floor item', type: 'success' });
    voiceService.speak('Item marked as floor item');
    setTimeout(() => setMessage(null), 3000);

    const { data: updatedItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', item.order_id);

    const remainingItems = updatedItems?.filter(i => i.status === 'pending').length || 0;

    if (remainingItems === 0) {
      await supabase
        .from('orders')
        .update({ status: 'ready_to_box' })
        .eq('id', item.order_id);

      const itemOrder = item.orders as any;
      if (itemOrder) {
        setTimeout(() => {
          voiceService.speak(`${itemOrder.user_id} ready to box`);
        }, 1500);
      }
    }

    setLastScannedItemId(null);
    loadRecentScans();
  };

  const handleEnableVoice = () => {
    voiceService.speak('Voice feedback enabled', true);
    setVoiceEnabled(true);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    const trimmedQuery = searchQuery.trim();
    const isNumber = /^\d+$/.test(trimmedQuery);

    if (isNumber) {
      const { data: orderByCustomerNumber } = await supabase
        .from('orders')
        .select('*')
        .eq('customer_number', parseInt(trimmedQuery))
        .maybeSingle();

      if (orderByCustomerNumber) {
        setSearchResult(orderByCustomerNumber);
        voiceService.speak(`Found customer ${orderByCustomerNumber.user_id}`);
        return;
      }

      const { data: orderByTrayLocation } = await supabase
        .from('orders')
        .select('*')
        .eq('tray_location', trimmedQuery)
        .maybeSingle();

      if (orderByTrayLocation) {
        setSearchResult(orderByTrayLocation);
        voiceService.speak(`Found tray ${trimmedQuery}`);
        return;
      }
    }

    voiceService.speak('Not found');
    setSearchResult(null);
  };

  const handleCameraScan = () => {
    voiceService.speak('Camera scan detected');
    setShowCameraScanner(false);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="w-full">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Smartphone className="w-8 h-8 text-blue-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h1 className="text-xl font-bold text-gray-900 truncate">Mobile Controls</h1>
                <p className="text-gray-700 text-xs truncate">Scan assistant for tray scanning</p>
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
              onClick={() => window.location.href = '/mobile-box'}
              className="py-2 bg-green-600 hover:bg-green-700 text-gray-900 rounded-lg font-semibold transition-colors flex flex-col items-center justify-center gap-1 text-xs"
            >
              <Box className="w-4 h-4" />
              Scan Box
            </button>
            <button
              onClick={() => window.location.href = '/mobile-boxes'}
              className="py-2 bg-orange-600 hover:bg-orange-700 text-gray-900 rounded-lg font-semibold transition-colors flex flex-col items-center justify-center gap-1 text-xs"
            >
              <Box className="w-4 h-4" />
              Box Mgmt
            </button>
            <button
              onClick={() => window.location.href = '/mobile-items'}
              className="py-2 bg-slate-600 hover:bg-gray-200 text-white rounded-lg font-semibold transition-colors flex flex-col items-center justify-center gap-1 text-xs"
            >
              <List className="w-4 h-4" />
              Items
            </button>
            <button
              onClick={() => setShowCameraScanner(true)}
              className="py-2 bg-blue-600 hover:bg-blue-700 text-gray-900 rounded-lg font-semibold transition-colors flex flex-col items-center justify-center gap-1 text-xs"
            >
              <Camera className="w-4 h-4" />
              Camera
            </button>
          </div>

          <div className="bg-white border-2 border-gray-200 rounded-lg p-3 mb-4">
            <div className="flex gap-2 mb-2">
              <div className="flex-1 relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="Search customer # or tray..."
                  className="w-full px-3 py-2 pl-9 bg-white border-2 border-gray-300 text-white rounded-lg focus:border-blue-500 focus:outline-none text-sm"
                />
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500" />
              </div>
              <VoiceSearchButton
                onResult={(text) => {
                  setSearchQuery(text);
                  setTimeout(() => handleSearch(), 100);
                }}
                size="md"
              />
            </div>
            {searchResult && (
              <div className="mt-2 p-3 bg-blue-900/30 border border-blue-600 rounded-lg">
                <div className="text-gray-900 font-bold text-sm">{searchResult.user_id}</div>
                <div className="text-blue-300 text-xs">Customer #{searchResult.customer_number} • Tray {searchResult.tray_location}</div>
              </div>
            )}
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
              <div className="bg-slate-950 border-2 border-blue-700 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-blue-400">{stats.successfulScans}</div>
                <div className="text-xs text-gray-500">Successful</div>
              </div>
              <div className="bg-slate-950 border-2 border-green-700 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-green-400">{stats.ordersReady}</div>
                <div className="text-xs text-gray-500">Ready to Box</div>
              </div>
              <div className="bg-slate-950 border-2 border-orange-700 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-orange-400">{stats.floorItems}</div>
                <div className="text-xs text-gray-500">Floor Items</div>
              </div>
              <div className="bg-white border-2 border-gray-200 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-gray-500">{stats.totalScans}</div>
                <div className="text-xs text-gray-500">Total Scans</div>
              </div>
            </div>
          </div>
        )}

        {message && (
          <div
            className={`mb-6 p-4 rounded-xl flex items-center gap-3 ${
              message.type === 'success'
                ? 'bg-green-900/50 border-2 border-green-600'
                : 'bg-red-900/50 border-2 border-red-600'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle className="w-6 h-6 text-green-400 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-6 h-6 text-red-400 flex-shrink-0" />
            )}
            <p className={`font-semibold ${
              message.type === 'success' ? 'text-green-200' : 'text-red-200'
            }`}>
              {message.text}
            </p>
          </div>
        )}

        <button
          onClick={handleMarkFloorItem}
          disabled={!lastScannedItemId}
          className="w-full py-6 bg-gradient-to-br from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-gray-900 rounded-2xl font-bold text-xl transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed shadow-2xl mb-6 border-4 border-orange-500"
        >
          <ArrowDown className="w-8 h-8" />
          <span>ITEM ON FLOOR</span>
        </button>

        <div className="bg-white border-2 border-gray-200 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 rounded-full bg-blue-500"></div>
            <h2 className="text-xl font-bold text-gray-900">Recent Scans</h2>
          </div>

          <div className="space-y-3">
            {recentScans.length === 0 ? (
              <div className="text-center py-8 text-gray-600">No scans yet</div>
            ) : (
              recentScans.map((scan, index) => {
                const isLastScanned = index === 0 && scan.result === 'success' && scan.item_id === lastScannedItemId;

                return (
                  <div
                    key={scan.id}
                    ref={(el) => scan.item_id && (itemRefs.current[scan.item_id] = el)}
                    className={`p-4 rounded-xl border-2 transition-all duration-500 ${
                      highlightedItemId === scan.item_id
                        ? 'ring-4 ring-yellow-400 scale-105'
                        : ''}
                    ${
                      isLastScanned
                        ? 'bg-blue-900/50 border-blue-500 ring-2 ring-blue-400'
                        : scan.result === 'success'
                        ? scan.items?.is_floor_item
                          ? 'bg-orange-900/30 border-orange-700'
                          : 'bg-green-900/30 border-green-700'
                        : 'bg-red-900/30 border-red-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2 gap-2">
                      <span className="text-gray-900 font-bold text-lg truncate flex-1">
                        {scan.items?.item_number || 'Unknown'}
                      </span>
                      <span className={`text-xs px-3 py-1 rounded-full font-semibold ${
                        scan.result === 'success'
                          ? scan.items?.is_floor_item
                            ? 'bg-orange-600 text-white'
                            : 'bg-green-600 text-white'
                          : 'bg-red-600 text-white'
                      }`}>
                        {scan.items?.is_floor_item ? 'FLOOR' : scan.result.toUpperCase()}
                      </span>
                    </div>
                    {scan.orders && (
                      <div className="text-sm text-gray-600">
                        <div className="font-semibold truncate">{scan.orders.user_id}</div>
                        <div className="text-gray-500 truncate">Tray {scan.orders.tray_location}</div>
                      </div>
                    )}
                    {isLastScanned && (
                      <div className="mt-3 pt-3 border-t border-blue-600">
                        <div className="text-blue-300 text-sm font-semibold flex items-center gap-2">
                          <ArrowDown className="w-4 h-4 flex-shrink-0" />
                          <span className="break-words">Press button above to mark as floor item</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="mt-6 text-center text-gray-600 text-sm">
          <p>This page syncs in real-time with your PC</p>
          <p className="mt-1">Scan items on PC, mark floor items here</p>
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
    </div>
  );
}
