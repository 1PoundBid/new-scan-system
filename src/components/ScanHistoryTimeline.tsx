import { CheckCircle, XCircle, AlertTriangle, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ScanHistoryItem {
  id: string;
  itemNumber: string;
  result: 'success' | 'error' | 'duplicate' | 'wrong_customer';
  timestamp: Date;
  userName?: string;
  trayLocation?: string;
}

interface ScanHistoryTimelineProps {
  items: ScanHistoryItem[];
  maxItems?: number;
}

export default function ScanHistoryTimeline({ items, maxItems = 10 }: ScanHistoryTimelineProps) {
  const [visibleItems, setVisibleItems] = useState<ScanHistoryItem[]>([]);

  useEffect(() => {
    const sortedItems = [...items]
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, maxItems);
    setVisibleItems(sortedItems);
  }, [items, maxItems]);

  const getResultIcon = (result: string) => {
    switch (result) {
      case 'success':
        return CheckCircle;
      case 'duplicate':
        return AlertTriangle;
      case 'error':
      case 'wrong_customer':
        return XCircle;
      default:
        return Clock;
    }
  };

  const getResultStyles = (result: string) => {
    switch (result) {
      case 'success':
        return {
          bg: 'bg-green-500',
          border: 'border-green-400',
          text: 'text-green-300',
          iconBg: 'bg-green-600'
        };
      case 'duplicate':
        return {
          bg: 'bg-yellow-500',
          border: 'border-yellow-400',
          text: 'text-yellow-300',
          iconBg: 'bg-yellow-600'
        };
      case 'error':
      case 'wrong_customer':
        return {
          bg: 'bg-red-500',
          border: 'border-red-400',
          text: 'text-red-300',
          iconBg: 'bg-red-600'
        };
      default:
        return {
          bg: 'bg-blue-500',
          border: 'border-blue-400',
          text: 'text-blue-300',
          iconBg: 'bg-blue-600'
        };
    }
  };

  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return date.toLocaleTimeString();
  };

  if (visibleItems.length === 0) {
    return (
      <div className="bg-white border-2 border-gray-200 rounded-xl p-6">
        <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5 text-blue-600" />
          Scan History
        </h3>
        <div className="text-center py-8 text-gray-600">
          No scans recorded yet
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border-2 border-gray-200 rounded-xl p-6">
      <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
        <Clock className="w-5 h-5 text-blue-600" />
        Scan History
      </h3>

      <div className="relative">
        <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-200" />

        <div className="space-y-4">
          {visibleItems.map((item, index) => {
            const styles = getResultStyles(item.result);
            const Icon = getResultIcon(item.result);

            return (
              <div
                key={item.id}
                className="relative pl-16 animate-slide-in"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className={`absolute left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full ${styles.iconBg} flex items-center justify-center border-2 ${styles.border} z-10`}>
                  <Icon className="w-4 h-4 text-white" />
                </div>

                <div className={`bg-white border-2 border-gray-200 ${styles.border} rounded-lg p-4 hover:scale-105 transition-transform`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-900 font-bold text-lg">{item.itemNumber}</span>
                    <span className="text-xs text-gray-600">{formatTime(item.timestamp)}</span>
                  </div>

                  <div className="flex items-center gap-4 text-sm">
                    <span className={`px-2 py-1 rounded font-semibold ${styles.iconBg} text-white`}>
                      {item.result.toUpperCase().replace('_', ' ')}
                    </span>

                    {item.trayLocation && (
                      <span className="text-gray-600">Tray: {item.trayLocation}</span>
                    )}

                    {item.userName && (
                      <span className="text-gray-600">{item.userName}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        @keyframes slide-in {
          from {
            opacity: 0;
            transform: translateX(-20px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        .animate-slide-in {
          animation: slide-in 0.3s ease-out forwards;
          opacity: 0;
        }
      `}</style>
    </div>
  );
}
