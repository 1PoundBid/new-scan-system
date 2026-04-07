import { useState, useRef, useEffect } from 'react';
import { Package, CheckCircle, XCircle, Scan } from 'lucide-react';
import { Order, Item } from '../lib/supabase';
import { validateTrackingNumber } from '../utils/trackingValidator';
import { audioFeedbackService } from '../utils/audioFeedbackService';
import { voiceService } from '../utils/voiceService';

interface TrackingVerificationModalProps {
  order: Order;
  items: Item[];
  onVerified: () => void;
  onCancel: () => void;
}

export default function TrackingVerificationModal({
  order,
  items,
  onVerified,
  onCancel
}: TrackingVerificationModalProps) {
  const [trackingInput, setTrackingInput] = useState('');
  const [validationResult, setValidationResult] = useState<{
    isValid: boolean;
    error?: string;
  } | null>(null);
  const [showError, setShowError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    console.log('TrackingVerificationModal mounted', {
      customer: order.user_id,
      tracking: order.tracking_number,
      itemCount: items.length
    });
    inputRef.current?.focus();
  }, []);

  const handleTrackingSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!trackingInput.trim()) {
      return;
    }

    // Log the raw scanned input for debugging
    console.log('[TrackingVerificationModal] Raw scanned input:', trackingInput);

    // If no tracking number is set in the order, skip validation and just confirm
    if (!order.tracking_number) {
      setValidationResult({ isValid: true });
      audioFeedbackService.playCelebrationSound();
      voiceService.speak('Tracking number recorded. Please apply postage label to package', true);
      setTimeout(() => {
        onVerified();
      }, 1500);
      return;
    }

    console.log('[TrackingVerificationModal] Validating against stored tracking:', order.tracking_number);

    const result = validateTrackingNumber(trackingInput, order.tracking_number);
    setValidationResult(result);

    if (result.isValid) {
      setShowError(false);
      audioFeedbackService.playCelebrationSound();
      voiceService.speak('Correct tracking number! Please apply postage label to package', true);
      setTimeout(() => {
        onVerified();
      }, 1500);
    } else {
      setShowError(true);
      audioFeedbackService.playWarningAlarm();
      voiceService.speak('Wrong tracking number! This label does not belong to this customer. Please scan the correct tracking number', true);
      setTrackingInput('');
      inputRef.current?.focus();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTrackingInput(e.target.value);
    setShowError(false);
    setValidationResult(null);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center p-4" style={{ zIndex: 9999 }}>
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
            <Package className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900">Box Complete!</h2>
            <p className="text-sm text-gray-600">Verify tracking number</p>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
          <div className="flex items-start gap-2">
            <Scan className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-blue-900 mb-1">
                Customer: <span className="font-bold">{order.user_id}</span>
              </p>
              <p className="text-sm text-blue-800">
                Items packed: <span className="font-semibold">{items.length}</span>
              </p>
              {order.tray_location && (
                <p className="text-sm text-blue-800 mt-1">
                  Tray: <span className="font-semibold">{order.tray_location}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleTrackingSubmit} className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Scan Tracking Number on Label
          </label>
          <input
            ref={inputRef}
            type="text"
            value={trackingInput}
            onChange={handleInputChange}
            className={`w-full px-4 py-3 border-2 rounded-lg text-lg font-mono focus:outline-none transition-colors ${
              showError
                ? 'border-red-500 bg-red-50 focus:border-red-600'
                : validationResult?.isValid
                ? 'border-green-500 bg-green-50'
                : 'border-gray-300 focus:border-blue-500'
            }`}
            placeholder="Scan tracking number..."
            autoComplete="off"
          />
          <p className="text-xs text-gray-500 mt-1">
            Scan the barcode on the postage label (minimum 5 characters)
          </p>
          <p className="text-xs text-blue-600 mt-1 font-medium">
            Tip: Partial tracking numbers are accepted if they match
          </p>
        </form>

        {validationResult?.isValid && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4 flex items-start gap-3 animate-pulse">
            <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-green-900 text-lg">Correct Tracking Number!</p>
              <p className="text-sm text-green-800 mt-1">
                Please apply the postage label to the package
              </p>
            </div>
          </div>
        )}

        {showError && validationResult?.error && (
          <div className="bg-red-50 border-2 border-red-500 rounded-lg p-4 mb-4 flex items-start gap-3 animate-shake">
            <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-900 text-lg">Wrong Tracking Number!</p>
              <p className="text-sm text-red-800 mt-1">
                This label does not belong to this customer.
              </p>
              <p className="text-sm text-red-700 mt-2 font-medium">
                Please scan the correct tracking number
              </p>
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-gray-200">
          {order.tracking_number ? (
            <p className="text-xs text-gray-500 text-center">
              Expected tracking: <span className="font-mono font-medium text-gray-700">{order.tracking_number}</span>
            </p>
          ) : (
            <p className="text-xs text-yellow-600 text-center font-medium">
              ⚠️ No tracking number set for this order - any scan will be accepted
            </p>
          )}
        </div>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-10px); }
          75% { transform: translateX(10px); }
        }
        .animate-shake {
          animation: shake 0.4s ease-in-out;
        }
      `}</style>
    </div>
  );
}
