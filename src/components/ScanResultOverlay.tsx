import { useEffect, useState } from 'react';
import { CheckCircle, XCircle, AlertTriangle, Package } from 'lucide-react';

interface ScanResultOverlayProps {
  result: 'success' | 'error' | 'duplicate' | 'wrong_customer' | null;
  message: string;
  itemNumber?: string;
  onComplete?: () => void;
}

export default function ScanResultOverlay({ result, message, itemNumber, onComplete }: ScanResultOverlayProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (result) {
      setIsVisible(true);
      const timer = setTimeout(() => {
        setIsVisible(false);
        if (onComplete) {
          setTimeout(onComplete, 300);
        }
      }, 2000);

      return () => clearTimeout(timer);
    }
  }, [result, onComplete]);

  if (!result) return null;

  const getResultStyles = () => {
    switch (result) {
      case 'success':
        return {
          bg: 'from-green-600 to-green-700',
          icon: CheckCircle,
          border: 'border-green-400'
        };
      case 'duplicate':
        return {
          bg: 'from-yellow-600 to-yellow-700',
          icon: AlertTriangle,
          border: 'border-yellow-400'
        };
      case 'wrong_customer':
      case 'error':
        return {
          bg: 'from-red-600 to-red-700',
          icon: XCircle,
          border: 'border-red-400'
        };
      default:
        return {
          bg: 'from-blue-600 to-blue-700',
          icon: Package,
          border: 'border-blue-400'
        };
    }
  };

  const styles = getResultStyles();
  const Icon = styles.icon;

  return (
    <div
      className={`fixed inset-0 z-[10001] flex items-center justify-center pointer-events-none transition-all duration-300 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        className={`bg-gradient-to-br ${styles.bg} border-4 ${styles.border} rounded-3xl p-8 shadow-2xl transform transition-all duration-300 ${
          isVisible ? 'scale-100' : 'scale-75'
        }`}
        style={{ maxWidth: '90%', minWidth: '300px' }}
      >
        <div className="flex flex-col items-center text-white">
          <div className="mb-4 animate-bounce">
            <Icon className="w-24 h-24" strokeWidth={2.5} />
          </div>

          {itemNumber && (
            <div className="text-3xl font-bold mb-2 tracking-wide">
              {itemNumber}
            </div>
          )}

          <div className="text-2xl font-semibold text-center leading-relaxed">
            {message}
          </div>
        </div>
      </div>
    </div>
  );
}
