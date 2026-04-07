import { useState, useEffect, useRef } from 'react';
import { Search, Package, MapPin, Filter, Layers, Box as BoxIcon, ArrowLeft, Edit2, Trash2, History, X, Save, CheckCircle, Volume2, Camera, Copy, ArrowDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { voiceService } from '../utils/voiceService';
import { audioFeedbackService } from '../utils/audioFeedbackService';
import { visualFeedbackService } from '../utils/visualFeedbackService';
import { achievementSystem } from '../utils/achievementSystem';
import { findItemByBarcode } from '../utils/barcodeNormalizer';
import { formatItemLabel } from '../utils/sequentialNumberLookup';
import CameraScannerModal from './CameraScannerModal';
import ScanResultOverlay from './ScanResultOverlay';
import AchievementBadge from './AchievementBadge';
import VoiceSearchButton from './VoiceSearchButton';
import { useOrganization } from '../contexts/OrganizationContext';
import { useRealtimeSync } from '../hooks/useRealtimeSync';

interface Item {
  id: string;
  order_id: string;
  item_number: string;
  item_name?: string | null;
  whatnot_order_id?: string | null;
  sequential_number?: number | null;
  is_giveaway?: boolean;
  status: string;
  condition: string;
  location: string | null;
  notes: string | null;
  scanned_to_tray_at: string | null;
  scanned_to_box_at: string | null;
  is_floor_item: boolean;
  last_moved_at: string | null;
  last_modified_by: string | null;
  created_at: string;
  orders?: any;
}

interface ItemHistory {
  id: string;
  action: string;
  old_value: any;
  new_value: any;
  notes: string | null;
  created_at: string;
}

export default function MobileItemList() {
  const { organization } = useOrganization();
  const { subscribe } = useRealtimeSync();
  const [items, setItems] = useState<Item[]>([]);
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [scanToTrayInput, setScanToTrayInput] = useState('');
  const [scanToBoxInput, setScanToBoxInput] = useState('');
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [showHistory, setShowHistory] = useState<string | null>(null);
  const [history, setHistory] = useState<ItemHistory[]>([]);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [showCameraScannerTray, setShowCameraScannerTray] = useState(false);
  const [showCameraScannerBox, setShowCameraScannerBox] = useState(false);
  const [scanResult] = useState<{ result: 'success' | 'error' | 'duplicate' | null; message: string; itemNumber?: string }>({ result: null, message: '', itemNumber: '' });
  const [unlockedAchievement, setUnlockedAchievement] = useState<any>(null);
  const [volume, setVolume] = useState(100);
  const [stats, setStats] = useState({ pending: 0, inTray: 0, packed: 0, floorItems: 0 });
  const trayInputRef = useRef<HTMLInputElement>(null);
  const boxInputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  useEffect(() => {
    loadItems();

    achievementSystem.onAchievementUnlocked((achievement) => {
      setUnlockedAchievement(achievement);
      audioFeedbackService.playCelebrationSound();
      visualFeedbackService.createConfetti();
    });

    const unsubscribeItems = subscribe('item_updated', async (event) => {
      await loadItems();

      const updatedItem = event.payload;
      setTimeout(() => {
        setHighlightedItemId(updatedItem.id);

        setTimeout(() => {
          if (itemRefs.current[updatedItem.id]) {
            itemRefs.current[updatedItem.id]?.scrollIntoView({
              behavior: 'smooth',
              block: 'center'
            });
          }
        }, 100);
      }, 200);
    });

    const unsubscribeOrders = subscribe('order_updated', () => {
      loadItems();
    });

    const unsubscribeScans = subscribe('scan_completed', () => {
      loadItems();
    });

    return () => {
      unsubscribeItems();
      unsubscribeOrders();
      unsubscribeScans();
      visualFeedbackService.cleanup();
    };
  }, [subscribe, voiceEnabled]);

  useEffect(() => {
    voiceService.setVolume(volume / 100);
    audioFeedbackService.setVolume(volume / 100);
  }, [volume]);

  useEffect(() => {
    applyFilters();
  }, [items, searchQuery, filterStatus]);

  const loadItems = async () => {
    if (!organization) return;

    setLoading(true);
    const { data } = await supabase
      .from('items')
      .select('*, orders(user_id, customer_number, tray_location)')
      .eq('org_id', organization.id)
      .order('created_at', { ascending: false });

    if (data) {
      setItems(data);
      setStats({
        pending: data.filter(i => i.status === 'pending').length,
        inTray: data.filter(i => i.status === 'in_tray').length,
        packed: data.filter(i => i.status === 'packed').length,
        floorItems: data.filter(i => i.is_floor_item).length
      });
    }
    setLoading(false);
  };

  const applyFilters = () => {
    let filtered = [...items];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(item =>
        item.item_number.toLowerCase().includes(query) ||
        item.orders?.user_id.toLowerCase().includes(query) ||
        item.orders?.customer_number.toString().includes(query) ||
        item.location?.toLowerCase().includes(query)
      );
    }

    if (filterStatus !== 'all') {
      filtered = filtered.filter(item => item.status === filterStatus);
    }

    setFilteredItems(filtered);
  };

  const groupedItems = filteredItems.reduce((acc, item) => {
    const customerNumber = item.orders?.customer_number || 'Unknown';
    if (!acc[customerNumber]) {
      acc[customerNumber] = [];
    }
    acc[customerNumber].push(item);
    return acc;
  }, {} as { [key: string]: Item[] });

  const sortedCustomerNumbers = Object.keys(groupedItems).sort((a, b) => {
    if (a === 'Unknown') return 1;
    if (b === 'Unknown') return -1;
    return parseInt(a) - parseInt(b);
  });

  const scrollToItem = (itemId: string) => {
    setTimeout(() => {
      setHighlightedItemId(itemId);
      if (itemRefs.current[itemId]) {
        itemRefs.current[itemId]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      }
    }, 300);
  };

  const handleScanToTray = async (barcode: string) => {
    if (!barcode.trim()) return;

    const item = await findItemByBarcode(supabase, barcode, organization?.id);

    if (!item) {
      voiceService.speak('Item not found', true);
      await supabase.from('scan_logs').insert({
        scan_type: 'to_tray',
        result: 'not_found'
      });
      return;
    }

    if (item.status === 'in_tray' || item.status === 'on_floor') {
      voiceService.speak('Already in tray', true);
      await supabase.from('scan_logs').insert({
        item_id: item.id,
        order_id: item.order_id,
        scan_type: 'to_tray',
        result: 'duplicate'
      });
      scrollToItem(item.id);
      return;
    }

    await supabase
      .from('items')
      .update({
        status: 'in_tray',
        scanned_to_tray_at: new Date().toISOString()
      })
      .eq('id', item.id);

    await supabase.from('scan_logs').insert({
      item_id: item.id,
      order_id: item.order_id,
      scan_type: 'to_tray',
      result: 'success'
    });

    await supabase.from('item_history').insert({
      item_id: item.id,
      order_id: item.order_id,
      action: 'scanned_to_tray',
      new_value: { status: 'in_tray' },
      notes: 'Scanned to tray from Mobile Item List'
    });

    const { data: updatedItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', item.order_id);

    if (updatedItems) {
      const remaining = updatedItems.filter(i => i.status === 'pending').length;
      const itemOrder = item.orders as any;

      const trayNum = itemOrder.tray_location.replace(/[^0-9]/g, '');
      const trayDigits = trayNum.split('').join(' ');

      voiceService.speak(
        `Tray ${trayDigits}. Tray ${trayNum} belongs to ${itemOrder.user_id}. ${remaining} remaining`,
        true
      );

      if (remaining === 0) {
        await supabase
          .from('orders')
          .update({ status: 'ready_to_box' })
          .eq('id', item.order_id);

        setTimeout(() => {
          voiceService.speak('Order ready to box');
        }, 1500);
      }
    }

    await loadItems();
    scrollToItem(item.id);
  };

  const handleScanToBox = async (barcode: string) => {
    if (!barcode.trim()) return;

    const item = await findItemByBarcode(supabase, barcode, organization?.id);

    if (!item) {
      voiceService.speak('Item not found', true);
      await supabase.from('scan_logs').insert({
        scan_type: 'to_box',
        result: 'not_found'
      });
      return;
    }

    if (item.status === 'packed') {
      voiceService.speak('Already packed', true);
      await supabase.from('scan_logs').insert({
        item_id: item.id,
        order_id: item.order_id,
        scan_type: 'to_box',
        result: 'duplicate'
      });
      scrollToItem(item.id);
      return;
    }

    await supabase
      .from('items')
      .update({
        status: 'packed',
        scanned_to_box_at: new Date().toISOString()
      })
      .eq('id', item.id);

    await supabase.from('scan_logs').insert({
      item_id: item.id,
      order_id: item.order_id,
      scan_type: 'to_box',
      result: 'success'
    });

    await supabase.from('item_history').insert({
      item_id: item.id,
      order_id: item.order_id,
      action: 'scanned_to_box',
      new_value: { status: 'packed' },
      notes: 'Scanned to box from Mobile Item List'
    });

    const { data: updatedItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', item.order_id);

    if (updatedItems) {
      const remaining = updatedItems.filter(i => i.status !== 'packed').length;
      const itemOrder = item.orders as any;

      voiceService.speak(
        `${itemOrder.user_id}. ${remaining} remaining`,
        true
      );

      if (remaining === 0) {
        await supabase
          .from('orders')
          .update({
            status: 'complete',
            completed_at: new Date().toISOString()
          })
          .eq('id', item.order_id);

        setTimeout(() => {
          voiceService.speak('Order complete');
        }, 1500);
      } else {
        await supabase
          .from('orders')
          .update({ status: 'packing' })
          .eq('id', item.order_id);
      }
    }

    await loadItems();
    scrollToItem(item.id);
  };

  const handleTraySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (scanToTrayInput.trim()) {
      handleScanToTray(scanToTrayInput.trim());
      setScanToTrayInput('');
    }
  };

  const handleBoxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (scanToBoxInput.trim()) {
      handleScanToBox(scanToBoxInput.trim());
      setScanToBoxInput('');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-gray-500 text-gray-900';
      case 'in_tray': return 'bg-blue-500 text-gray-900';
      case 'packed': return 'bg-green-500 text-gray-900';
      case 'on_floor': return 'bg-yellow-500 text-gray-900';
      default: return 'bg-gray-500 text-gray-900';
    }
  };

  const getConditionColor = (condition: string) => {
    switch (condition) {
      case 'good': return 'bg-green-700 text-gray-900';
      case 'damaged': return 'bg-red-700 text-gray-900';
      case 'missing': return 'bg-orange-700 text-gray-900';
      case 'hold': return 'bg-yellow-700 text-gray-900';
      default: return 'bg-gray-700 text-white';
    }
  };

  const handleEdit = (item: Item) => {
    setEditingItem(item);
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;

    const { error } = await supabase
      .from('items')
      .update({
        status: editingItem.status,
        condition: editingItem.condition,
        location: editingItem.location,
        notes: editingItem.notes
      })
      .eq('id', editingItem.id);

    if (!error) {
      await supabase.from('item_history').insert({
        item_id: editingItem.id,
        order_id: editingItem.order_id,
        action: 'updated',
        new_value: {
          status: editingItem.status,
          condition: editingItem.condition,
          location: editingItem.location,
          notes: editingItem.notes
        },
        notes: 'Updated from Mobile Item Management'
      });

      await loadItems();
      setEditingItem(null);
      voiceService.speak('Item updated');
    }
  };

  const handleDelete = async (item: Item) => {
    if (!confirm(`Delete item ${item.item_number}?`)) return;

    const { error } = await supabase
      .from('items')
      .delete()
      .eq('id', item.id);

    if (!error) {
      await loadItems();
      voiceService.speak('Item deleted');
    }
  };

  const handleShowHistory = async (itemId: string) => {
    setShowHistory(itemId);
    const { data } = await supabase
      .from('item_history')
      .select('*')
      .eq('item_id', itemId)
      .order('created_at', { ascending: false });

    if (data) {
      setHistory(data);
    }
  };

  const handleEnableVoice = () => {
    voiceService.speak('Voice feedback enabled', true);
    setVoiceEnabled(true);
  };

  const handleCameraScanTray = async (barcode: string) => {
    setShowCameraScannerTray(false);
    await handleScanToTray(barcode);
  };

  const handleCameraScanBox = async (barcode: string) => {
    setShowCameraScannerBox(false);
    await handleScanToBox(barcode);
  };

  const handleCopyItemNumber = async (itemNumber: string) => {
    try {
      await navigator.clipboard.writeText(itemNumber);
      voiceService.speak('Copied');
      audioFeedbackService.playSuccessChime();
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };


  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="w-full">
        <div className="mb-4 text-center">
          <div className="flex items-center justify-center gap-3 mb-2">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-20 w-auto max-w-[80px] flex-shrink-0" />
            <h1 className="text-xl font-bold text-gray-900 truncate">Item List</h1>
          </div>

          <button
            onClick={() => window.location.href = '/mobile'}
            className="mb-4 w-full py-2 bg-slate-600 hover:bg-slate-700 text-white rounded-lg font-semibold transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Mobile Controls
          </button>

          {!voiceEnabled && (
            <button
              onClick={handleEnableVoice}
              className="w-full mb-4 py-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-gray-900 rounded-xl font-bold transition-colors flex items-center justify-center gap-2 shadow-lg animate-pulse"
            >
              <Volume2 className="w-5 h-5" />
              ENABLE VOICE FEEDBACK
            </button>
          )}

          {voiceEnabled && (
            <div className="mb-4 bg-white border-2 border-gray-200 rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-gray-600 flex items-center gap-2">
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
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          )}

          <div className="grid grid-cols-4 gap-1 mb-4">
            <div className="bg-slate-950 border-2 border-gray-600 rounded-lg p-2 text-center">
              <div className="text-base font-bold text-gray-400">{stats.pending}</div>
              <div className="text-[10px] text-gray-600">Pending</div>
            </div>
            <div className="bg-slate-950 border-2 border-blue-600 rounded-lg p-2 text-center">
              <div className="text-base font-bold text-blue-400">{stats.inTray}</div>
              <div className="text-[10px] text-gray-600">In Tray</div>
            </div>
            <div className="bg-slate-950 border-2 border-green-600 rounded-lg p-2 text-center">
              <div className="text-base font-bold text-green-400">{stats.packed}</div>
              <div className="text-[10px] text-gray-600">Packed</div>
            </div>
            <div className="bg-slate-950 border-2 border-orange-600 rounded-lg p-2 text-center">
              <div className="text-base font-bold text-orange-400">{stats.floorItems}</div>
              <div className="text-[10px] text-gray-600">Floor</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-4">
            <div className="bg-gradient-to-br from-cyan-900 to-cyan-800 border-2 border-cyan-600 rounded-xl p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-cyan-300" />
                  <h3 className="text-xs font-bold text-cyan-100">Scan to Tray</h3>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!scanToTrayInput.trim()) {
                        voiceService.speak('Please scan an item first', true);
                        return;
                      }
                      const item = await findItemByBarcode(supabase, scanToTrayInput.trim(), organization?.id);
                      if (!item) {
                        voiceService.speak('Item not found', true);
                        return;
                      }
                      await supabase
                        .from('items')
                        .update({
                          status: 'on_floor',
                          is_floor_item: true,
                          last_moved_at: new Date().toISOString(),
                          last_modified_by: 'mobile_scan_to_tray_floor_mark'
                        })
                        .eq('id', item.id);
                      await supabase.from('item_history').insert({
                        item_id: item.id,
                        order_id: item.order_id,
                        action: 'marked_floor',
                        new_value: { status: 'on_floor', is_floor_item: true },
                        notes: 'Marked as floor item from Mobile Scan to Tray'
                      });
                      voiceService.speak('Item marked as floor item', true);
                      setScanToTrayInput('');
                      await loadItems();
                    }}
                    className="p-1 bg-orange-600 hover:bg-orange-500 rounded transition-colors"
                    title="Mark as floor item"
                  >
                    <ArrowDown className="w-3 h-3 text-white" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCameraScannerTray(true)}
                    className="p-1 bg-cyan-700 hover:bg-cyan-600 rounded transition-colors"
                  >
                    <Camera className="w-3 h-3 text-cyan-200" />
                  </button>
                </div>
              </div>
              <form onSubmit={handleTraySubmit}>
                <input
                  ref={trayInputRef}
                  type="text"
                  value={scanToTrayInput}
                  onChange={(e) => setScanToTrayInput(e.target.value)}
                  placeholder="Scan item..."
                  className="w-full px-3 py-2 border-2 border-cyan-500 rounded-lg focus:border-cyan-400 focus:outline-none text-sm font-mono"
                />
              </form>
            </div>

            <div className="bg-gradient-to-br from-purple-900 to-purple-800 border-2 border-purple-600 rounded-xl p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <BoxIcon className="w-4 h-4 text-purple-300" />
                  <h3 className="text-xs font-bold text-purple-100">Scan to Box</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCameraScannerBox(true)}
                  className="p-1 bg-purple-700 hover:bg-purple-600 rounded transition-colors"
                >
                  <Camera className="w-3 h-3 text-purple-200" />
                </button>
              </div>
              <form onSubmit={handleBoxSubmit}>
                <input
                  ref={boxInputRef}
                  type="text"
                  value={scanToBoxInput}
                  onChange={(e) => setScanToBoxInput(e.target.value)}
                  placeholder="Scan item..."
                  className="w-full px-3 py-2 border-2 border-purple-500 rounded-lg focus:border-purple-400 focus:outline-none text-sm font-mono"
                />
              </form>
            </div>
          </div>

          <div className="bg-white border-2 border-gray-200 rounded-lg p-3 mb-4">
            <div className="mb-3">
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search items..."
                    className="w-full px-3 py-2 pl-9 bg-white border-2 border-gray-300 text-white rounded-lg focus:border-blue-500 focus:outline-none text-sm"
                  />
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500" />
                </div>
                <VoiceSearchButton
                  onResult={(text) => setSearchQuery(text)}
                  size="sm"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="flex-1 px-3 py-2 bg-white border-2 border-gray-300 text-white rounded-lg focus:border-blue-500 focus:outline-none text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="in_tray">In Tray</option>
                <option value="packed">Packed</option>
                <option value="on_floor">On Floor</option>
              </select>
            </div>

            <div className="mt-2 text-xs text-gray-700 text-center">
              {filteredItems.length} of {items.length} items
            </div>
          </div>
        </div>

        {loading ? (
          <div className="bg-white border-2 border-gray-200 rounded-xl p-8 text-center">
            <p className="text-gray-500">Loading items...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white border-2 border-gray-200 rounded-xl p-8 text-center">
            <Package className="w-12 h-12 mx-auto mb-3 text-slate-600" />
            <p className="text-gray-500">No items found</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedCustomerNumbers.map((customerNumber) => {
              const customerItems = groupedItems[customerNumber];
              const firstItem = customerItems[0];
              const userId = firstItem.orders?.user_id || 'Unknown';
              const trayLocation = firstItem.orders?.tray_location || 'Not set';
              const totalItems = customerItems.length;
              const packedItems = customerItems.filter(i => i.status === 'packed').length;
              const isComplete = packedItems === totalItems;

              return (
                <div key={customerNumber} className={`rounded-xl overflow-hidden border-2 ${isComplete ? 'bg-green-950 border-green-600' : 'bg-slate-950 border-slate-700'}`}>
                  <div className={`${isComplete ? 'bg-gradient-to-r from-green-700 to-green-800' : 'bg-gradient-to-r from-blue-700 to-blue-800'} text-gray-900 px-3 py-3`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <div className={`${isComplete ? 'bg-green-200 text-green-900' : 'bg-blue-200 text-blue-900'} rounded px-2 py-1 text-xs font-bold`}>
                            #{customerNumber}
                          </div>
                          {isComplete && <CheckCircle className="w-4 h-4 text-green-300 flex-shrink-0" />}
                        </div>
                        <div className="text-sm font-bold mt-1 truncate">{userId}</div>
                        <div className={`text-xs ${isComplete ? 'text-green-200' : 'text-blue-200'} flex items-center gap-1 mt-1`}>
                          <MapPin className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate">{trayLocation}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-xs ${isComplete ? 'text-green-200' : 'text-blue-200'}`}>Progress</div>
                        <div className="text-lg font-bold">{packedItems}/{totalItems}</div>
                      </div>
                    </div>
                  </div>

                  <div className="p-2 space-y-2">
                    {customerItems.map((item) => (
                      <div
                        key={item.id}
                        ref={(el) => (itemRefs.current[item.id] = el)}
                        className={`border-2 rounded-lg p-3 transition-all duration-500 ${
                          highlightedItemId === item.id
                            ? 'border-yellow-400 bg-yellow-900/30 ring-2 ring-yellow-400'
                            : isComplete ? 'border-green-900 bg-green-950/50' : 'border-slate-800 bg-slate-900'
                        }`}
                      >
                        <div className="flex items-start justify-between mb-2 gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="font-mono text-sm font-bold text-gray-900 truncate">
                              {formatItemLabel(item)}
                            </div>
                            {item.item_name && (
                              <div className="text-xs text-gray-600 mt-1 truncate">
                                {item.item_name}
                              </div>
                            )}
                            {item.whatnot_order_id && (
                              <div className="text-xs font-mono text-blue-600 mt-0.5">
                                Order: {item.whatnot_order_id}
                              </div>
                            )}
                          </div>
                          <div className="flex gap-1 flex-shrink-0">
                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStatusColor(item.status)}`}>
                              {item.status.replace('_', ' ').toUpperCase()}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-xs text-gray-500 flex-wrap">
                            <span className={`px-2 py-1 rounded text-xs font-semibold ${getConditionColor(item.condition)}`}>
                              {item.condition.toUpperCase()}
                            </span>
                            <span className="flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{item.location || trayLocation}</span>
                            </span>
                          </div>

                          <div className="flex gap-1">
                            <button
                              onClick={() => handleCopyItemNumber(item.item_number)}
                              className="p-1.5 bg-green-900 hover:bg-green-800 text-green-200 rounded transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleEdit(item)}
                              className="p-1.5 bg-blue-900 hover:bg-blue-800 text-blue-200 rounded transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleShowHistory(item.id)}
                              className="p-1.5 bg-slate-800 hover:bg-gray-200 text-gray-600 rounded transition-colors"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(item)}
                              className="p-1.5 bg-red-900 hover:bg-red-800 text-red-200 rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {item.notes && (
                          <div className="mt-2 text-xs text-gray-700 bg-slate-950 p-2 rounded break-words">
                            {item.notes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-4 text-center text-gray-600 text-xs">
          <p>Real-time sync with PC</p>
        </div>

        {showCameraScannerTray && (
          <CameraScannerModal
            isOpen={showCameraScannerTray}
            onScan={handleCameraScanTray}
            onClose={() => setShowCameraScannerTray(false)}
          />
        )}

        {showCameraScannerBox && (
          <CameraScannerModal
            isOpen={showCameraScannerBox}
            onScan={handleCameraScanBox}
            onClose={() => setShowCameraScannerBox(false)}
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

        {editingItem && (
          <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-blue-700 to-blue-800 text-gray-900 px-4 py-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">Edit Item</h2>
                <button onClick={() => setEditingItem(null)} className="p-1 hover:bg-blue-900 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Item Number</label>
                  <input
                    type="text"
                    value={editingItem.item_number}
                    disabled
                    className="w-full px-3 py-2 border-2 border-slate-700 rounded-lg bg-slate-800 text-gray-700 font-mono text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Status</label>
                  <select
                    value={editingItem.status}
                    onChange={(e) => setEditingItem({ ...editingItem, status: e.target.value })}
                    className="w-full px-3 py-2 border-2 border-slate-700 rounded-lg bg-slate-800 text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_tray">In Tray</option>
                    <option value="packed">Packed</option>
                    <option value="on_floor">On Floor</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Condition</label>
                  <select
                    value={editingItem.condition}
                    onChange={(e) => setEditingItem({ ...editingItem, condition: e.target.value })}
                    className="w-full px-3 py-2 border-2 border-slate-700 rounded-lg bg-slate-800 text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="good">Good</option>
                    <option value="damaged">Damaged</option>
                    <option value="missing">Missing</option>
                    <option value="hold">Hold</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Location</label>
                  <input
                    type="text"
                    value={editingItem.location || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, location: e.target.value })}
                    placeholder="Enter location..."
                    className="w-full px-3 py-2 border-2 border-slate-700 rounded-lg bg-slate-800 text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Notes</label>
                  <textarea
                    value={editingItem.notes || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, notes: e.target.value })}
                    placeholder="Add notes..."
                    rows={3}
                    className="w-full px-3 py-2 border-2 border-slate-700 rounded-lg bg-slate-800 text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => setEditingItem(null)}
                    className="flex-1 px-4 py-2 bg-gray-200 text-white rounded-lg hover:bg-slate-600 transition-colors font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    className="flex-1 px-4 py-2 bg-blue-700 text-gray-900 rounded-lg hover:bg-blue-600 transition-colors font-semibold flex items-center justify-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    Save
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {showHistory && (
          <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-slate-700 to-slate-800 text-gray-900 px-4 py-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">Item History</h2>
                <button onClick={() => setShowHistory(null)} className="p-1 hover:bg-white rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4">
                {history.length === 0 ? (
                  <p className="text-center text-gray-700 py-6">No history available</p>
                ) : (
                  <div className="space-y-3">
                    {history.map((h) => (
                      <div key={h.id} className="border-2 border-slate-700 rounded-lg p-3 bg-slate-950">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <History className="w-4 h-4 text-blue-400" />
                            <span className="font-semibold text-gray-900 text-sm capitalize">{h.action}</span>
                          </div>
                          <span className="text-xs text-gray-500">
                            {new Date(h.created_at).toLocaleString()}
                          </span>
                        </div>
                        {h.notes && (
                          <p className="text-xs text-gray-700 mb-2">{h.notes}</p>
                        )}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-red-950 p-2 rounded">
                            <div className="font-semibold text-red-400 mb-1">Before</div>
                            <pre className="text-xs text-red-300 overflow-x-auto">
                              {JSON.stringify(h.old_value, null, 2)}
                            </pre>
                          </div>
                          <div className="bg-green-950 p-2 rounded">
                            <div className="font-semibold text-green-400 mb-1">After</div>
                            <pre className="text-xs text-green-300 overflow-x-auto">
                              {JSON.stringify(h.new_value, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
