import { useState } from 'react';
import { AlertTriangle, X, Loader } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useOrganization } from '../contexts/OrganizationContext';
import { useAuth } from '../contexts/AuthContext';

interface SubscriptionCancellationProps {
  subscriptionId: string;
  currentPeriodEnd: string;
  onClose: () => void;
  onSuccess: () => void;
}

const CANCELLATION_REASONS = [
  { value: 'too_expensive', label: 'Too expensive' },
  { value: 'missing_features', label: 'Missing features I need' },
  { value: 'found_alternative', label: 'Found a better alternative' },
  { value: 'not_using', label: 'Not using it enough' },
  { value: 'technical_issues', label: 'Experiencing technical issues' },
  { value: 'customer_service', label: 'Unhappy with customer service' },
  { value: 'business_closing', label: 'Business closing or pivoting' },
  { value: 'temporary', label: 'Just need a temporary break' },
  { value: 'other', label: 'Other reason' },
];

export default function SubscriptionCancellation({
  subscriptionId,
  currentPeriodEnd,
  onClose,
  onSuccess,
}: SubscriptionCancellationProps) {
  const { organization } = useOrganization();
  const { session } = useAuth();
  const [step, setStep] = useState<'confirm' | 'feedback' | 'processing'>('confirm');
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = () => {
    setStep('feedback');
  };

  const handleSubmit = async () => {
    if (!selectedReason) {
      setError('Please select a reason for cancellation');
      return;
    }

    if (!organization || !session) return;

    try {
      setStep('processing');
      setError(null);

      // Save cancellation feedback
      const { error: feedbackError } = await supabase
        .from('subscription_cancellation_feedback')
        .insert({
          org_id: organization.id,
          subscription_id: subscriptionId,
          reason: selectedReason,
          feedback: feedback || null,
        });

      if (feedbackError) {
        console.error('Error saving feedback:', feedbackError);
      }

      // Cancel subscription via Stripe
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stripe-update-subscription`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            orgId: organization.id,
            newPlanSlug: 'free',
          }),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to cancel subscription');
      }

      onSuccess();
    } catch (err: any) {
      console.error('Error cancelling subscription:', err);
      setError(err.message || 'Failed to cancel subscription');
      setStep('feedback');
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">
            {step === 'confirm' && 'Cancel Subscription'}
            {step === 'feedback' && 'Help Us Improve'}
            {step === 'processing' && 'Processing...'}
          </h2>
          <button
            onClick={onClose}
            disabled={step === 'processing'}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-900">Error</p>
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          )}

          {step === 'confirm' && (
            <div>
              <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-yellow-900 mb-1">
                    Are you sure you want to cancel?
                  </p>
                  <p className="text-sm text-yellow-800">
                    Your subscription will remain active until{' '}
                    <span className="font-semibold">{formatDate(currentPeriodEnd)}</span>.
                    After that, you'll be downgraded to the Free plan.
                  </p>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-6 mb-6">
                <h3 className="font-semibold text-gray-900 mb-4">
                  What you'll lose with the Free plan:
                </h3>
                <ul className="space-y-2 text-sm text-gray-700">
                  <li className="flex items-start gap-2">
                    <span className="text-red-500 mt-1">✕</span>
                    <span>Unlimited orders - limited to 50 orders per month</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-red-500 mt-1">✕</span>
                    <span>Multiple team members - limited to single user</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-red-500 mt-1">✕</span>
                    <span>Priority support - email support only</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-red-500 mt-1">✕</span>
                    <span>Advanced analytics and reports</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-red-500 mt-1">✕</span>
                    <span>Extended data retention - limited to 7 days</span>
                  </li>
                </ul>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 px-4 py-3 bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 transition-colors font-semibold"
                >
                  Keep My Subscription
                </button>
                <button
                  onClick={handleConfirm}
                  className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-semibold"
                >
                  Continue to Cancel
                </button>
              </div>
            </div>
          )}

          {step === 'feedback' && (
            <div>
              <p className="text-gray-600 mb-6">
                We're sorry to see you go. Your feedback helps us improve our service for
                everyone. Please let us know why you're cancelling.
              </p>

              <div className="mb-6">
                <label className="block text-sm font-semibold text-gray-900 mb-3">
                  Reason for cancellation *
                </label>
                <div className="space-y-2">
                  {CANCELLATION_REASONS.map((reason) => (
                    <label
                      key={reason.value}
                      className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                    >
                      <input
                        type="radio"
                        name="reason"
                        value={reason.value}
                        checked={selectedReason === reason.value}
                        onChange={(e) => setSelectedReason(e.target.value)}
                        className="w-4 h-4 text-blue-600"
                      />
                      <span className="text-sm text-gray-900">{reason.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-sm font-semibold text-gray-900 mb-2">
                  Additional feedback (optional)
                </label>
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  rows={4}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  placeholder="Tell us more about your experience..."
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep('confirm')}
                  className="flex-1 px-4 py-3 bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 transition-colors font-semibold"
                >
                  Back
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={!selectedReason}
                  className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel Subscription
                </button>
              </div>
            </div>
          )}

          {step === 'processing' && (
            <div className="text-center py-12">
              <Loader className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
              <p className="text-lg font-semibold text-gray-900 mb-2">
                Processing cancellation...
              </p>
              <p className="text-sm text-gray-600">
                Please wait while we process your request
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
