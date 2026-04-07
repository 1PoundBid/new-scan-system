import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Package, MapPin, CheckCircle, Clock, Box as BoxIcon } from 'lucide-react';
import { supabase, Order } from '../lib/supabase';
import { voiceService } from '../utils/voiceService';
import { findItemByBarcode } from '../utils/barcodeNormalizer';
import { useOrganization } from '../contexts/OrganizationContext';

interface WarehouseLocationsProps {
  onBack: () => void;
}

interface OrderWithItems {
  id: string;
  user_id: string;
  customer_number: number;
  tray_location: string;
  box_size: string;
  status: string;
  items: {
    id: string;
    item_number: string;
    status: string;
    tray_location: string | null;
  }[];
}

export default function WarehouseLocations({ onBack }: WarehouseLocationsProps) {
  const { organization } = useOrganization();
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'in_tray' | 'packed'>('all');
  const [trayInput, setTrayInput] = useState('');
  const [boxInput, setBoxInput] = useState('');
  const [trayMessage, setTrayMessage] = useState<{ text: string; type: 'success' | 'error' | 'warning' } | null>(null);
  const [boxMessage, setBoxMessage] = useState<{ text: string; type: 'success' | 'error' | 'warning' } | null>(null);
  const trayInputRef = useRef<HTMLInputElement>(null);
  const boxInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadWarehouseData();
    const interval = setInterval(loadWarehouseData, 2000);
    return () => clearInterval(interval);
  }, []);

  const loadWarehouseData = async () => {
    try {
      const { data: ordersData } = await supabase
        .from('orders')
        .select('*')
        .order('tray_location', { ascending: true });

      if (ordersData) {
        const ordersWithItems = await Promise.all(
          ordersData.map(async (order) => {
            const { data: items } = await supabase
              .from('items')
              .select('*')
              .eq('order_id', order.id);

            return {
              ...order,
              items: items || []
            };
          })
        );

        setOrders(ordersWithItems);
      }
    } catch (error) {
      console.error('Error loading warehouse data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredOrders = orders.filter(order => {
    if (filter === 'all') return true;
    if (filter === 'in_tray') return order.status === 'in_tray' || order.status === 'ready_to_box';
    if (filter === 'packed') return order.status === 'complete' || order.status === 'packing';
    return true;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-gray-100 text-gray-800 border-gray-300';
      case 'in_tray': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'ready_to_box': return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'packing': return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'complete': return 'bg-green-100 text-green-800 border-green-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending': return <Clock className="w-4 h-4" />;
      case 'in_tray': return <Package className="w-4 h-4" />;
      case 'ready_to_box': return <BoxIcon className="w-4 h-4" />;
      case 'packing': return <BoxIcon className="w-4 h-4" />;
      case 'complete': return <CheckCircle className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  const handleTrayScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trayInput.trim()) return;

    const item = await findItemByBarcode(supabase, trayInput, organization?.id);

    if (!item) {
      setTrayMessage({ text: 'Item not found', type: 'error' });
      voiceService.speak('Item not found', true);
      setTrayInput('');
      setTimeout(() => setTrayMessage(null), 3000);
      return;
    }

    const itemOrder = item.orders as unknown as Order;

    if (item.status === 'in_tray') {
      setTrayMessage({ text: 'Already scanned', type: 'warning' });
      voiceService.speak('Already scanned', true);
      setTrayInput('');
      setTimeout(() => setTrayMessage(null), 3000);
      return;
    }

    await supabase
      .from('items')
      .update({
        status: 'in_tray',
        tray_location: itemOrder.tray_location
      })
      .eq('id', item.id);

    const { data: allItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', item.order_id);

    const allScanned = allItems?.every(i => i.status === 'in_tray' || i.status === 'packed');

    if (allScanned) {
      await supabase
        .from('orders')
        .update({ status: 'ready_to_box' })
        .eq('id', item.order_id);
    } else {
      await supabase
        .from('orders')
        .update({ status: 'in_tray' })
        .eq('id', item.order_id);
    }

    await supabase.from('scan_logs').insert({
      item_id: item.id,
      order_id: item.order_id,
      scan_type: 'to_tray',
      result: 'success'
    });

    setTrayMessage({ text: `Tray ${itemOrder.tray_location}`, type: 'success' });
    voiceService.speak(`Tray ${itemOrder.tray_location}`);
    setTrayInput('');
    setTimeout(() => setTrayMessage(null), 3000);
    loadWarehouseData();
  };

  const handleBoxScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boxInput.trim()) return;

    const item = await findItemByBarcode(supabase, boxInput, organization?.id);

    if (!item) {
      setBoxMessage({ text: 'Item not found', type: 'error' });
      voiceService.speak('Item not found', true);
      setBoxInput('');
      setTimeout(() => setBoxMessage(null), 3000);
      return;
    }

    const itemOrder = item.orders as unknown as Order;

    if (item.status === 'packed') {
      setBoxMessage({ text: 'Already packed', type: 'warning' });
      voiceService.speak('Already packed', true);
      setBoxInput('');
      setTimeout(() => setBoxMessage(null), 3000);
      return;
    }

    await supabase
      .from('items')
      .update({ status: 'packed' })
      .eq('id', item.id);

    const { data: allItems } = await supabase
      .from('items')
      .select('*')
      .eq('order_id', item.order_id);

    const allPacked = allItems?.every(i => i.status === 'packed');
    const remaining = allItems?.filter(i => i.status !== 'packed').length || 0;

    if (allPacked) {
      await supabase
        .from('orders')
        .update({ status: 'complete' })
        .eq('id', item.order_id);
    } else {
      await supabase
        .from('orders')
        .update({ status: 'packing' })
        .eq('id', item.order_id);
    }

    await supabase.from('scan_logs').insert({
      item_id: item.id,
      order_id: item.order_id,
      scan_type: 'to_box',
      result: 'success'
    });

    setBoxMessage({ text: `${itemOrder.user_id} — ${remaining} remaining`, type: 'success' });
    voiceService.speak(`${itemOrder.user_id}. ${remaining} remaining`);
    setBoxInput('');
    setTimeout(() => setBoxMessage(null), 3000);
    loadWarehouseData();
  };

  const stats = {
    totalOrders: orders.length,
    inTray: orders.filter(o => o.status === 'in_tray' || o.status === 'ready_to_box').length,
    packed: orders.filter(o => o.status === 'complete' || o.status === 'packing').length,
    totalItems: orders.reduce((acc, o) => acc + o.items.length, 0),
    itemsInTray: orders.reduce((acc, o) => acc + o.items.filter(i => i.status === 'in_tray' || i.status === 'on_floor').length, 0),
    itemsPacked: orders.reduce((acc, o) => acc + o.items.filter(i => i.status === 'packed').length, 0)
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <button
            onClick={onBack}
            className="mb-6 w-full sm:w-auto bg-slate-600 hover:bg-slate-700 text-white px-4 sm:px-6 py-2 sm:py-3 rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Dashboard
          </button>

          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-36 w-auto" />
              <div>
                <h1 className="text-4xl font-bold text-gray-900 mb-2">Warehouse Locations</h1>
                <p className="text-gray-600 text-lg">Real-time overview of all items and their locations</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Scan to Tray</h3>
              <form onSubmit={handleTrayScan} className="space-y-3">
                <input
                  ref={trayInputRef}
                  type="text"
                  value={trayInput}
                  onChange={(e) => setTrayInput(e.target.value)}
                  placeholder="Scan item barcode..."
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-lg"
                  autoComplete="off"
                />
                {trayMessage && (
                  <div className={`p-3 rounded-lg ${
                    trayMessage.type === 'success' ? 'bg-green-100 text-green-800 border border-green-300' :
                    trayMessage.type === 'warning' ? 'bg-yellow-100 text-yellow-800 border border-yellow-300' :
                    'bg-red-100 text-red-800 border border-red-300'
                  }`}>
                    <div className="font-semibold">{trayMessage.text}</div>
                  </div>
                )}
              </form>
            </div>

            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Scan to Box</h3>
              <form onSubmit={handleBoxScan} className="space-y-3">
                <input
                  ref={boxInputRef}
                  type="text"
                  value={boxInput}
                  onChange={(e) => setBoxInput(e.target.value)}
                  placeholder="Scan item barcode..."
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none text-lg"
                  autoComplete="off"
                />
                {boxMessage && (
                  <div className={`p-3 rounded-lg ${
                    boxMessage.type === 'success' ? 'bg-green-100 text-green-800 border border-green-300' :
                    boxMessage.type === 'warning' ? 'bg-yellow-100 text-yellow-800 border border-yellow-300' :
                    'bg-red-100 text-red-800 border border-red-300'
                  }`}>
                    <div className="font-semibold">{boxMessage.text}</div>
                  </div>
                )}
              </form>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-lg p-4">
              <div className="text-3xl font-bold text-gray-900">{stats.totalOrders}</div>
              <div className="text-sm text-gray-600">Total Orders</div>
            </div>
            <div className="bg-yellow-50 rounded-lg p-4 border-2 border-yellow-300">
              <div className="text-3xl font-bold text-yellow-900">{stats.itemsInTray}</div>
              <div className="text-sm text-yellow-700">Items in Trays</div>
            </div>
            <div className="bg-green-50 rounded-lg p-4 border-2 border-green-300">
              <div className="text-3xl font-bold text-green-900">{stats.itemsPacked}</div>
              <div className="text-sm text-green-700">Items Packed</div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 mb-6">
            <div className="flex gap-2">
              <button
                onClick={() => setFilter('all')}
                className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                  filter === 'all'
                    ? 'bg-blue-600 text-gray-900'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All Orders ({orders.length})
              </button>
              <button
                onClick={() => setFilter('in_tray')}
                className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                  filter === 'in_tray'
                    ? 'bg-yellow-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                In Trays ({stats.inTray})
              </button>
              <button
                onClick={() => setFilter('packed')}
                className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                  filter === 'packed'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Packed ({stats.packed})
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="text-gray-900 text-xl">Loading warehouse data...</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filteredOrders.map((order) => (
              <div key={order.id} className="bg-white rounded-xl shadow-lg p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900">{order.user_id}</h3>
                    <p className="text-gray-600">Customer #{order.customer_number}</p>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-2 mb-1">
                      <MapPin className="w-5 h-5 text-blue-600" />
                      <span className="text-xl font-bold text-blue-900">Tray {order.tray_location}</span>
                    </div>
                    <div className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-semibold border ${getStatusColor(order.status)}`}>
                      {getStatusIcon(order.status)}
                      {order.status.replace('_', ' ').toUpperCase()}
                    </div>
                  </div>
                </div>

                <div className="mb-4 pb-4 border-b">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Box Size:</span>
                    <span className="font-semibold text-gray-900">{order.box_size}</span>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">
                    Items ({order.items.length})
                  </h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between p-3 rounded-lg border ${
                          item.status === 'packed'
                            ? 'bg-green-50 border-green-200'
                            : item.status === 'in_tray' || item.status === 'on_floor'
                            ? 'bg-yellow-50 border-yellow-200'
                            : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {item.status === 'packed' ? (
                            <CheckCircle className="w-4 h-4 text-green-600" />
                          ) : (
                            <Package className="w-4 h-4 text-yellow-600" />
                          )}
                          <span className="font-mono text-sm font-semibold">{item.item_number}</span>
                        </div>
                        <div className="text-xs font-semibold uppercase">
                          {item.status === 'packed' ? (
                            <span className="text-green-700">In Box</span>
                          ) : item.tray_location ? (
                            <span className="text-yellow-700">Tray {item.tray_location}</span>
                          ) : (
                            <span className="text-gray-600">Pending</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && filteredOrders.length === 0 && (
          <div className="text-center py-12">
            <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-400 text-xl">No orders found</p>
          </div>
        )}
      </div>
    </div>
  );
}
