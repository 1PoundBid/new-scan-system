import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { SubscriptionInfo } from '../utils/subscriptionHelpers';
import type { UsageStatus } from '../utils/usageTracking';
import { getOrganizationSubscription } from '../utils/subscriptionHelpers';
import { getOrganizationUsage } from '../utils/usageTracking';

interface SubscriptionContextType {
  subscription: SubscriptionInfo | null;
  usage: UsageStatus | null;
  loading: boolean;
  refreshSubscription: () => Promise<void>;
  refreshUsage: () => Promise<void>;
  canPerformAction: (action: 'scanOrder' | 'addUser' | 'makeApiCall') => boolean;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

interface SubscriptionProviderProps {
  children: ReactNode;
  orgId?: string;
}

export function SubscriptionProvider({ children, orgId }: SubscriptionProviderProps) {
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (orgId) {
      loadData();
      const interval = setInterval(loadUsage, 60000);
      return () => clearInterval(interval);
    } else {
      setLoading(false);
    }
  }, [orgId]);

  async function loadData() {
    await Promise.all([loadSubscription(), loadUsage()]);
    setLoading(false);
  }

  async function loadSubscription() {
    if (!orgId) return;
    try {
      const data = await getOrganizationSubscription(orgId);
      setSubscription(data);
    } catch (error) {
      console.error('Error loading subscription:', error);
    }
  }

  async function loadUsage() {
    if (!orgId) return;
    try {
      const data = await getOrganizationUsage(orgId);
      setUsage(data);
    } catch (error) {
      console.error('Error loading usage:', error);
    }
  }

  function canPerformAction(action: 'scanOrder' | 'addUser' | 'makeApiCall'): boolean {
    if (!usage) return true;
    return usage.canPerformAction[action];
  }

  const value: SubscriptionContextType = {
    subscription,
    usage,
    loading,
    refreshSubscription: loadSubscription,
    refreshUsage: loadUsage,
    canPerformAction,
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const context = useContext(SubscriptionContext);
  if (context === undefined) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
}
