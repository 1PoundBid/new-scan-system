import { useState, useEffect, useRef } from 'react';
import { Package, Search, ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';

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

export default function BoxManagement({ onBack }: { onBack: () => void }) {
  const { organization } = useOrganization();
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredOrders, setFilteredOrders] = useState<OrderWithItems[]>([]);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const [lastScannedItemId, setLastScannedItemId] = useState<string | null>(null);
  const orderRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  useEffect(() => {
    loadOrders();

    const itemsSubscription = supabase
      .channel('box_management_items')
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
      .channel('box_management_scan_logs')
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
    };
  }, []);

  useEffect(() => {
    applyFilters();
  }, [orders, searchQuery]);

  const loadOrders = async () => {
    if (!organization) return;

    const [{ data: ordersData }, { data: allItems }] = await Promise.all([
      supabase
        .from('orders')
        .select('*')
        .eq('org_id', organization.id)
        .order('customer_number', { ascending: true }),
      supabase
        .from('items')
        .select('*')
        .eq('org_id', organization.id)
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
  };

  const applyFilters = () => {
    if (!searchQuery.trim()) {
      setFilteredOrders(orders);
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = orders.filter(order =>
      order.user_id.toLowerCase().includes(query) ||
      order.customer_number.toString().includes(query) ||
      order.tray_location.toLowerCase().includes(query)
    );
    setFilteredOrders(filtered);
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
    <div className="min-h-screen bg-gray-100 p-3 sm:p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-20 sm:h-28 md:h-36 w-auto flex-shrink-0" />
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 mb-1 sm:mb-2 truncate">Box Management</h1>
              <p className="text-sm sm:text-base text-gray-600 truncate">Track items being scanned into customer boxes</p>
            </div>
          </div>
          <button
            onClick={onBack}
            className="bg-slate-600 hover:bg-slate-700 text-white px-4 sm:px-6 py-3 rounded-lg transition-colors flex items-center justify-center gap-2 font-semibold whitespace-nowrap flex-shrink-0"
          >
            <ArrowLeft className="w-5 h-5 flex-shrink-0" />
            <span className="truncate">Back to Dashboard</span>
          </button>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6 mb-4 sm:mb-6">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by customer name, number, or tray..."
              className="w-full px-4 py-3 pl-12 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-base sm:text-lg"
            />
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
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
                <div className={`p-5 transition-colors duration-300 ${
                  isHighlighted
                    ? 'bg-gradient-to-r from-yellow-400 to-yellow-500'
                    : 'bg-gradient-to-r from-slate-700 to-slate-800'
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <Package className={`w-7 h-7 ${isHighlighted ? 'text-slate-900' : 'text-white'}`} />
                      <div>
                        <h3 className={`text-xl font-bold ${isHighlighted ? 'text-slate-900' : 'text-white'}`}>
                          {order.user_id}
                        </h3>
                        <p className={`text-sm ${isHighlighted ? 'text-slate-700' : 'text-slate-200'}`}>
                          Customer #{order.customer_number} • Tray {order.tray_location}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      isHighlighted
                        ? 'bg-white text-yellow-700 border-yellow-300'
                        : getStatusColor(order.status)
                    }`}>
                      {order.status.replace('_', ' ').toUpperCase()}
                    </span>
                    <span className={`text-sm font-bold ${isHighlighted ? 'text-slate-900' : 'text-white'}`}>
                      {order.box_size}
                    </span>
                  </div>
                </div>

                <div className="p-5">
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-semibold text-gray-700">Progress</span>
                      <span className="text-sm font-bold text-gray-900">
                        {packedItems} / {totalItems} items
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-green-500 to-green-600 h-full rounded-full transition-all duration-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">Items</h4>
                    {order.items.map((item) => {
                      const isScanned = item.status === 'packed';
                      const isJustScanned = lastScannedItemId === item.id && isHighlighted;

                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between p-3 rounded-lg border-2 transition-all duration-300 ${
                            isJustScanned
                              ? 'bg-yellow-100 border-yellow-400 shadow-md scale-105'
                              : isScanned
                              ? 'bg-green-50 border-green-300'
                              : 'bg-gray-50 border-gray-200'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            {isScanned ? (
                              <CheckCircle2 className={`w-5 h-5 ${isJustScanned ? 'text-yellow-600' : 'text-green-600'}`} />
                            ) : (
                              <Clock className="w-5 h-5 text-gray-400" />
                            )}
                            <span className={`font-mono text-sm font-semibold ${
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
                            <span className="text-xs text-gray-500">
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
        </div>

        {filteredOrders.length === 0 && (
          <div className="bg-white rounded-xl shadow-lg p-12 text-center">
            <Package className="w-16 h-16 mx-auto mb-4 text-gray-300" />
            <p className="text-gray-700 text-lg">No orders found</p>
            <p className="text-gray-400 text-sm mt-2">Upload a CSV file to start</p>
          </div>
        )}
      </div>
    </div>
  );
}
