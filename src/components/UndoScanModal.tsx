import { useState, useEffect } from 'react';
import { History, Undo2, Package, Clock, User, X, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';

interface ScanLogEntry {
  id: string;
  item_id: string | null;
  order_id: string | null;
  scan_type: string;
  result: string;
  scanned_at: string;
  items?: {
    id: string;
    item_number: string;
    status: string;
    order_id: string;
  };
  orders?: {
    id: string;
    user_id: string;
    tray_location: string;
    customer_number: number;
  };
}

interface UndoScanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function UndoScanModal({ isOpen, onClose, onSuccess }: UndoScanModalProps) {
  const { organization } = useOrganization();
  const [scans, setScans] = useState<ScanLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [undoing, setUndoing] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'to_tray' | 'to_box'>('all');

  useEffect(() => {
    if (isOpen && organization?.id) {
      loadScans();

      const subscription = supabase
        .channel(`undo_scan_updates_${organization.id}`)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'scan_logs',
          filter: `org_id=eq.${organization.id}`
        }, loadScans)
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [isOpen, filter, organization?.id]);

  const loadScans = async () => {
    if (!organization?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    // CRITICAL: Filter by org_id to prevent cross-tenant data access
    let query = supabase
      .from('scan_logs')
      .select(`
        *,
        items (*),
        orders (*)
      `)
      .eq('org_id', organization.id)
      .eq('result', 'success')
      .not('item_id', 'is', null)
      .order('scanned_at', { ascending: false })
      .limit(20);

    if (filter !== 'all') {
      query = query.eq('scan_type', filter);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error loading scans:', error);
    } else {
      setScans(data || []);
    }
    setLoading(false);
  };

  const handleUndo = async (scan: ScanLogEntry) => {
    if (!scan.item_id) return;

    const confirmed = confirm(`Are you sure you want to undo this scan for ${scan.items?.item_number || 'this item'}?`);
    if (!confirmed) return;

    setUndoing(scan.id);

    try {
      const { data: item } = await supabase
        .from('items')
        .select('*')
        .eq('id', scan.item_id)
        .maybeSingle();

      if (!item) {
        alert('Item not found');
        return;
      }

      if (scan.scan_type === 'to_tray' && (item.status === 'in_tray' || item.status === 'on_floor')) {
        await supabase
          .from('items')
          .update({
            status: 'pending',
            scanned_to_tray_at: null,
            location: null,
            is_floor_item: false
          })
          .eq('id', scan.item_id);

        const { data: orderItems } = await supabase
          .from('items')
          .select('status')
          .eq('order_id', scan.order_id);

        const anyInTray = orderItems?.some(i => i.status === 'in_tray' || i.status === 'on_floor');

        await supabase
          .from('orders')
          .update({
            status: anyInTray ? 'in_tray' : 'pending'
          })
          .eq('id', scan.order_id);

        await supabase.from('item_history').insert({
          org_id: organization.id,
          item_id: scan.item_id,
          order_id: scan.order_id,
          action: 'undo_tray_scan',
          previous_value: { status: item.status },
          new_value: { status: 'pending' },
          notes: 'Scan undone by user'
        });
      } else if (scan.scan_type === 'to_box' && item.status === 'packed') {
        await supabase
          .from('items')
          .update({
            status: 'in_tray',
            scanned_to_box_at: null
          })
          .eq('id', scan.item_id);

        const { data: orderItems } = await supabase
          .from('items')
          .select('status')
          .eq('order_id', scan.order_id);

        const allPacked = orderItems?.every(i => i.status === 'packed');
        const anyPacked = orderItems?.some(i => i.status === 'packed');

        await supabase
          .from('orders')
          .update({
            status: allPacked ? 'complete' : anyPacked ? 'packing' : 'ready_to_box',
            completed_at: null
          })
          .eq('id', scan.order_id);

        await supabase.from('item_history').insert({
          org_id: organization.id,
          item_id: scan.item_id,
          order_id: scan.order_id,
          action: 'undo_box_scan',
          previous_value: { status: item.status },
          new_value: { status: 'in_tray' },
          notes: 'Scan undone by user'
        });
      }

      if (onSuccess) {
        onSuccess();
      }

      loadScans();
    } catch (error) {
      console.error('Error undoing scan:', error);
      alert('Failed to undo scan. Please try again.');
    } finally {
      setUndoing(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <History className="w-6 h-6" />
            <div>
              <h2 className="text-2xl font-bold">Undo Recent Scans</h2>
              <p className="text-blue-100 text-sm">Revert successful scans</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-blue-800 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 border-b border-gray-200">
          <div className="flex gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                filter === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              All Scans
            </button>
            <button
              onClick={() => setFilter('to_tray')}
              className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                filter === 'to_tray'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Tray Scans
            </button>
            <button
              onClick={() => setFilter('to_box')}
              className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                filter === 'to_box'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Box Scans
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading scans...</p>
            </div>
          ) : scans.length === 0 ? (
            <div className="text-center py-12">
              <History className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-600 text-lg font-semibold">No recent scans</p>
              <p className="text-gray-500 text-sm">Successful scans will appear here</p>
            </div>
          ) : (
            <div className="space-y-4">
              {scans.map((scan) => (
                <div
                  key={scan.id}
                  className="border-2 border-green-200 bg-green-50 rounded-lg p-4 transition-all hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        <span className="text-xs font-bold uppercase px-2 py-1 rounded bg-green-200 text-green-900">
                          Success
                        </span>
                        <span className="text-xs font-semibold text-gray-600 uppercase px-2 py-1 bg-white rounded">
                          {scan.scan_type === 'to_tray' ? 'To Tray' : 'To Box'}
                        </span>
                      </div>

                      <div className="space-y-1">
                        {scan.items && (
                          <div className="flex items-center gap-2 text-sm">
                            <Package className="w-4 h-4 text-gray-600" />
                            <span className="font-bold text-gray-900">{scan.items.item_number}</span>
                            <span className="text-gray-600">→</span>
                            <span className="text-gray-700 capitalize">{scan.items.status.replace('_', ' ')}</span>
                          </div>
                        )}
                        {scan.orders && (
                          <div className="flex items-center gap-2 text-sm text-gray-700">
                            <User className="w-4 h-4 text-gray-600" />
                            <span>{scan.orders.user_id} • Tray {scan.orders.tray_location} • Customer #{scan.orders.customer_number}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-xs text-gray-600">
                          <Clock className="w-3 h-3" />
                          <span>{new Date(scan.scanned_at).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleUndo(scan)}
                      disabled={undoing === scan.id}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors flex items-center gap-2 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Undo2 className="w-4 h-4" />
                      {undoing === scan.id ? 'Undoing...' : 'Undo'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-200 bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <AlertCircle className="w-4 h-4" />
              <p>
                Only successful scans from the last 20 can be undone
              </p>
            </div>
            <button
              onClick={onClose}
              className="px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
