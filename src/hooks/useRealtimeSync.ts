import { useEffect, useCallback } from 'react';
import { useOrganization } from '../contexts/OrganizationContext';
import { realtimeSyncService, SyncEventType, SyncCallback } from '../services/realtimeSync';

export function useRealtimeSync() {
  const { organization } = useOrganization();

  useEffect(() => {
    if (organization?.id) {
      console.log('[useRealtimeSync] Initializing for org:', organization.id);
      realtimeSyncService.initialize(organization.id);
    } else {
      console.warn('[useRealtimeSync] No organization ID available');
    }

    return () => {
      console.log('[useRealtimeSync] Cleanup triggered');
      // Add small delay to prevent aggressive cleanup during React re-renders
      const timeoutId = setTimeout(() => {
        realtimeSyncService.cleanup();
      }, 100);

      return () => clearTimeout(timeoutId);
    };
  }, [organization?.id]);

  const subscribe = useCallback((eventType: SyncEventType, callback: SyncCallback) => {
    return realtimeSyncService.on(eventType, callback);
  }, []);

  const unsubscribe = useCallback((eventType: SyncEventType, callback?: SyncCallback) => {
    realtimeSyncService.off(eventType, callback);
  }, []);

  const getDeviceId = useCallback(() => {
    return realtimeSyncService.getDeviceId();
  }, []);

  const isActive = useCallback(() => {
    return realtimeSyncService.isActive();
  }, []);

  return {
    subscribe,
    unsubscribe,
    getDeviceId,
    isActive,
  };
}
