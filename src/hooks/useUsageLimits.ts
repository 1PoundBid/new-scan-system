import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';

export interface UsageLimit {
  allowed: boolean;
  current_usage: number;
  limit: number;
  unlimited: boolean;
  percentage: number;
  warning_level: 'none' | 'ok' | 'warning' | 'critical' | 'exceeded';
}

export interface UsageLimits {
  orders: UsageLimit | null;
  users: UsageLimit | null;
  api_calls: UsageLimit | null;
  pdf_uploads: UsageLimit | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useUsageLimits(): UsageLimits {
  const { organization } = useOrganization();
  const [orders, setOrders] = useState<UsageLimit | null>(null);
  const [users, setUsers] = useState<UsageLimit | null>(null);
  const [apiCalls, setApiCalls] = useState<UsageLimit | null>(null);
  const [pdfUploads, setPdfUploads] = useState<UsageLimit | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLimits = useCallback(async () => {
    if (!organization) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // No limits enforced - unlimited orders, users, and PDF uploads
      setOrders({
        allowed: true,
        current_usage: 0,
        limit: -1,
        unlimited: true,
        percentage: 0,
        warning_level: 'none',
      });

      setUsers({
        allowed: true,
        current_usage: 0,
        limit: -1,
        unlimited: true,
        percentage: 0,
        warning_level: 'none',
      });

      setPdfUploads({
        allowed: true,
        current_usage: 0,
        limit: -1,
        unlimited: true,
        percentage: 0,
        warning_level: 'none',
      });

      // Check API call limit (current day)
      const { data: apiData, error: apiError } = await supabase
        .from('api_call_logs')
        .select('call_count')
        .eq('org_id', organization.id)
        .eq('call_date', new Date().toISOString().split('T')[0])
        .eq('endpoint', 'general')
        .maybeSingle();

      if (!apiError && apiData) {
        // Get API limit from subscription
        const { data: subData } = await supabase
          .from('organization_subscriptions')
          .select('plan:subscription_plans(limits)')
          .eq('org_id', organization.id)
          .eq('status', 'active')
          .single();

        const apiLimit = subData?.plan?.limits?.api_calls_per_day ?? 100;
        const currentUsage = apiData.call_count;

        setApiCalls({
          allowed: apiLimit === -1 || currentUsage < apiLimit,
          current_usage: currentUsage,
          limit: apiLimit,
          unlimited: apiLimit === -1,
          percentage: apiLimit === -1 ? 0 : Math.round((currentUsage / apiLimit) * 100),
          warning_level:
            apiLimit === -1
              ? 'none'
              : currentUsage >= apiLimit
              ? 'exceeded'
              : currentUsage / apiLimit >= 0.9
              ? 'critical'
              : currentUsage / apiLimit >= 0.8
              ? 'warning'
              : 'ok',
        });
      } else {
        setApiCalls({
          allowed: true,
          current_usage: 0,
          limit: 100,
          unlimited: false,
          percentage: 0,
          warning_level: 'ok',
        });
      }
    } catch (err: any) {
      console.error('Error fetching usage limits:', err);
      setError(err.message || 'Failed to fetch usage limits');
    } finally {
      setLoading(false);
    }
  }, [organization]);

  useEffect(() => {
    fetchLimits();
  }, [fetchLimits]);

  return {
    orders,
    users,
    api_calls: apiCalls,
    pdf_uploads: pdfUploads,
    loading,
    error,
    refresh: fetchLimits,
  };
}

export function useOrderLimitCheck() {
  const { organization } = useOrganization();
  const [checking, setChecking] = useState(false);

  const checkLimit = useCallback(async (): Promise<UsageLimit> => {
    if (!organization) {
      throw new Error('No organization selected');
    }

    // No limits - always return unlimited
    return {
      allowed: true,
      current_usage: 0,
      limit: -1,
      unlimited: true,
      percentage: 0,
      warning_level: 'none',
    };
  }, [organization]);

  return { checkLimit, checking };
}

export function useUserSeatLimitCheck() {
  const { organization } = useOrganization();
  const [checking, setChecking] = useState(false);

  const checkLimit = useCallback(async (): Promise<UsageLimit> => {
    if (!organization) {
      throw new Error('No organization selected');
    }

    setChecking(true);
    try {
      const { data, error } = await supabase
        .rpc('check_user_seat_limit', { org_uuid: organization.id });

      if (error) throw error;
      return data;
    } catch (err: any) {
      console.error('Error checking user seat limit:', err);
      throw err;
    } finally {
      setChecking(false);
    }
  }, [organization]);

  return { checkLimit, checking };
}

export function useApiRateLimit() {
  const { organization } = useOrganization();

  const incrementApiCall = useCallback(
    async (endpoint: string = 'general'): Promise<UsageLimit> => {
      if (!organization) {
        throw new Error('No organization selected');
      }

      try {
        const { data, error } = await supabase
          .rpc('increment_api_call_count', {
            org_uuid: organization.id,
            endpoint_name: endpoint,
          });

        if (error) throw error;
        return data;
      } catch (err: any) {
        console.error('Error incrementing API call:', err);
        throw err;
      }
    },
    [organization]
  );

  return { incrementApiCall };
}

export function usePDFUploadLimitCheck() {
  const { organization } = useOrganization();
  const [checking, setChecking] = useState(false);

  const checkLimit = useCallback(async (): Promise<UsageLimit> => {
    if (!organization) {
      throw new Error('No organization selected');
    }

    // No limits - always return unlimited
    return {
      allowed: true,
      current_usage: 0,
      limit: -1,
      unlimited: true,
      percentage: 0,
      warning_level: 'none',
    };
  }, [organization]);

  return { checkLimit, checking };
}
