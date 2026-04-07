import { useEffect, useState } from 'react';
import { Package, CheckCircle } from 'lucide-react';

interface TrayData {
  trayNumber: number;
  totalItems: number;
  scannedItems: number;
  status: 'pending' | 'in_progress' | 'complete';
}

interface TrayHeatMapProps {
  trays: TrayData[];
  onTrayClick?: (trayNumber: number) => void;
}

export default function TrayHeatMap({ trays, onTrayClick }: TrayHeatMapProps) {
  const [animatedTrays, setAnimatedTrays] = useState<Set<number>>(new Set());

  useEffect(() => {
    trays.forEach((tray, index) => {
      setTimeout(() => {
        setAnimatedTrays(prev => new Set(prev).add(tray.trayNumber));
      }, index * 50);
    });
  }, [trays]);

  const getHeatColor = (scanned: number, total: number) => {
    if (total === 0) return 'bg-gray-200';
    const progress = scanned / total;

    if (progress === 0) return 'bg-gray-200';
    if (progress < 0.25) return 'bg-red-700';
    if (progress < 0.5) return 'bg-orange-600';
    if (progress < 0.75) return 'bg-yellow-600';
    if (progress < 1) return 'bg-blue-600';
    return 'bg-green-600';
  };

  const getGlowColor = (scanned: number, total: number) => {
    if (total === 0) return '';
    const progress = scanned / total;

    if (progress === 0) return '';
    if (progress < 0.25) return 'shadow-red-500/50';
    if (progress < 0.5) return 'shadow-orange-500/50';
    if (progress < 0.75) return 'shadow-yellow-500/50';
    if (progress < 1) return 'shadow-blue-500/50';
    return 'shadow-green-500/50';
  };

  if (trays.length === 0) {
    return (
      <div className="bg-white border-2 border-gray-200 rounded-xl p-6 text-center text-gray-500">
        No tray data available
      </div>
    );
  }

  return (
    <div className="bg-white border-2 border-gray-200 rounded-xl p-6">
      <div className="flex items-center gap-2 mb-4">
        <Package className="w-5 h-5 text-blue-600" />
        <h3 className="text-xl font-bold text-gray-900">Tray Heat Map</h3>
      </div>

      <div className="mb-4 grid grid-cols-2 sm:grid-cols-3 lg:flex lg:items-center gap-3 lg:gap-4 text-xs sm:text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-gray-200 rounded border border-gray-300 flex-shrink-0" />
          <span className="text-gray-700 font-medium whitespace-nowrap">Not Started</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-red-700 rounded flex-shrink-0" />
          <span className="text-gray-700 font-medium whitespace-nowrap">0-25%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-orange-600 rounded flex-shrink-0" />
          <span className="text-gray-700 font-medium whitespace-nowrap">25-50%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-yellow-600 rounded flex-shrink-0" />
          <span className="text-gray-700 font-medium whitespace-nowrap">50-75%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-blue-600 rounded flex-shrink-0" />
          <span className="text-gray-700 font-medium whitespace-nowrap">75-99%</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-green-600 rounded flex-shrink-0" />
          <span className="text-gray-700 font-medium whitespace-nowrap">Complete</span>
        </div>
      </div>

      <div className="grid grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-3">
        {trays.map((tray) => {
          const progress = tray.totalItems > 0 ? (tray.scannedItems / tray.totalItems) * 100 : 0;
          const heatColor = getHeatColor(tray.scannedItems, tray.totalItems);
          const glowColor = getGlowColor(tray.scannedItems, tray.totalItems);
          const isAnimated = animatedTrays.has(tray.trayNumber);
          const isComplete = progress === 100;

          return (
            <div
              key={tray.trayNumber}
              onClick={() => onTrayClick?.(tray.trayNumber)}
              className={`relative aspect-square ${heatColor} rounded-lg cursor-pointer transition-all duration-300 flex flex-col items-center justify-center border-2 border-gray-300 hover:border-blue-500 hover:scale-110 ${
                isAnimated ? 'animate-pop-in' : 'opacity-0'
              } ${glowColor ? `shadow-lg ${glowColor}` : ''} ${
                isComplete ? 'animate-pulse-slow' : ''
              }`}
            >
              <div className="text-white font-bold text-sm mb-1">
                {tray.trayNumber}
              </div>
              <div className="text-xs text-white/80">
                {tray.scannedItems}/{tray.totalItems}
              </div>

              {isComplete && (
                <div className="absolute -top-1 -right-1">
                  <CheckCircle className="w-5 h-5 text-green-300 bg-white rounded-full" />
                </div>
              )}

              <div className="absolute inset-0 rounded-lg overflow-hidden">
                <div
                  className="absolute bottom-0 left-0 right-0 bg-white/20 transition-all duration-500"
                  style={{ height: `${progress}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes pop-in {
          0% {
            transform: scale(0);
            opacity: 0;
          }
          50% {
            transform: scale(1.1);
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }
        .animate-pop-in {
          animation: pop-in 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
        @keyframes pulse-slow {
          0%, 100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.05);
          }
        }
        .animate-pulse-slow {
          animation: pulse-slow 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
