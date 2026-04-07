import { supabase } from '../lib/supabase';
import type { SubscriptionPlan, UsageTracking } from '../lib/supabase';

export interface UsageLimits {
  ordersPerMonth: number;
  users: number;
  dataRetentionDays: number;
  apiCallsPerDay: number;
  pdfUploadsPerMonth: number;
}

export interface CurrentUsage {
  ordersScanned: number;
  itemsTracked: number;
  apiCalls: number;
  pdfUploads: number;
}

export interface UsageStatus {
  usage: CurrentUsage;
  limits: UsageLimits;
  percentages: {
    orders: number;
    users: number;
    apiCalls: number;
    pdfUploads: number;
  };
  isOverLimit: {
    orders: boolean;
    users: boolean;
    apiCalls: boolean;
    pdfUploads: boolean;
  };
  canPerformAction: {
    scanOrder: boolean;
    addUser: boolean;
    makeApiCall: boolean;
    uploadPDF: boolean;
  };
}

export async function getOrganizationUsage(orgId: string): Promise<UsageStatus | null> {
  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

    const { data: subscription, error: subError } = await supabase
      .from('organization_subscriptions')
      .select(`
        *,
        plan:subscription_plans(*)
      `)
      .eq('org_id', orgId)
      .maybeSingle();

    if (subError) throw subError;
    if (!subscription || !subscription.plan) {
      return null;
    }

    const plan = subscription.plan as unknown as SubscriptionPlan;

    const { data: usageData, error: usageError } = await supabase
      .from('usage_tracking')
      .select('*')
      .eq('org_id', orgId)
      .or(`and(metric_name.eq.orders_scanned,period_start.gte.${monthStart.toISOString()},period_end.lte.${monthEnd.toISOString()}),and(metric_name.eq.items_tracked,period_start.gte.${monthStart.toISOString()},period_end.lte.${monthEnd.toISOString()}),and(metric_name.eq.api_calls,period_start.gte.${dayStart.toISOString()},period_end.lte.${dayEnd.toISOString()})`);

    if (usageError) throw usageError;

    const ordersUsage = usageData?.find(u => u.metric_name === 'orders_scanned')?.metric_value || 0;
    const itemsUsage = usageData?.find(u => u.metric_name === 'items_tracked')?.metric_value || 0;
    const apiUsage = usageData?.find(u => u.metric_name === 'api_calls')?.metric_value || 0;
    const pdfUploadsUsage = usageData?.find(u => u.metric_name === 'pdf_uploads')?.metric_value || 0;

    const { count: userCount } = await supabase
      .from('organization_members')
      .select('*', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .eq('status', 'active');

    const limits: UsageLimits = {
      ordersPerMonth: plan.limits.orders_per_month,
      users: plan.limits.users,
      dataRetentionDays: plan.limits.data_retention_days,
      apiCallsPerDay: plan.limits.api_calls_per_day,
      pdfUploadsPerMonth: plan.limits.pdf_uploads_per_month || 5,
    };

    const usage: CurrentUsage = {
      ordersScanned: ordersUsage,
      itemsTracked: itemsUsage,
      apiCalls: apiUsage,
      pdfUploads: pdfUploadsUsage,
    };

    const isUnlimited = (limit: number) => limit === -1;

    const calculatePercentage = (current: number, limit: number) => {
      if (isUnlimited(limit)) return 0;
      return Math.min(100, (current / limit) * 100);
    };

    const isOverLimit = {
      orders: !isUnlimited(limits.ordersPerMonth) && ordersUsage >= limits.ordersPerMonth,
      users: !isUnlimited(limits.users) && (userCount || 0) >= limits.users,
      apiCalls: !isUnlimited(limits.apiCallsPerDay) && apiUsage >= limits.apiCallsPerDay,
      pdfUploads: !isUnlimited(limits.pdfUploadsPerMonth) && pdfUploadsUsage >= limits.pdfUploadsPerMonth,
    };

    const canPerformAction = {
      scanOrder: !isOverLimit.orders,
      addUser: !isOverLimit.users,
      makeApiCall: !isOverLimit.apiCalls,
      uploadPDF: !isOverLimit.pdfUploads,
    };

    return {
      usage,
      limits,
      percentages: {
        orders: calculatePercentage(ordersUsage, limits.ordersPerMonth),
        users: calculatePercentage(userCount || 0, limits.users),
        apiCalls: calculatePercentage(apiUsage, limits.apiCallsPerDay),
        pdfUploads: calculatePercentage(pdfUploadsUsage, limits.pdfUploadsPerMonth),
      },
      isOverLimit,
      canPerformAction,
    };
  } catch (error) {
    console.error('Error getting organization usage:', error);
    return null;
  }
}

