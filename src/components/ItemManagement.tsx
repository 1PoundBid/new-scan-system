import { useState, useEffect, useRef } from 'react';
import { Search, Edit2, Trash2, Package, MapPin, AlertCircle, CheckCircle, Clock, Filter, X, Save, History, Layers, Box, Camera, Copy, Volume2, VolumeX, XCircle, Users, Activity } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { voiceService } from '../utils/voiceService';
import CameraScannerModal from './CameraScannerModal';
import VoiceSearchButton from './VoiceSearchButton';
import ScanResultOverlay from './ScanResultOverlay';
import { findItemByBarcode } from '../utils/barcodeNormalizer';
import { formatItemLabel } from '../utils/sequentialNumberLookup';
import { useOrganization } from '../contexts/OrganizationContext';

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

export default function ItemManagement({ onBack }: { onBack: () => void }) {
  const { organization } = useOrganization();
  const [items, setItems] = useState<Item[]>([]);
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCondition, setFilterCondition] = useState<string>('all');
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [showHistory, setShowHistory] = useState<string | null>(null);
  const [history, setHistory] = useState<ItemHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanToTrayInput, setScanToTrayInput] = useState('');
  const [scanToBoxInput, setScanToBoxInput] = useState('');
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [showCameraScannerTray, setShowCameraScannerTray] = useState(false);
  const [showCameraScannerBox, setShowCameraScannerBox] = useState(false);
  const [showTrackingPrompt, setShowTrackingPrompt] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<any | null>(null);
  const [trayDisplayMode, setTrayDisplayMode] = useState(false);
  const [currentTrayNumber, setCurrentTrayNumber] = useState<string | null>(null);
  const [currentScannedItem, setCurrentScannedItem] = useState<Item | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [currentPackingOrderId, setCurrentPackingOrderId] = useState<string | null>(null);
  const [currentPackingTray, setCurrentPackingTray] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<{ result: 'success' | 'error' | 'duplicate' | 'wrong_customer' | null; message: string; itemNumber?: string }>({ result: null, message: '', itemNumber: '' });
  const [voiceEnabled, setVoiceEnabled] = useState(voiceService.isEnabled());
  const [lastScannedToTrayItem, setLastScannedToTrayItem] = useState<Item | null>(null);
  const [realtimeUpdateNotification, setRealtimeUpdateNotification] = useState<string | null>(null);
  const [updatedItemIds, setUpdatedItemIds] = useState<Set<string>>(new Set());
  const [recentUpdateCount, setRecentUpdateCount] = useState(0);
  const trayInputRef = useRef<HTMLInputElement>(null);
  const boxInputRef = useRef<HTMLInputElement>(null);
  const itemRowRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  useEffect(() => {
    loadItems();
    const subscription = supabase
      .channel('item_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, (payload) => {
        // Highlight updated item
        if (payload.new) {
          const itemId = payload.new.id;
          setUpdatedItemIds(prev => new Set(prev).add(itemId));
          setRecentUpdateCount(prev => prev + 1);

          setTimeout(() => {
            setUpdatedItemIds(prev => {
              const newSet = new Set(prev);
              newSet.delete(itemId);
              return newSet;
            });
          }, 3000);

          // Show notification for significant changes
          if (payload.eventType === 'INSERT') {
            setRealtimeUpdateNotification('New item added by another user');
          } else if (payload.new.status !== payload.old?.status) {
            setRealtimeUpdateNotification('Item status updated by another user');
          }

          if (setRealtimeUpdateNotification) {
            setTimeout(() => {
              setRealtimeUpdateNotification(null);
              setRecentUpdateCount(0);
            }, 3000);
          }
        }
        loadItems();
      })
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);

    return () => {
      window.removeEventListener('resize', checkMobile);
    };
  }, []);

  useEffect(() => {
    applyFilters();
  }, [items, searchQuery, filterStatus, filterCondition]);

  const loadItems = async () => {
    if (!organization) return;

    setLoading(true);
    const { data } = await supabase
      .from('items')
      .select('*, orders(user_id, customer_number, tray_location, tracking_number)')
      .eq('org_id', organization.id)
      .order('created_at', { ascending: false });

    if (data) {
      setItems(data);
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

    if (filterCondition !== 'all') {
      filtered = filtered.filter(item => item.condition === filterCondition);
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
  }, {} as Record<string, Item[]>);

  const sortedCustomerNumbers = Object.keys(groupedItems).sort((a, b) => {
    if (a === 'Unknown') return 1;
    if (b === 'Unknown') return -1;
    return Number(a) - Number(b);
  });

  const loadItemHistory = async (itemId: string) => {
    if (!organization) return;

    const { data } = await supabase
      .from('item_history')
      .select('*')
      .eq('item_id', itemId)
      .eq('org_id', organization.id)
      .order('created_at', { ascending: false });

    if (data) {
      setHistory(data);
    }
  };

  const handleEdit = (item: Item) => {
    setEditingItem({ ...item });
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;

    const oldItem = items.find(i => i.id === editingItem.id);

    const { error } = await supabase
      .from('items')
      .update({
        status: editingItem.status,
        condition: editingItem.condition,
        location: editingItem.location,
        notes: editingItem.notes,
        last_moved_at: new Date().toISOString(),
        last_modified_by: 'manual_edit'
      })
      .eq('id', editingItem.id);

    if (!error && organization) {
      await supabase.from('item_history').insert({
        item_id: editingItem.id,
        order_id: editingItem.order_id,
        org_id: organization.id,
        action: 'edited',
        old_value: oldItem,
        new_value: editingItem,
        notes: 'Manual edit from Item Management'
      });

      setEditingItem(null);
      loadItems();
    }
  };

  const handleDelete = async (item: Item) => {
    if (!confirm(`Delete item ${item.item_number}? This cannot be undone.`)) return;
    if (!organization) return;

    await supabase.from('item_history').insert({
      item_id: item.id,
      order_id: item.order_id,
      org_id: organization.id,
      action: 'deleted',
      old_value: item,
      new_value: null,
      notes: 'Deleted from Item Management'
    });

    await supabase.from('items').delete().eq('id', item.id);
    loadItems();
  };

  const handleShowHistory = async (itemId: string) => {
    setShowHistory(itemId);
    await loadItemHistory(itemId);
  };

  const handleScanToTray = async (barcode: string) => {
    if (!barcode.trim()) return;

    const item = await findItemByBarcode(supabase, barcode, organization?.id);

    if (!item) {
      voiceService.speak('Item not found', true);
      setScanResult({ result: 'error', message: 'Item not found', itemNumber: barcode });
      if (organization) {
        await supabase.from('scan_logs').insert({
          org_id: organization.id,
          scan_type: 'to_tray',
          result: 'not_found'
        });
      }
      return;
    }

    if (item.status === 'in_tray' || item.status === 'on_floor') {
      voiceService.speak('Already in tray', true);
      setScanResult({ result: 'duplicate', message: 'Already in tray', itemNumber: item.item_number });
      if (organization) {
        await supabase.from('scan_logs').insert({
          item_id: item.id,
          order_id: item.order_id,
          org_id: organization.id,
          scan_type: 'to_tray',
          result: 'duplicate'
        });
      }
      setLastScannedToTrayItem(item as Item);
      return;
    }

    setLastScannedToTrayItem(item as Item);

    await supabase
      .from('items')
      .update({
        status: 'in_tray',
        scanned_to_tray_at: new Date().toISOString()
      })
      .eq('id', item.id);

    if (organization) {
      await supabase.from('scan_logs').insert({
        item_id: item.id,
        order_id: item.order_id,
        org_id: organization.id,
        scan_type: 'to_tray',
        result: 'success'
      });

      await supabase.from('item_history').insert({
        item_id: item.id,
        order_id: item.order_id,
        org_id: organization.id,
        action: 'scanned_to_tray',
        new_value: { status: 'in_tray' },
        notes: 'Scanned to tray from Item Management'
      });
    }

    const { data: updatedItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', item.order_id)
      .eq('org_id', organization.id);

    if (updatedItems) {
      const remaining = updatedItems.filter(i => i.status === 'pending').length;
      const itemOrder = item.orders as any;

      const trayNum = itemOrder.tray_location.replace(/[^0-9]/g, '');
      const trayDigits = trayNum.split('').join(' ');

      setScanResult({
        result: 'success',
        message: `Tray ${trayNum} - ${itemOrder.user_id} - ${remaining} remaining`,
        itemNumber: item.item_number
      });

      voiceService.speak(
        `Tray ${trayDigits}. Tray ${trayNum} belongs to ${itemOrder.user_id}. ${remaining} remaining`,
        true
      );

      if (trayDisplayMode && isMobile) {
        setCurrentTrayNumber(itemOrder.tray_location);
        setCurrentScannedItem(item as Item);
      }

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

    setTimeout(() => {
      setHighlightedItemId(item.id);
      if (itemRowRefs.current[item.id]) {
        itemRowRefs.current[item.id]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      }
    }, 300);
  };

  const handleScanToBox = async (barcode: string) => {
    if (!barcode.trim()) return;

    const item = await findItemByBarcode(supabase, barcode, organization?.id);

    if (!item) {
      voiceService.speak('Item not found', true);
      setScanResult({ result: 'error', message: 'Item not found', itemNumber: barcode });
      if (organization) {
        await supabase.from('scan_logs').insert({
          org_id: organization.id,
          scan_type: 'to_box',
          result: 'not_found'
        });
      }
      return;
    }

    const itemOrder = item.orders as any;

    if (currentPackingOrderId && item.order_id !== currentPackingOrderId) {
      const wrongItemTrayNum = itemOrder.tray_location.replace(/[^0-9]/g, '');
      const wrongItemTrayDigits = wrongItemTrayNum.split('').join(' ');

      setScanResult({
        result: 'wrong_customer',
        message: `Wrong customer! Belongs to Tray ${wrongItemTrayNum}`,
        itemNumber: item.item_number
      });

      voiceService.speakWithErrorSound(
        `Wrong customer! This item belongs in tray number ${wrongItemTrayDigits}. Please continue scanning items from tray number ${currentPackingTray}`,
        true
      );

      if (organization) {
        await supabase.from('scan_logs').insert({
          item_id: item.id,
          order_id: item.order_id,
          org_id: organization.id,
          scan_type: 'to_box',
          result: 'wrong_customer'
        });
      }
      return;
    }

    if (item.status === 'packed') {
      voiceService.speak('Already packed', true);
      setScanResult({ result: 'duplicate', message: 'Already packed', itemNumber: item.item_number });
      if (organization) {
        await supabase.from('scan_logs').insert({
          item_id: item.id,
          order_id: item.order_id,
          org_id: organization.id,
          scan_type: 'to_box',
          result: 'duplicate'
        });
      }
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

    if (organization) {
      await supabase.from('scan_logs').insert({
        item_id: item.id,
        order_id: item.order_id,
        org_id: organization.id,
        scan_type: 'to_box',
        result: 'success'
      });

      await supabase.from('item_history').insert({
        item_id: item.id,
        order_id: item.order_id,
        org_id: organization.id,
        action: 'scanned_to_box',
        new_value: { status: 'packed' },
        notes: 'Scanned to box from Item Management'
      });
    }

    const { data: updatedItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', item.order_id)
      .eq('org_id', organization.id);

    if (updatedItems) {
      const remaining = updatedItems.filter(i => i.status !== 'packed').length;

      setScanResult({
        result: 'success',
        message: `${itemOrder.user_id} - ${remaining} item${remaining === 1 ? '' : 's'} left`,
        itemNumber: item.item_number
      });

      voiceService.speak(
        `${itemOrder.user_id}. Tray ${itemOrder.tray_location}. ${remaining} item${remaining === 1 ? '' : 's'} left`,
        true
      );

      if (remaining === 0) {
        setCurrentPackingOrderId(null);
        setCurrentPackingTray(null);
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
          setCompletedOrder({
            ...completedOrderData,
            items: updatedItems
          });
          setShowTrackingPrompt(true);
        }

        setTimeout(() => {
          voiceService.speak(`Order complete for ${completedOrderData.user_id}. Please verify customer name matches postage label`, true);
        }, 1500);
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

    await loadItems();

    setTimeout(() => {
      setHighlightedItemId(item.id);
      if (itemRowRefs.current[item.id]) {
        itemRowRefs.current[item.id]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
      }
    }, 300);
  };

  const handleMarkAsFloorItem = async () => {
    if (!currentScannedItem) return;

    const oldItem = items.find(i => i.id === currentScannedItem.id);

    await supabase
      .from('items')
      .update({
        status: 'on_floor',
        is_floor_item: true,
        last_moved_at: new Date().toISOString(),
        last_modified_by: 'tray_display_floor_mark'
      })
      .eq('id', currentScannedItem.id);

    await supabase.from('item_history').insert({
      item_id: currentScannedItem.id,
      order_id: currentScannedItem.order_id,
      action: 'marked_floor',
      old_value: oldItem,
      new_value: { status: 'on_floor', is_floor_item: true },
      notes: 'Marked as floor item from Tray Display Mode'
    });

    voiceService.speak('Item marked as floor item', true);

    setCurrentTrayNumber(null);
    setCurrentScannedItem(null);
    await loadItems();
  };

  const handleTraySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (scanToTrayInput.trim()) {
      handleScanToTray(scanToTrayInput.trim());
      setScanToTrayInput('');
    }
  };

  const handleNameVerification = async (nameMatches: boolean) => {
    if (!completedOrder) return;

    if (nameMatches) {
      voiceService.speak('Order verified and complete. Thank you', true);

      await supabase
        .from('orders')
        .update({
          status: 'complete',
          completed_at: new Date().toISOString(),
          manual_verification_at: new Date().toISOString(),
          verification_status: 'verified'
        })
        .eq('id', completedOrder.id);

      if (organization) {
        await supabase.from('scan_logs').insert({
          order_id: completedOrder.id,
          org_id: organization.id,
          scan_type: 'to_box',
          result: 'success'
        });
      }

      setShowTrackingPrompt(false);
      setCompletedOrder(null);
      loadItems();
      boxInputRef.current?.focus();
    } else {
      voiceService.speak('Name mismatch detected. Please review this order carefully', true);

      await supabase
        .from('orders')
        .update({
          verification_status: 'mismatch',
          verification_notes: 'Staff reported name mismatch during manual verification'
        })
        .eq('id', completedOrder.id);

      if (organization) {
        await supabase.from('scan_logs').insert({
          order_id: completedOrder.id,
          org_id: organization.id,
          scan_type: 'to_box',
          result: 'wrong_customer'
        });
      }

      if (confirm('Name does NOT match! This may be the wrong box or wrong label. Do you want to recheck the items?')) {
        setShowTrackingPrompt(false);
        setCompletedOrder(null);
        boxInputRef.current?.focus();
      }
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
      case 'pending': return 'bg-gray-100 text-gray-800 border-gray-300';
      case 'in_tray': return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'packed': return 'bg-green-100 text-green-800 border-green-300';
      case 'on_floor': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getConditionColor = (condition: string) => {
    switch (condition) {
      case 'good': return 'bg-green-50 text-green-700';
      case 'damaged': return 'bg-red-50 text-red-700';
      case 'missing': return 'bg-orange-50 text-orange-700';
      case 'hold': return 'bg-yellow-50 text-yellow-700';
      default: return 'bg-gray-50 text-gray-700';
    }
  };

  const customersWithMultipleBoxes = Object.entries(
    items.reduce((acc, item) => {
      const customerNumber = item.orders?.customer_number;
      if (customerNumber) {
        if (!acc[customerNumber]) {
          acc[customerNumber] = new Set();
        }
        acc[customerNumber].add(item.order_id);
      }
      return acc;
    }, {} as Record<number, Set<string>>)
  ).filter(([_, orderIds]) => orderIds.size > 1);

  const multiBoxCustomerCount = customersWithMultipleBoxes.length;

  if (trayDisplayMode && isMobile && currentTrayNumber) {
    return (
      <div className="fixed inset-0 bg-gray-100 flex flex-col items-center justify-center p-6 z-50">
        <div className="w-full max-w-2xl">
          <button
            onClick={() => {
              setCurrentTrayNumber(null);
              setCurrentScannedItem(null);
            }}
            className="mb-8 text-white bg-slate-600 hover:bg-slate-700 px-6 py-3 rounded-lg font-semibold"
          >
            Clear Display
          </button>

          <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-3xl shadow-2xl p-12 mb-8 text-center">
            <div className="text-gray-900 text-9xl font-bold mb-4" style={{ fontSize: '12rem', lineHeight: '1' }}>
              {currentTrayNumber}
            </div>
            <div className="text-blue-200 text-3xl font-semibold">TRAY</div>
          </div>

          <button
            onClick={handleMarkAsFloorItem}
            className="w-full bg-gradient-to-br from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-gray-900 py-8 rounded-2xl font-bold text-4xl shadow-2xl transform active:scale-95 transition-all"
          >
            ON FLOOR
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-3 md:p-6">
      {realtimeUpdateNotification && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[10002] max-w-md animate-slide-down">
          <div className="bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-xl p-4 shadow-2xl border-2 border-green-300 flex items-center gap-3">
            <div className="bg-white/20 rounded-full p-2">
              <Activity className="w-5 h-5 animate-pulse" />
            </div>
            <div className="flex-1">
              <div className="font-bold flex items-center gap-2">
                <Users className="w-4 h-4" />
                Real-Time Update {recentUpdateCount > 1 && `(${recentUpdateCount})`}
              </div>
              <div className="text-sm text-white/90">{realtimeUpdateNotification}</div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 md:mb-6 gap-3">
          <div className="flex items-center gap-3 md:gap-4 min-w-0">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-20 sm:h-28 md:h-36 w-auto flex-shrink-0" />
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-1 md:mb-2 truncate">Item Management</h1>
              <p className="text-sm md:text-base text-gray-600">View, edit, and track all items</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
            {isMobile && (
              <>
                <div className="bg-white border-2 border-gray-200 rounded-lg p-3 shadow-md">
                  <button
                    onClick={() => {
                      const newState = voiceService.toggle();
                      setVoiceEnabled(newState);
                      voiceService.speak(newState ? 'Voice feedback enabled' : 'Voice feedback disabled', true);
                    }}
                    className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-semibold transition-all shadow-md ${
                      voiceEnabled
                        ? 'bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white'
                        : 'bg-gray-300 hover:bg-gray-400 text-gray-700 animate-pulse'
                    }`}
                  >
                    {voiceEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                    <span className="text-sm whitespace-nowrap">
                      {voiceEnabled ? 'Voice: ON' : 'Tap to Enable Voice'}
                    </span>
                  </button>
                </div>
                <div className="flex items-center gap-2 bg-white border-2 border-gray-200 px-4 py-3 rounded-lg shadow-md">
                  <span className="text-gray-900 text-sm font-semibold">Tray Display Mode</span>
                  <button
                    onClick={() => {
                      setTrayDisplayMode(!trayDisplayMode);
                      if (!trayDisplayMode) {
                        setCurrentTrayNumber(null);
                        setCurrentScannedItem(null);
                      }
                    }}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      trayDisplayMode ? 'bg-green-600' : 'bg-gray-400'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        trayDisplayMode ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </>
            )}
            <button
              onClick={onBack}
              className="bg-slate-600 hover:bg-slate-700 text-white px-6 py-3 rounded-lg transition-colors"
            >
              Back to Dashboard
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-lg p-4 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-semibold">Total Items</p>
                <p className="text-3xl font-bold text-gray-900">{items.length}</p>
              </div>
              <Package className="w-10 h-10 text-blue-500" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-4 border-l-4 border-gray-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-semibold">Pending</p>
                <p className="text-3xl font-bold text-gray-900">{items.filter(i => i.status === 'pending').length}</p>
              </div>
              <Clock className="w-10 h-10 text-gray-500" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-4 border-l-4 border-cyan-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-semibold">In Tray</p>
                <p className="text-3xl font-bold text-gray-900">{items.filter(i => i.status === 'in_tray').length}</p>
              </div>
              <Layers className="w-10 h-10 text-cyan-500" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-4 border-l-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-semibold">On Floor</p>
                <p className="text-3xl font-bold text-gray-900">{items.filter(i => i.status === 'on_floor').length}</p>
              </div>
              <AlertCircle className="w-10 h-10 text-orange-500" />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-4 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-semibold">Packed</p>
                <p className="text-3xl font-bold text-gray-900">{items.filter(i => i.status === 'packed').length}</p>
              </div>
              <CheckCircle className="w-10 h-10 text-green-500" />
            </div>
          </div>

          <div className={`rounded-xl shadow-lg p-4 border-l-4 ${
            multiBoxCustomerCount > 0
              ? 'bg-gradient-to-br from-amber-50 to-amber-100 border-amber-500'
              : 'bg-white border-slate-400'
          }`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-semibold">Multi-Box</p>
                <p className={`text-3xl font-bold ${
                  multiBoxCustomerCount > 0 ? 'text-amber-900' : 'text-gray-900'
                }`}>
                  {multiBoxCustomerCount}
                </p>
              </div>
              <Copy className={`w-10 h-10 ${
                multiBoxCustomerCount > 0 ? 'text-amber-600' : 'text-gray-500'
              }`} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-4 md:p-6 mb-4 md:mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 md:mb-6 pb-4 md:pb-6 border-b-2 border-gray-200">
            <div className="bg-gradient-to-br from-cyan-50 to-cyan-100 border-2 border-cyan-300 rounded-xl p-3 md:p-4">
              <div className="flex items-center gap-2 mb-3">
                <Layers className="w-4 h-4 md:w-5 md:h-5 text-cyan-700" />
                <h3 className="text-base md:text-lg font-bold text-cyan-900">Scan to Tray</h3>
              </div>
              <form onSubmit={handleTraySubmit} className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <input
                    ref={trayInputRef}
                    type="text"
                    value={scanToTrayInput}
                    onChange={(e) => setScanToTrayInput(e.target.value)}
                    placeholder="Scan item to add to tray..."
                    className="flex-1 min-w-0 px-3 md:px-4 py-2 md:py-3 border-2 border-cyan-300 rounded-lg focus:border-cyan-500 focus:outline-none text-sm md:text-lg font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCameraScannerTray(true)}
                    className="px-3 md:px-4 py-2 md:py-3 bg-cyan-600 hover:bg-cyan-700 text-gray-900 rounded-lg transition-colors flex-shrink-0"
                    title="Scan with camera"
                  >
                    <Camera className="w-4 h-4 md:w-5 md:h-5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!lastScannedToTrayItem) {
                      voiceService.speak('Please scan an item first', true);
                      setScanResult({ result: 'error', message: 'Please scan an item first', itemNumber: '' });
                      return;
                    }
                    const oldItem = items.find(i => i.id === lastScannedToTrayItem.id);
                    await supabase
                      .from('items')
                      .update({
                        status: 'on_floor',
                        is_floor_item: true,
                        last_moved_at: new Date().toISOString(),
                        last_modified_by: 'scan_to_tray_floor_mark'
                      })
                      .eq('id', lastScannedToTrayItem.id);
                    await supabase.from('item_history').insert({
                      item_id: lastScannedToTrayItem.id,
                      order_id: lastScannedToTrayItem.order_id,
                      action: 'marked_floor',
                      old_value: oldItem,
                      new_value: { status: 'on_floor', is_floor_item: true },
                      notes: 'Marked as floor item from Scan to Tray'
                    });
                    voiceService.speak('Item marked as floor item', true);
                    setScanResult({ result: 'success', message: `${lastScannedToTrayItem.item_number} marked as floor item`, itemNumber: lastScannedToTrayItem.item_number });
                    setScanToTrayInput('');
                    setLastScannedToTrayItem(null);
                    await loadItems();
                  }}
                  className={`w-full px-3 md:px-4 py-2 md:py-3 rounded-lg transition-colors font-semibold text-sm md:text-base ${
                    lastScannedToTrayItem
                      ? 'bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
                  title="Mark last scanned item as floor item"
                  disabled={!lastScannedToTrayItem}
                >
                  {lastScannedToTrayItem ? `ON FLOOR (${lastScannedToTrayItem.item_number})` : 'ON FLOOR'}
                </button>
              </form>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-purple-100 border-2 border-purple-300 rounded-xl p-3 md:p-4">
              <div className="flex items-center gap-2 mb-3">
                <Box className="w-4 h-4 md:w-5 md:h-5 text-purple-700" />
                <h3 className="text-base md:text-lg font-bold text-purple-900">Scan to Box</h3>
              </div>
              {currentPackingOrderId && currentPackingTray && (
                <div className="mb-3 bg-gradient-to-r from-blue-100 to-blue-200 border-2 border-blue-400 rounded-lg p-2 md:p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-2 h-2 rounded-full bg-blue-600 animate-pulse flex-shrink-0"></div>
                      <div className="min-w-0">
                        <div className="text-blue-700 text-xs font-semibold">CURRENTLY PACKING</div>
                        <div className="text-blue-900 text-sm font-bold truncate">Tray {currentPackingTray}</div>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setCurrentPackingOrderId(null);
                        setCurrentPackingTray(null);
                        voiceService.speak('Packing session reset', true);
                      }}
                      className="px-2 md:px-3 py-1 bg-red-500 hover:bg-red-600 text-white rounded text-xs font-semibold transition-colors flex-shrink-0"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}
              <form onSubmit={handleBoxSubmit} className="flex gap-2">
                <input
                  ref={boxInputRef}
                  type="text"
                  value={scanToBoxInput}
                  onChange={(e) => setScanToBoxInput(e.target.value)}
                  placeholder="Scan item to pack in box..."
                  className="flex-1 min-w-0 px-3 md:px-4 py-2 md:py-3 border-2 border-purple-300 rounded-lg focus:border-purple-500 focus:outline-none text-sm md:text-lg font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowCameraScannerBox(true)}
                  className="px-3 md:px-4 py-2 md:py-3 bg-purple-600 hover:bg-purple-700 text-gray-900 rounded-lg transition-colors flex-shrink-0"
                  title="Scan with camera"
                >
                  <Camera className="w-4 h-4 md:w-5 md:h-5" />
                </button>
              </form>
            </div>
          </div>


          <div className="flex gap-2 md:gap-4 mb-4">
            <div className="flex-1 relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by item #, customer, location..."
                className="w-full px-3 md:px-4 py-2 md:py-3 pl-10 md:pl-12 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-sm md:text-base"
              />
              <Search className="absolute left-3 md:left-4 top-1/2 transform -translate-y-1/2 w-4 h-4 md:w-5 md:h-5 text-gray-400" />
            </div>
            <VoiceSearchButton
              onResult={(text) => setSearchQuery(text)}
              size="md"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 sm:items-center">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 md:w-5 md:h-5 text-gray-600" />
              <span className="text-xs md:text-sm font-semibold text-gray-700">Filters:</span>
            </div>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 md:px-4 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-sm md:text-base"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="in_tray">In Tray</option>
              <option value="packed">Packed</option>
              <option value="on_floor">On Floor</option>
            </select>

            <select
              value={filterCondition}
              onChange={(e) => setFilterCondition(e.target.value)}
              className="px-3 md:px-4 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-sm md:text-base"
            >
              <option value="all">All Conditions</option>
              <option value="good">Good</option>
              <option value="damaged">Damaged</option>
              <option value="missing">Missing</option>
              <option value="hold">Hold</option>
            </select>

            <div className="sm:ml-auto text-xs md:text-sm font-semibold text-gray-700">
              Showing {filteredItems.length} of {items.length} items
            </div>
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center">
            <Clock className="w-12 h-12 mx-auto mb-4 text-gray-400 animate-spin" />
            <p className="text-gray-600">Loading items...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center">
            <Package className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-gray-700 text-lg">No items found</p>
          </div>
        ) : (
          <div className="space-y-6">
            {sortedCustomerNumbers.map((customerNumber) => {
              const customerItems = groupedItems[customerNumber];
              const firstItem = customerItems[0];
              const userId = firstItem.orders?.user_id || 'Unknown';
              const trayLocation = firstItem.orders?.tray_location || 'Not set';
              const trackingNumber = firstItem.orders?.tracking_number || 'Not set';
              const totalItems = customerItems.length;
              const packedItems = customerItems.filter(i => i.status === 'packed').length;
              const pendingItems = customerItems.filter(i => i.status === 'pending').length;
              const inTrayItems = customerItems.filter(i => i.status === 'in_tray').length;
              const isComplete = packedItems === totalItems;

              return (
                <div key={customerNumber} className={`rounded-xl shadow-lg overflow-hidden border-2 ${isComplete ? 'bg-green-50 border-green-400' : 'bg-white border-gray-200'}`}>
                  <div className={`bg-gradient-to-r ${isComplete ? 'from-green-600 to-green-700' : 'from-blue-600 to-blue-700'} text-gray-900 px-4 md:px-6 py-4`}>
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`bg-white ${isComplete ? 'text-green-700' : 'text-blue-700'} rounded-lg px-3 py-2 flex-shrink-0`}>
                          <div className="text-xs font-semibold">CUSTOMER</div>
                          <div className="text-xl md:text-2xl font-bold">#{customerNumber}</div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-lg md:text-xl font-bold truncate">{userId}</div>
                          <div className={`text-xs md:text-sm ${isComplete ? 'text-green-200' : 'text-blue-200'} flex items-center gap-1 md:gap-2`}>
                            <MapPin className="w-3 h-3 md:w-4 md:h-4 flex-shrink-0" />
                            <span className="truncate">Tray: {trayLocation}</span>
                          </div>
                          <div className={`text-xs md:text-sm ${isComplete ? 'text-green-200' : 'text-blue-200'} flex items-center gap-1 md:gap-2 mt-1`}>
                            <Package className="w-3 h-3 md:w-4 md:h-4 flex-shrink-0" />
                            <span className="font-mono break-all">Tracking: {trackingNumber}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-left md:text-right flex-shrink-0">
                        <div className={`text-xs md:text-sm ${isComplete ? 'text-green-200' : 'text-blue-200'}`}>Progress</div>
                        <div className="text-xl md:text-2xl font-bold">{packedItems}/{totalItems}</div>
                        <div className={`text-xs ${isComplete ? 'text-green-200' : 'text-blue-200'}`}>
                          {pendingItems} pending • {inTrayItems} in tray
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 md:p-6">
                    <div className="grid grid-cols-1 gap-3 md:gap-4">
                      {customerItems.map((item) => {
                        const getItemBackgroundColor = (status: string) => {
                          switch (status) {
                            case 'pending': return 'bg-gray-50';
                            case 'in_tray': return 'bg-cyan-50';
                            case 'packed': return 'bg-green-50';
                            case 'on_floor': return 'bg-orange-50';
                            default: return 'bg-white';
                          }
                        };

                        const getItemBorderColor = (status: string) => {
                          switch (status) {
                            case 'pending': return 'border-gray-300';
                            case 'in_tray': return 'border-cyan-300';
                            case 'packed': return 'border-green-300';
                            case 'on_floor': return 'border-orange-300';
                            default: return 'border-gray-200';
                          }
                        };

                        return (
                        <div
                          key={item.id}
                          ref={(el) => (itemRowRefs.current[item.id] = el)}
                          className={`border-2 rounded-lg p-3 md:p-4 transition-all duration-500 ${
                            highlightedItemId === item.id
                              ? 'bg-yellow-100 border-yellow-400 scale-[1.02] shadow-lg'
                              : `${getItemBackgroundColor(item.status)} ${getItemBorderColor(item.status)} hover:shadow-md`
                          }`}
                        >
                          <div className="flex flex-col gap-3">
                            <div className="flex items-start justify-between gap-2 min-w-0">
                              <div className="bg-gray-100 px-3 py-2 rounded-lg flex-shrink-0">
                                <div className="text-xs text-gray-600 font-semibold">ITEM #</div>
                                <div className="font-mono text-base md:text-lg font-bold text-gray-900">{formatItemLabel(item)}</div>
                              </div>

                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                <button
                                  onClick={() => handleEdit(item)}
                                  className="p-1.5 md:p-2 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg transition-colors"
                                  title="Edit item"
                                >
                                  <Edit2 className="w-4 h-4 md:w-5 md:h-5" />
                                </button>
                                <button
                                  onClick={() => handleShowHistory(item.id)}
                                  className="p-1.5 md:p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
                                  title="View history"
                                >
                                  <History className="w-4 h-4 md:w-5 md:h-5" />
                                </button>
                                <button
                                  onClick={() => handleDelete(item)}
                                  className="p-1.5 md:p-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-colors"
                                  title="Delete item"
                                >
                                  <Trash2 className="w-4 h-4 md:w-5 md:h-5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 md:gap-3">
                              {item.item_name && (
                                <div className="col-span-2">
                                  <div className="text-xs text-gray-600 font-semibold mb-1">WHATNOT ITEM NAME</div>
                                  <div className="text-xs md:text-sm font-semibold text-gray-900 break-words">
                                    {item.item_name}
                                  </div>
                                </div>
                              )}

                              {item.whatnot_order_id && (
                                <div className="col-span-2">
                                  <div className="text-xs text-gray-600 font-semibold mb-1">WHATNOT ORDER ID</div>
                                  <div className="text-xs md:text-sm font-mono font-semibold text-blue-700">
                                    {item.whatnot_order_id}
                                  </div>
                                </div>
                              )}

                              <div>
                                <div className="text-xs text-gray-600 font-semibold mb-1">STATUS</div>
                                <span className={`px-2 md:px-3 py-1 rounded-full text-xs font-semibold border ${getStatusColor(item.status)} inline-block w-full text-center`}>
                                  {(item.status || 'pending').replace('_', ' ').toUpperCase()}
                                </span>
                              </div>

                              <div>
                                <div className="text-xs text-gray-600 font-semibold mb-1">CONDITION</div>
                                <span className={`px-2 md:px-3 py-1 rounded-lg text-xs font-semibold ${getConditionColor(item.condition)} inline-block w-full text-center`}>
                                  {(item.condition || 'good').toUpperCase()}
                                </span>
                              </div>

                              <div className="col-span-2">
                                <div className="text-xs text-gray-600 font-semibold mb-1">LOCATION</div>
                                <div className="flex items-center gap-1 md:gap-2 text-xs md:text-sm font-semibold text-gray-900">
                                  <MapPin className="w-3 h-3 md:w-4 md:h-4 text-gray-500 flex-shrink-0" />
                                  <span className="truncate">{item.location || trayLocation}</span>
                                </div>
                              </div>
                            </div>

                            {item.notes && (
                              <div className="min-w-0">
                                <div className="text-xs text-gray-600 font-semibold mb-1">NOTES</div>
                                <div className="text-xs md:text-sm text-gray-700 break-words">{item.notes}</div>
                              </div>
                            )}
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {editingItem && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-blue-700 text-gray-900 px-6 py-4 flex items-center justify-between">
                <h2 className="text-2xl font-bold">Edit Item</h2>
                <button onClick={() => setEditingItem(null)} className="p-2 hover:bg-blue-800 rounded-lg transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Item Number</label>
                  <input
                    type="text"
                    value={editingItem.item_number}
                    disabled
                    className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg bg-gray-100 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Status</label>
                  <select
                    value={editingItem.status}
                    onChange={(e) => setEditingItem({ ...editingItem, status: e.target.value })}
                    className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_tray">In Tray</option>
                    <option value="packed">Packed</option>
                    <option value="on_floor">On Floor</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Condition</label>
                  <select
                    value={editingItem.condition}
                    onChange={(e) => setEditingItem({ ...editingItem, condition: e.target.value })}
                    className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  >
                    <option value="good">Good</option>
                    <option value="damaged">Damaged</option>
                    <option value="missing">Missing</option>
                    <option value="hold">Hold</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Location</label>
                  <input
                    type="text"
                    value={editingItem.location || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, location: e.target.value })}
                    placeholder="Enter location..."
                    className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Notes</label>
                  <textarea
                    value={editingItem.notes || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, notes: e.target.value })}
                    placeholder="Add notes..."
                    rows={3}
                    className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => setEditingItem(null)}
                    className="flex-1 px-4 py-3 bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 transition-colors font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    className="flex-1 px-4 py-3 bg-blue-600 text-gray-900 rounded-lg hover:bg-blue-700 transition-colors font-semibold flex items-center justify-center gap-2"
                  >
                    <Save className="w-5 h-5" />
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {showHistory && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-gray-700 to-gray-800 text-gray-900 px-6 py-4 flex items-center justify-between">
                <h2 className="text-2xl font-bold">Item History</h2>
                <button onClick={() => setShowHistory(null)} className="p-2 hover:bg-gray-900 rounded-lg transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6">
                {history.length === 0 ? (
                  <p className="text-center text-gray-700 py-8">No history available</p>
                ) : (
                  <div className="space-y-4">
                    {history.map((h) => (
                      <div key={h.id} className="border-2 border-gray-200 rounded-lg p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <History className="w-5 h-5 text-blue-600" />
                            <span className="font-semibold text-gray-900 capitalize">{h.action}</span>
                          </div>
                          <span className="text-sm text-gray-600">
                            {new Date(h.created_at).toLocaleString()}
                          </span>
                        </div>
                        {h.notes && (
                          <p className="text-sm text-gray-600 mb-2">{h.notes}</p>
                        )}
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div className="bg-red-50 p-3 rounded-lg">
                            <div className="font-semibold text-red-700 mb-1">Before</div>
                            <pre className="text-xs text-red-900 overflow-x-auto">
                              {JSON.stringify(h.old_value, null, 2)}
                            </pre>
                          </div>
                          <div className="bg-green-50 p-3 rounded-lg">
                            <div className="font-semibold text-green-700 mb-1">After</div>
                            <pre className="text-xs text-green-900 overflow-x-auto">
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

        <CameraScannerModal
          isOpen={showCameraScannerTray}
          onClose={() => setShowCameraScannerTray(false)}
          onScan={(barcode) => {
            setScanToTrayInput(barcode);
            handleScanToTray(barcode);
          }}
          title="Scan Item to Tray"
        />

        <CameraScannerModal
          isOpen={showCameraScannerBox}
          onClose={() => setShowCameraScannerBox(false)}
          onScan={(barcode) => {
            setScanToBoxInput(barcode);
            handleScanToBox(barcode);
          }}
          title="Scan Item to Box"
        />

        {showTrackingPrompt && completedOrder && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-6">
            <div className="bg-gradient-to-br from-green-900 to-green-800 border-4 border-green-500 rounded-2xl p-8 max-w-2xl w-full shadow-2xl animate-pulse">
              <div className="text-center mb-6">
                <div className="w-20 h-20 bg-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Package className="w-10 h-10 text-gray-900" />
                </div>
                <h2 className="text-4xl font-bold text-gray-900 mb-2">BOX COMPLETE!</h2>
                <p className="text-xl text-green-200">All items have been scanned</p>
              </div>

              <div className="bg-green-950/50 border-2 border-green-600 rounded-xl p-6 mb-6">
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div>
                    <div className="text-3xl font-bold text-gray-900 mb-1">{completedOrder.user_id}</div>
                    <div className="text-sm text-green-300">Customer</div>
                  </div>
                  <div>
                    <div className="text-3xl font-bold text-gray-900 mb-1">#{completedOrder.customer_number}</div>
                    <div className="text-sm text-green-300">Order Number</div>
                  </div>
                </div>
              </div>

              <div className="bg-blue-900/50 border-4 border-blue-500 rounded-xl p-8 mb-6">
                <h3 className="text-3xl font-bold text-blue-200 mb-4 text-center">VERIFY CUSTOMER NAME</h3>
                <p className="text-blue-100 text-center text-lg mb-6">Check that this name matches the name on your postage label</p>
                <div className="bg-white rounded-xl p-8 border-4 border-blue-400">
                  <div className="text-center">
                    <div className="text-gray-600 text-sm font-semibold mb-2">Customer Name:</div>
                    <div className="text-5xl font-bold text-gray-900 mb-2">{completedOrder.user_id}</div>
                    <div className="text-gray-600 text-lg">Does this match your postage label?</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={() => handleNameVerification(true)}
                  className="w-full px-6 py-5 bg-green-600 hover:bg-green-500 text-white rounded-xl font-bold text-xl transition-colors flex items-center justify-center gap-3 shadow-lg"
                >
                  <CheckCircle className="w-8 h-8" />
                  YES - Name Matches, Complete Order
                </button>
                <button
                  onClick={() => handleNameVerification(false)}
                  className="w-full px-6 py-5 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold text-xl transition-colors flex items-center justify-center gap-3 shadow-lg"
                >
                  <XCircle className="w-8 h-8" />
                  NO - Name Does NOT Match
                </button>
                <button
                  onClick={() => {
                    setShowTrackingPrompt(false);
                    setCompletedOrder(null);
                    boxInputRef.current?.focus();
                  }}
                  className="w-full px-6 py-4 bg-slate-600 hover:bg-slate-700 text-white rounded-xl font-bold text-lg transition-colors"
                >
                  Skip for Now
                </button>
              </div>
            </div>
          </div>
        )}

        <ScanResultOverlay
          result={scanResult.result}
          message={scanResult.message}
          itemNumber={scanResult.itemNumber}
          onComplete={() => setScanResult({ result: null, message: '', itemNumber: '' })}
        />
      </div>
    </div>
  );
}
