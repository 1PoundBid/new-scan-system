import React, { useEffect, useState } from 'react';
import { Package, Users, TrendingUp, AlertTriangle, ArrowUpRight } from 'lucide-react';
import type { UsageStatus } from '../utils/usageTracking';
import { getOrganizationUsage, formatUsagePercentage, getUsageColor, isApproachingLimit } from '../utils/usageTracking';
import { formatLimitValue } from '../utils/subscriptionHelpers';

interface UsageDashboardProps {
  orgId: string;
  onUpgrade?: () => void;
}

export function UsageDashboard({ orgId, onUpgrade }: UsageDashboardProps) {
  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUsage();
    const interval = setInterval(loadUsage, 30000);
    return () => clearInterval(interval);
  }, [orgId]);

  async function loadUsage() {
    try {
      const data = await getOrganizationUsage(orgId);
      setUsage(data);
    } catch (error) {
      console.error('Error loading usage:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-gray-500">Loading usage data...</div>
      </div>
    );
  }

  if (!usage) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-gray-500">No usage data available</div>
      </div>
    );
  }

  const getProgressBarColor = (percentage: number) => {
    const color = getUsageColor(percentage);
    const colors = {
      green: 'bg-green-500',
      yellow: 'bg-yellow-500',
      orange: 'bg-orange-500',
      red: 'bg-red-500',
    };
    return colors[color as keyof typeof colors] || 'bg-gray-500';
  };

  const metrics = [
    {
      icon: Package,
      label: 'Orders Scanned',
      current: usage.usage.ordersScanned,
      limit: usage.limits.ordersPerMonth,
      percentage: usage.percentages.orders,
      isOverLimit: usage.isOverLimit.orders,
      color: 'blue',
    },
    {
      icon: TrendingUp,
      label: 'Items Tracked',
      current: usage.usage.itemsTracked,
      limit: -1,
      percentage: 0,
      isOverLimit: false,
      color: 'purple',
    },
    {
      icon: Users,
      label: 'Team Members',
      current: 0,
      limit: usage.limits.users,
      percentage: usage.percentages.users,
      isOverLimit: usage.isOverLimit.users,
      color: 'green',
    },
  ];

  const hasAnyWarnings = Object.values(usage.isOverLimit).some(Boolean) ||
    Object.values(usage.percentages).some(p => isApproachingLimit(p));

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-6 gap-4">
          <h2 className="text-2xl font-bold text-gray-900">Usage Overview</h2>
          {hasAnyWarnings && (
            <button
              onClick={onUpgrade}
              className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 flex items-center text-sm"
            >
              Upgrade Plan
              <ArrowUpRight className="w-4 h-4 ml-1" />
            </button>
          )}
        </div>

        {(usage.isOverLimit.orders || usage.isOverLimit.users || usage.isOverLimit.apiCalls) && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6">
            <div className="flex">
              <AlertTriangle className="w-5 h-5 text-red-500 mr-3" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">Limit Reached</h3>
                <p className="text-sm text-red-700">
                  You've reached your plan limits. Upgrade to continue using all features.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-6">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            const limitText = formatLimitValue(metric.limit);
            const approaching = isApproachingLimit(metric.percentage);

            return (
              <div key={metric.label} className="bg-gray-50 rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className={`p-2 rounded-lg bg-${metric.color}-100`}>
                    <Icon className={`w-5 h-5 text-${metric.color}-600`} />
                  </div>
                  {metric.isOverLimit && (
                    <span className="bg-red-100 text-red-800 text-xs font-semibold px-2 py-1 rounded">
                      Limit Reached
                    </span>
                  )}
                  {!metric.isOverLimit && approaching && (
                    <span className="bg-orange-100 text-orange-800 text-xs font-semibold px-2 py-1 rounded">
                      {formatUsagePercentage(metric.percentage)}
                    </span>
                  )}
                </div>

                <div className="mb-2">
                  <div className="text-2xl font-bold text-gray-900 mb-1">
                    {metric.current.toLocaleString()}
                  </div>
                  <div className="text-sm text-gray-600 leading-snug">
                    <div>of {limitText}</div>
                    <div>{metric.label.toLowerCase()}</div>
                  </div>
                </div>

                {metric.limit !== -1 && (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-gray-600 mb-1">
                      <span>Progress</span>
                      <span>{formatUsagePercentage(metric.percentage)}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className={`${getProgressBarColor(metric.percentage)} h-2 rounded-full transition-all`}
                        style={{ width: `${Math.min(100, metric.percentage)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Plan Limits</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <span className="text-gray-700 text-sm">Orders per month</span>
            <span className="font-semibold text-gray-900 ml-4">{formatLimitValue(usage.limits.ordersPerMonth)}</span>
          </div>
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <span className="text-gray-700 text-sm">Team members</span>
            <span className="font-semibold text-gray-900 ml-4">{formatLimitValue(usage.limits.users)}</span>
          </div>
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <span className="text-gray-700 text-sm">API calls per day</span>
            <span className="font-semibold text-gray-900 ml-4">{formatLimitValue(usage.limits.apiCallsPerDay)}</span>
          </div>
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <span className="text-gray-700 text-sm">Data retention</span>
            <span className="font-semibold text-gray-900 ml-4">
              {usage.limits.dataRetentionDays === -1 ? 'Unlimited' : `${usage.limits.dataRetentionDays} days`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
