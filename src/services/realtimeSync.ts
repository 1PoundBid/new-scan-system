import { supabase } from '../lib/supabase';
import { RealtimeChannel } from '@supabase/supabase-js';

type SyncEventType = 'item_updated' | 'order_updated' | 'scan_completed' | 'box_updated';

interface SyncEvent {
  type: SyncEventType;
  payload: any;
  orgId: string;
  deviceId?: string;
  timestamp: string;
}

type SyncCallback = (event: SyncEvent) => void;

class RealtimeSyncService {
  private channels: Map<string, RealtimeChannel> = new Map();
  private listeners: Map<SyncEventType, Set<SyncCallback>> = new Map();
  private currentOrgId: string | null = null;
  private deviceId: string;
  private isConnected: boolean = false;

  constructor() {
    this.deviceId = this.generateDeviceId();
  }

  private generateDeviceId(): string {
    const stored = sessionStorage.getItem('device_id');
    if (stored) return stored;

    const id = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    sessionStorage.setItem('device_id', id);
    return id;
  }

  async initialize(orgId: string) {
    // CRITICAL: Validate org_id before initializing channels
    if (!orgId || orgId.trim() === '') {
      console.error('[RealtimeSync] Cannot initialize without valid org_id');
      throw new Error('Organization ID is required for realtime sync initialization');
    }

    if (this.currentOrgId === orgId && this.isConnected) {
      console.log(`[RealtimeSync] Already connected to org ${orgId}`);
      return;
    }

    console.log(`[RealtimeSync] Initializing for org: ${orgId}`);
    await this.cleanup();
    this.currentOrgId = orgId;
    await this.setupChannels(orgId);
  }

  private async setupChannels(orgId: string) {
    // CRITICAL: Double-check org_id before setting up channels with filters
    if (!orgId || orgId.trim() === '') {
      console.error('[RealtimeSync] Cannot setup channels without valid org_id');
      throw new Error('Organization ID is required for channel setup');
    }

    console.log(`[RealtimeSync] Setting up channels for org: ${orgId}`);

    const itemsChannel = supabase
      .channel(`org_${orgId}_items`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'items',
          filter: `org_id=eq.${orgId}`
        },
        (payload) => {
          this.handleItemChange(payload);
        }
      )
      .subscribe((status) => {
        console.log('[RealtimeSync] Items channel status:', status);
        if (status === 'SUBSCRIBED') {
          this.isConnected = true;
          console.log('[RealtimeSync] Items channel subscribed');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('[RealtimeSync] Items channel error, will retry automatically');
        } else if (status === 'CLOSED') {
          console.warn('[RealtimeSync] Items channel closed');
          this.isConnected = false;
        }
      });

    const ordersChannel = supabase
      .channel(`org_${orgId}_orders`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `org_id=eq.${orgId}`
        },
        (payload) => {
          this.handleOrderChange(payload);
        }
      )
      .subscribe((status) => {
        console.log('[RealtimeSync] Orders channel status:', status);
      });

    const scanLogsChannel = supabase
      .channel(`org_${orgId}_scan_logs`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'scan_logs',
          filter: `org_id=eq.${orgId}`
        },
        (payload) => {
          this.handleScanLog(payload);
        }
      )
      .subscribe((status) => {
        console.log('[RealtimeSync] Scan logs channel status:', status);
      });

    const boxesChannel = supabase
      .channel(`org_${orgId}_boxes`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'boxes',
          filter: `org_id=eq.${orgId}`
        },
        (payload) => {
          this.handleBoxChange(payload);
        }
      )
      .subscribe((status) => {
        console.log('[RealtimeSync] Boxes channel status:', status);
      });

    this.channels.set('items', itemsChannel);
    this.channels.set('orders', ordersChannel);
    this.channels.set('scan_logs', scanLogsChannel);
    this.channels.set('boxes', boxesChannel);
  }

  private handleItemChange(payload: any) {
    const event: SyncEvent = {
      type: 'item_updated',
      payload: payload.new || payload.old,
      orgId: this.currentOrgId!,
      deviceId: this.deviceId,
      timestamp: new Date().toISOString()
    };
    this.emitEvent('item_updated', event);
  }

  private handleOrderChange(payload: any) {
    const event: SyncEvent = {
      type: 'order_updated',
      payload: payload.new || payload.old,
      orgId: this.currentOrgId!,
      deviceId: this.deviceId,
      timestamp: new Date().toISOString()
    };
    this.emitEvent('order_updated', event);
  }

  private handleScanLog(payload: any) {
    const event: SyncEvent = {
      type: 'scan_completed',
      payload: payload.new,
      orgId: this.currentOrgId!,
      deviceId: this.deviceId,
      timestamp: new Date().toISOString()
    };
    this.emitEvent('scan_completed', event);
  }

  private handleBoxChange(payload: any) {
    const event: SyncEvent = {
      type: 'box_updated',
      payload: payload.new || payload.old,
      orgId: this.currentOrgId!,
      deviceId: this.deviceId,
      timestamp: new Date().toISOString()
    };
    this.emitEvent('box_updated', event);
  }

  private emitEvent(type: SyncEventType, event: SyncEvent) {
    const callbacks = this.listeners.get(type);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(event);
        } catch (error) {
          console.error('Error in sync callback:', error);
        }
      });
    }
  }

  on(eventType: SyncEventType, callback: SyncCallback): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }

    this.listeners.get(eventType)!.add(callback);

    return () => {
      const callbacks = this.listeners.get(eventType);
      if (callbacks) {
        callbacks.delete(callback);
      }
    };
  }

  off(eventType: SyncEventType, callback?: SyncCallback) {
    if (callback) {
      const callbacks = this.listeners.get(eventType);
      if (callbacks) {
        callbacks.delete(callback);
      }
    } else {
      this.listeners.delete(eventType);
    }
  }

  async cleanup() {
    for (const [, channel] of this.channels) {
      await supabase.removeChannel(channel);
    }
    this.channels.clear();
    this.isConnected = false;
  }

  getDeviceId(): string {
    return this.deviceId;
  }

  isActive(): boolean {
    return this.isConnected && this.currentOrgId !== null;
  }
}

export const realtimeSyncService = new RealtimeSyncService();
export type { SyncEvent, SyncEventType, SyncCallback };
