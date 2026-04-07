import { AlertTriangle, TrendingUp, X } from 'lucide-react';
import { useState } from 'react';
import { UsageLimit } from '../hooks/useUsageLimits';

interface UsageLimitWarningProps {
  limit: UsageLimit;
  limitType: 'orders' | 'users' | 'api_calls';
  onUpgrade?: () => void;
  onDismiss?: () => void;
  showDismiss?: boolean;
}

export default function UsageLimitWarning({
  limit,
  limitType,
  onUpgrade,
  onDismiss,
  showDismiss = true,
}: UsageLimitWarningProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || limit.warning_level === 'none' || limit.warning_level === 'ok') {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  const getWarningColor = () => {
    switch (limit.warning_level) {
      case 'exceeded':
        return 'bg-red-50 border-red-200 text-red-900';
      case 'critical':
        return 'bg-orange-50 border-orange-200 text-orange-900';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200 text-yellow-900';
      default:
        return 'bg-blue-50 border-blue-200 text-blue-900';
    }
  };

  const getIconColor = () => {
    switch (limit.warning_level) {
      case 'exceeded':
        return 'text-red-600';
      case 'critical':
        return 'text-orange-600';
      case 'warning':
        return 'text-yellow-600';
      default:
        return 'text-blue-600';
    }
  };

  const getLimitTypeLabel = () => {
    switch (limitType) {
      case 'orders':
        return 'monthly orders';
      case 'users':
        return 'team members';
      case 'api_calls':
        return 'API calls today';
      default:
        return 'usage';
    }
  };

  const getMessage = () => {
    if (limit.warning_level === 'exceeded') {
      return `You've reached your limit of ${limit.limit} ${getLimitTypeLabel()}. Upgrade to continue.`;
    }
    if (limit.warning_level === 'critical') {
      return `You're at ${limit.percentage}% of your ${getLimitTypeLabel()} limit (${limit.current_usage}/${limit.limit}).`;
    }
    return `You've used ${limit.percentage}% of your ${getLimitTypeLabel()} limit (${limit.current_usage}/${limit.limit}).`;
  };

  return (
    <div className={`border rounded-lg p-4 ${getWarningColor()} relative`}>
      {showDismiss && (
        <button
          onClick={handleDismiss}
          className="absolute top-2 right-2 p-1 hover:bg-white/50 rounded transition-colors"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      <div className="flex items-start gap-3 pr-8">
        <AlertTriangle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${getIconColor()}`} />
        <div className="flex-1">
          <p className="font-semibold mb-1">
            {limit.warning_level === 'exceeded' ? 'Limit Reached' : 'Approaching Limit'}
          </p>
          <p className="text-sm mb-3">{getMessage()}</p>

          {/* Progress Bar */}
          <div className="w-full bg-white/50 rounded-full h-2 mb-3">
            <div
              className={`h-2 rounded-full transition-all ${
                limit.warning_level === 'exceeded'
                  ? 'bg-red-600'
                  : limit.warning_level === 'critical'
                  ? 'bg-orange-600'
                  : 'bg-yellow-600'
              }`}
              style={{ width: `${Math.min(limit.percentage, 100)}%` }}
            />
          </div>

          {onUpgrade && (
            <button
              onClick={onUpgrade}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-white transition-colors ${
                limit.warning_level === 'exceeded'
                  ? 'bg-red-600 hover:bg-red-700'
                  : limit.warning_level === 'critical'
                  ? 'bg-orange-600 hover:bg-orange-700'
                  : 'bg-yellow-600 hover:bg-yellow-700'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              Upgrade Plan
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