export async function incrementUsage(
  orgId: string,
  metricName: 'orders_scanned' | 'items_tracked' | 'api_calls' | 'pdf_uploads',
  incrementBy: number = 1
): Promise<boolean> {
  try {
    const now = new Date();
    let periodStart: Date;
    let periodEnd: Date;

    if (metricName === 'api_calls') {
      periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      periodEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    } else {
      periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
      periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    }

    const { data: existing, error: fetchError } = await supabase
      .from('usage_tracking')
      .select('*')
      .eq('org_id', orgId)
      .eq('metric_name', metricName)
      .eq('period_start', periodStart.toISOString())
      .maybeSingle();

    if (fetchError && fetchError.code !== 'PGRST116') {
      throw fetchError;
    }

    if (existing) {
      const { error: updateError } = await supabase
        .from('usage_tracking')
        .update({
          metric_value: existing.metric_value + incrementBy,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);

      if (updateError) throw updateError;
    } else {
      const { error: insertError } = await supabase
        .from('usage_tracking')
        .insert({
          org_id: orgId,
          metric_name: metricName,
          metric_value: incrementBy,
          period_start: periodStart.toISOString(),
          period_end: periodEnd.toISOString(),
        });

      if (insertError) throw insertError;
    }

    return true;
  } catch (error) {
    console.error('Error incrementing usage:', error);
    return false;
  }
}

export async function checkLimitBeforeAction(
  orgId: string,
  action: 'scanOrder' | 'addUser' | 'makeApiCall' | 'uploadPDF'
): Promise<{ allowed: boolean; reason?: string; upgradeRequired?: boolean }> {
  const usageStatus = await getOrganizationUsage(orgId);

  if (!usageStatus) {
    return { allowed: true };
  }

  const actionMap = {
    scanOrder: 'orders',
    addUser: 'users',
    makeApiCall: 'apiCalls',
    uploadPDF: 'pdfUploads',
  } as const;

  const limitType = actionMap[action];
  const isOverLimit = usageStatus.isOverLimit[limitType];
  const canPerform = usageStatus.canPerformAction[action];

  if (!canPerform) {
    const limitMessages = {
      scanOrder: `Order limit reached (${usageStatus.usage.ordersScanned}/${usageStatus.limits.ordersPerMonth}). Please upgrade your plan.`,
      addUser: `User limit reached (${usageStatus.limits.users} users max). Please upgrade your plan.`,
      makeApiCall: `API call limit reached (${usageStatus.usage.apiCalls}/${usageStatus.limits.apiCallsPerDay} today). Try again tomorrow or upgrade.`,
      uploadPDF: `PDF/CSV upload limit reached (${usageStatus.usage.pdfUploads}/${usageStatus.limits.pdfUploadsPerMonth} this month). Please upgrade your plan.`,
    };

    return {
      allowed: false,
      reason: limitMessages[action],
      upgradeRequired: true,
    };
  }

  return { allowed: true };
}

export function formatUsagePercentage(percentage: number): string {
  return `${Math.round(percentage)}%`;
}

export function getUsageColor(percentage: number): string {
  if (percentage >= 90) return 'red';
  if (percentage >= 75) return 'orange';
  if (percentage >= 50) return 'yellow';
  return 'green';
}

export function isApproachingLimit(percentage: number): boolean {
  return percentage >= 75;
}
