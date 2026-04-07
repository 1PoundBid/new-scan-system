import { useState, useEffect, useRef } from 'react';
import { Package, Home, CheckCircle2, Clock, Search, Filter, Volume2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { voiceService } from '../utils/voiceService';
import { audioFeedbackService } from '../utils/audioFeedbackService';
import { visualFeedbackService } from '../utils/visualFeedbackService';
import { achievementSystem } from '../utils/achievementSystem';
import VoiceSearchButton from './VoiceSearchButton';
import AchievementBadge from './AchievementBadge';

interface Order {
  id: string;
  user_id: string;
  customer_number: number;
  box_size: string;
  tray_location: string;
  status: string;
  created_at: string;
}

interface Item {
  id: string;
  order_id: string;
  item_number: string;
  status: string;
  scanned_to_box_at: string | null;
}

interface OrderWithItems extends Order {
  items: Item[];
}

export default function MobileBoxManagement() {
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [filteredOrders, setFilteredOrders] = useState<OrderWithItems[]>([]);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const [lastScannedItemId, setLastScannedItemId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [volume, setVolume] = useState(100);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [unlockedAchievement, setUnlockedAchievement] = useState<any>(null);
  const [stats, setStats] = useState({ total: 0, pending: 0, readyToBox: 0, packing: 0, complete: 0 });
  const orderRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  useEffect(() => {
    loadOrders();

    achievementSystem.onAchievementUnlocked((achievement) => {
      setUnlockedAchievement(achievement);
      audioFeedbackService.playCelebrationSound();
      visualFeedbackService.createConfetti();
    });

    const itemsSubscription = supabase
      .channel('mobile_box_management_items')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'items' }, async (payload) => {
        const updatedItem = payload.new as Item;

        if (updatedItem.status === 'packed') {
          await loadOrders();

          setTimeout(() => {
            setHighlightedOrderId(updatedItem.order_id);
            setLastScannedItemId(updatedItem.id);

            setTimeout(() => {
              if (orderRefs.current[updatedItem.order_id]) {
                orderRefs.current[updatedItem.order_id]?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'center'
                });
              }
            }, 100);
          }, 200);
        }
      })
      .subscribe();

    const scanLogsSubscription = supabase
      .channel('mobile_box_management_scan_logs')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'scan_logs' }, async (payload) => {
        if (payload.new.scan_type === 'to_box' &&
            payload.new.result === 'success' &&
            payload.new.order_id) {

          await loadOrders();

          setTimeout(() => {
            setHighlightedOrderId(payload.new.order_id);
            setLastScannedItemId(payload.new.item_id);

            setTimeout(() => {
              if (orderRefs.current[payload.new.order_id]) {
                orderRefs.current[payload.new.order_id]?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'center'
                });
              }
            }, 100);
          }, 200);
        }
      })
      .subscribe();

    return () => {
      itemsSubscription.unsubscribe();
      scanLogsSubscription.unsubscribe();
      visualFeedbackService.cleanup();
    };
  }, []);

  useEffect(() => {
    voiceService.setVolume(volume / 100);
    audioFeedbackService.setVolume(volume / 100);
  }, [volume]);

  useEffect(() => {
    applyFilters();
  }, [orders, searchQuery, filterStatus]);

  const loadOrders = async () => {
    const [{ data: ordersData }, { data: allItems }] = await Promise.all([
      supabase
        .from('orders')
        .select('*')
        .order('customer_number', { ascending: true }),
      supabase
        .from('items')
        .select('*')
        .order('created_at', { ascending: true })
    ]);

    if (!ordersData) return;

    const itemsByOrderId = (allItems || []).reduce((acc, item) => {
      if (!acc[item.order_id]) {
        acc[item.order_id] = [];
      }
      acc[item.order_id].push(item);
      return acc;
    }, {} as Record<string, Item[]>);

    const ordersWithItems: OrderWithItems[] = ordersData.map(order => ({
      ...order,
      items: itemsByOrderId[order.id] || []
    }));

    setOrders(ordersWithItems);
    setStats({
      total: ordersWithItems.length,
      pending: ordersWithItems.filter(o => o.status === 'pending').length,
      readyToBox: ordersWithItems.filter(o => o.status === 'ready_to_box').length,
      packing: ordersWithItems.filter(o => o.status === 'packing').length,
      complete: ordersWithItems.filter(o => o.status === 'complete').length
    });
  };

  const applyFilters = () => {
    let filtered = [...orders];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(order =>
        order.user_id.toLowerCase().includes(query) ||
        order.customer_number.toString().includes(query) ||
        order.tray_location.toLowerCase().includes(query)
      );
    }

    if (filterStatus !== 'all') {
      filtered = filtered.filter(order => order.status === filterStatus);
    }

    setFilteredOrders(filtered);
  };

  const handleEnableVoice = () => {
    voiceService.speak('Voice feedback enabled', true);
    setVoiceEnabled(true);
  };

  const handleSearch = () => {
    if (searchQuery.trim() && filteredOrders.length > 0) {
      voiceService.speak(`Found ${filteredOrders.length} order${filteredOrders.length > 1 ? 's' : ''}`);
    }
  };

  const getOrderProgress = (order: OrderWithItems) => {
    const totalItems = order.items.length;
    const packedItems = order.items.filter(item => item.status === 'packed').length;
    const percentage = totalItems > 0 ? (packedItems / totalItems) * 100 : 0;
    return { totalItems, packedItems, percentage };
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'complete': return 'bg-green-100 text-green-800 border-green-300';
      case 'packing': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'ready_to_box': return 'bg-blue-100 text-blue-800 border-blue-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 pb-24">
      <div className="sticky top-0 bg-slate-800 shadow-lg z-10 px-4 py-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-20 w-auto max-w-[80px] flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-bold text-gray-900 truncate">Box Management</h1>
              <p className="text-gray-600 text-xs truncate">Track items being scanned</p>
            </div>
          </div>
          <a
            href="/mobile"
            className="bg-slate-600 hover:bg-slate-700 text-white p-3 rounded-lg transition-colors"
          >
            <Home className="w-6 h-6" />
          </a>
        </div>

        {!voiceEnabled && (
          <button
            onClick={handleEnableVoice}
            className="w-full mb-3 py-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-gray-900 rounded-lg font-bold transition-colors flex items-center justify-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            ENABLE VOICE
          </button>
        )}

        {voiceEnabled && (
          <div className="mb-3 bg-white border-2 border-gray-200 rounded-lg p-3">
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

        <div className="bg-white border-2 border-gray-200 rounded-lg p-3 mb-3">
          <div className="flex gap-2 mb-2">
            <div className="flex-1 relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Search orders..."
                className="w-full px-3 py-2 pl-9 bg-white border-2 border-gray-300 text-white rounded-lg focus:border-blue-500 focus:outline-none text-sm"
              />
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500" />
            </div>
            <VoiceSearchButton
              onResult={(text) => {
                setSearchQuery(text);
                setTimeout(() => handleSearch(), 100);
              }}
              size="sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-500" />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="flex-1 px-3 py-2 bg-white border-2 border-gray-300 text-white rounded-lg focus:border-blue-500 focus:outline-none text-sm"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="ready_to_box">Ready to Box</option>
              <option value="packing">Packing</option>
              <option value="complete">Complete</option>
            </select>
          </div>

          <div className="mt-2 text-xs text-gray-700 text-center">
            {filteredOrders.length} of {orders.length} orders
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1">
          <div className="bg-slate-950 border-2 border-gray-600 rounded-lg p-1.5 text-center">
            <div className="text-base font-bold text-gray-400">{stats.pending}</div>
            <div className="text-[10px] text-gray-600">Pending</div>
          </div>
          <div className="bg-slate-950 border-2 border-blue-600 rounded-lg p-1.5 text-center">
            <div className="text-base font-bold text-blue-400">{stats.readyToBox}</div>
            <div className="text-[10px] text-gray-600">Ready</div>
          </div>
          <div className="bg-slate-950 border-2 border-yellow-600 rounded-lg p-1.5 text-center">
            <div className="text-base font-bold text-yellow-400">{stats.packing}</div>
            <div className="text-[10px] text-gray-600">Packing</div>
          </div>
          <div className="bg-slate-950 border-2 border-green-600 rounded-lg p-1.5 text-center">
            <div className="text-base font-bold text-green-400">{stats.complete}</div>
            <div className="text-[10px] text-gray-600">Complete</div>
          </div>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {filteredOrders.map((order) => {
          const { totalItems, packedItems, percentage } = getOrderProgress(order);
          const isHighlighted = highlightedOrderId === order.id;

          return (
            <div
              key={order.id}
              ref={(el) => (orderRefs.current[order.id] = el)}
              className={`bg-white rounded-xl shadow-lg overflow-hidden transition-all duration-500 ${
                isHighlighted ? 'ring-4 ring-yellow-400 shadow-2xl scale-105' : ''
              }`}
            >
              <div className={`p-4 transition-colors duration-300 ${
                isHighlighted
                  ? 'bg-gradient-to-r from-yellow-400 to-yellow-500'
                  : 'bg-gradient-to-r from-slate-700 to-slate-800'
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Package className={`w-5 h-5 ${isHighlighted ? 'text-slate-900' : 'text-gray-900'} flex-shrink-0`} />
                    <div className="flex-1 min-w-0">
                      <h3 className={`text-base font-bold ${isHighlighted ? 'text-slate-900' : 'text-gray-900'} truncate`}>
                        {order.user_id}
                      </h3>
                      <p className={`text-xs ${isHighlighted ? 'text-slate-700' : 'text-gray-600'} truncate`}>
                        Customer #{order.customer_number} • Tray {order.tray_location}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className={`px-2 py-1 rounded-full text-xs font-bold border ${
                    isHighlighted
                      ? 'bg-white text-yellow-700 border-yellow-300'
                      : getStatusColor(order.status)
                  }`}>
                    {order.status.replace('_', ' ').toUpperCase()}
                  </span>
                  <span className={`text-xs font-bold ${isHighlighted ? 'text-slate-900' : 'text-gray-900'}`}>
                    {order.box_size}
                  </span>
                </div>
              </div>

              <div className="p-4">
                <div className="mb-3">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-semibold text-gray-700">Progress</span>
                    <span className="text-xs font-bold text-gray-900">
                      {packedItems} / {totalItems} items
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-green-500 to-green-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wide">Items</h4>
                  {order.items.map((item) => {
                    const isScanned = item.status === 'packed';
                    const isJustScanned = lastScannedItemId === item.id && isHighlighted;

                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between p-2 rounded-lg border-2 transition-all duration-300 ${
                          isJustScanned
                            ? 'bg-yellow-100 border-yellow-400 shadow-md scale-105'
                            : isScanned
                            ? 'bg-green-50 border-green-300'
                            : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          {isScanned ? (
                            <CheckCircle2 className={`w-4 h-4 ${isJustScanned ? 'text-yellow-600' : 'text-green-600'} flex-shrink-0`} />
                          ) : (
                            <Clock className="w-4 h-4 text-gray-400 flex-shrink-0" />
                          )}
                          <span className={`font-mono text-xs font-semibold truncate ${
                            isJustScanned
                              ? 'text-yellow-900'
                              : isScanned
                              ? 'text-green-900'
                              : 'text-gray-700'
                          }`}>
                            {item.item_number}
                          </span>
                        </div>
                        {isScanned && item.scanned_to_box_at && (
                          <span className="text-xs text-gray-500 flex-shrink-0">
                            {new Date(item.scanned_to_box_at).toLocaleTimeString()}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}

        {filteredOrders.length === 0 && orders.length === 0 && (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center">
            <Package className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-gray-700 text-lg">No orders found</p>
            <p className="text-gray-400 text-sm mt-2">Upload a CSV file to start</p>
          </div>
        )}

        {filteredOrders.length === 0 && orders.length > 0 && (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center">
            <Search className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-gray-700 text-lg">No matching orders</p>
            <p className="text-gray-400 text-sm mt-2">Try a different search or filter</p>
          </div>
        )}
      </div>

      {unlockedAchievement && (
        <AchievementBadge
          achievement={unlockedAchievement}
          onClose={() => setUnlockedAchievement(null)}
        />
      )}
    </div>
  );
}
