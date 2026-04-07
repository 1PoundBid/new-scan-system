import { TrendingUp, X, Zap, Check } from 'lucide-react';
import { UsageLimit } from '../hooks/useUsageLimits';

interface UpgradePromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  limit: UsageLimit;
  limitType: 'orders' | 'users' | 'api_calls';
  onUpgrade: () => void;
}

export default function UpgradePromptModal({
  isOpen,
  onClose,
  limit,
  limitType,
  onUpgrade,
}: UpgradePromptModalProps) {
  if (!isOpen) return null;

  const getLimitTypeLabel = () => {
    switch (limitType) {
      case 'orders':
        return 'orders per month';
      case 'users':
        return 'team members';
      case 'api_calls':
        return 'API calls per day';
      default:
        return 'usage';
    }
  };

  const getFeatureName = () => {
    switch (limitType) {
      case 'orders':
        return 'order processing';
      case 'users':
        return 'team collaboration';
      case 'api_calls':
        return 'API access';
      default:
        return 'this feature';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-blue-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Upgrade Your Plan</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <div className="p-6">
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-900 font-semibold mb-2">Limit Reached</p>
            <p className="text-red-800 text-sm">
              You've reached your limit of <span className="font-semibold">{limit.limit}</span>{' '}
              {getLimitTypeLabel()}. Upgrade to continue using {getFeatureName()}.
            </p>
          </div>

          <div className="mb-6">
            <h3 className="font-semibold text-gray-900 mb-4">Unlock More with an Upgrade:</h3>
            <div className="space-y-3">
              {limitType === 'orders' && (
                <>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-gray-900">Process More Orders</p>
                      <p className="text-sm text-gray-600">
                        Starter: 500/month • Professional: 5,000/month • Enterprise: Unlimited
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-gray-900">Add Team Members</p>
                      <p className="text-sm text-gray-600">
                        Collaborate with your team for faster processing
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-gray-900">Extended Data Retention</p>
                      <p className="text-sm text-gray-600">
                        Keep your data longer for better analytics
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-gray-900">Priority Support</p>
                      <p className="text-sm text-gray-600">
                        Get faster response times and dedicated assistance
                      </p>
                    </div>
                  </div>
                </>
              )}

              {limitType === 'users' && (
                <>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-gray-900">Add More Team Members</p>
                      <p className="text-sm text-gray-600">
                        Starter: 3 users • Professional: 10 users • Enterprise: Unlimited
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-gray-900">Advanced Permissions</p>
                      <p className="text-sm text-gray-600">
                        Control access with role-based permissions
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-gray-900">Team Analytics</p>
                      <p className="text-sm text-gray-600">
                        Track performance and productivity metrics
                      </p>
                    </div>
                  </div>
                </>
              )}

              {limitType === 'api_calls' && (
                <>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-gray-900">Higher API Limits</p>
                      <p className="text-sm text-gray-600">
                        Starter: 1,000/day • Professional: 10,000/day • Enterprise: Unlimited
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-gray-900">Advanced Features</p>
                      <p className="text-sm text-gray-600">
                        Access premium features and integrations
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-6 mb-6">
            <div className="flex items-start gap-3 mb-4">
              <Zap className="w-6 h-6 text-blue-600 flex-shrink-0" />
              <div>
                <h3 className="font-bold text-gray-900 mb-1">14-Day Free Trial</h3>
                <p className="text-sm text-gray-700">
                  Try any plan free for 14 days. No credit card required. Cancel anytime.
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-6 py-3 bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 transition-colors font-semibold"
            >
              Maybe Later
            </button>
            <button
              onClick={onUpgrade}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-colors font-semibold flex items-center justify-center gap-2"
            >
              <TrendingUp className="w-5 h-5" />
              View Plans
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
