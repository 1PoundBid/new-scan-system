import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useOrganization } from './OrganizationContext';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { supabase } from '../lib/supabase';

interface ProgressMetrics {
  totalOrders: number;
  pendingOrders: number;
  inTrayOrders: number;
  readyToBoxOrders: number;
  packingOrders: number;
  completeOrders: number;
  totalItems: number;
  itemsInTray: number;
  itemsPacked: number;
  damagedItems: number;
  totalBoxes: number;
  overallProgress: number;
  scanToTrayProgress: number;
  scanToBoxProgress: number;
  lastUpdated: Date;
}

interface ProgressContextType {
  metrics: ProgressMetrics;
  loading: boolean;
  refreshProgress: () => Promise<void>;
}

const defaultMetrics: ProgressMetrics = {
  totalOrders: 0,
  pendingOrders: 0,
  inTrayOrders: 0,
  readyToBoxOrders: 0,
  packingOrders: 0,
  completeOrders: 0,
  totalItems: 0,
  itemsInTray: 0,
  itemsPacked: 0,
  damagedItems: 0,
  totalBoxes: 0,
  overallProgress: 0,
  scanToTrayProgress: 0,
  scanToBoxProgress: 0,
  lastUpdated: new Date()
};

const ProgressContext = createContext<ProgressContextType | undefined>(undefined);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const { organization } = useOrganization();
  const { subscribe } = useRealtimeSync();
  const [metrics, setMetrics] = useState<ProgressMetrics>(defaultMetrics);
  const [loading, setLoading] = useState(true);

  const calculateProgress = async () => {
    if (!organization?.id) {
      setMetrics(defaultMetrics);
      setLoading(false);
      return;
    }

    try {
      const [ordersResult, itemsResult, boxesResult] = await Promise.all([
        supabase
          .from('orders')
          .select('status')
          .eq('org_id', organization.id),
        supabase
          .from('items')
          .select('status, condition')
          .eq('org_id', organization.id),
        supabase
          .from('boxes')
          .select('id')
          .eq('org_id', organization.id)
      ]);

      const orders = ordersResult.data || [];
      const items = itemsResult.data || [];
      const boxes = boxesResult.data || [];

      const totalOrders = orders.length;
      const pendingOrders = orders.filter(o => o.status === 'pending').length;
      const inTrayOrders = orders.filter(o => o.status === 'in_tray').length;
      const readyToBoxOrders = orders.filter(o => o.status === 'ready_to_box').length;
      const packingOrders = orders.filter(o => o.status === 'packing').length;
      const completeOrders = orders.filter(o => o.status === 'complete').length;

      const totalItems = items.length;
      const itemsInTray = items.filter(i => i.status === 'in_tray' || i.status === 'on_floor').length;
      const itemsPacked = items.filter(i => i.status === 'packed').length;
      const damagedItems = items.filter(i => i.condition === 'damaged').length;

      const overallProgress = totalOrders > 0 ? Math.round((completeOrders / totalOrders) * 100) : 0;
      const scanToTrayProgress = totalItems > 0 ? Math.round((itemsInTray + itemsPacked) / totalItems * 100) : 0;
      const scanToBoxProgress = totalItems > 0 ? Math.round((itemsPacked / totalItems) * 100) : 0;

      setMetrics({
        totalOrders,
        pendingOrders,
        inTrayOrders,
        readyToBoxOrders,
        packingOrders,
        completeOrders,
        totalItems,
        itemsInTray,
        itemsPacked,
        damagedItems,
        totalBoxes: boxes.length,
        overallProgress,
        scanToTrayProgress,
        scanToBoxProgress,
        lastUpdated: new Date()
      });

      setLoading(false);
    } catch (error) {
      console.error('Error calculating progress:', error);
      setLoading(false);
    }
  };

  const refreshProgress = async () => {
    await calculateProgress();
  };

  useEffect(() => {
    calculateProgress();
  }, [organization?.id]);

  useEffect(() => {
    if (!organization?.id) return;

    const unsubscribeItems = subscribe('item_updated', () => {
      calculateProgress();
    });

    const unsubscribeOrders = subscribe('order_updated', () => {
      calculateProgress();
    });

    const unsubscribeBoxes = subscribe('box_updated', () => {
      calculateProgress();
    });

    const unsubscribeScans = subscribe('scan_completed', () => {
      calculateProgress();
    });

    return () => {
      unsubscribeItems();
      unsubscribeOrders();
      unsubscribeBoxes();
      unsubscribeScans();
    };
  }, [organization?.id, subscribe]);

  return (
    <ProgressContext.Provider value={{ metrics, loading, refreshProgress }}>
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgress() {
  const context = useContext(ProgressContext);
  if (context === undefined) {
    throw new Error('useProgress must be used within a ProgressProvider');
  }
  return context;
}
