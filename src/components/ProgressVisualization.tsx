import { useEffect, useState } from 'react';
import { TrendingUp, Clock, Award, Target } from 'lucide-react';

interface ProgressVisualizationProps {
  current: number;
  total: number;
  label: string;
  showEstimate?: boolean;
  startTime?: Date;
}

export default function ProgressVisualization({
  current,
  total,
  label,
  showEstimate = false,
  startTime
}: ProgressVisualizationProps) {
  const [displayCurrent, setDisplayCurrent] = useState(0);
  const progress = total > 0 ? (current / total) * 100 : 0;

  useEffect(() => {
    const duration = 500;
    const steps = 20;
    const increment = (current - displayCurrent) / steps;
    let step = 0;

    const timer = setInterval(() => {
      step++;
      if (step <= steps) {
        setDisplayCurrent(prev => Math.min(current, prev + increment));
      } else {
        setDisplayCurrent(current);
        clearInterval(timer);
      }
    }, duration / steps);

    return () => clearInterval(timer);
  }, [current]);

  const getEstimatedTime = () => {
    if (!startTime || current === 0) return null;

    const elapsed = Date.now() - startTime.getTime();
    const rate = current / (elapsed / 1000);
    const remaining = total - current;
    const estimatedSeconds = remaining / rate;

    const minutes = Math.floor(estimatedSeconds / 60);
    const seconds = Math.floor(estimatedSeconds % 60);

    return `${minutes}m ${seconds}s`;
  };

  const getProgressColor = () => {
    if (progress >= 100) return 'from-green-500 to-emerald-600';
    if (progress >= 75) return 'from-blue-500 to-cyan-600';
    if (progress >= 50) return 'from-yellow-500 to-orange-600';
    if (progress >= 25) return 'from-orange-500 to-red-600';
    return 'from-red-500 to-pink-600';
  };

  const getMilestoneIcon = () => {
    if (progress >= 100) return Award;
    if (progress >= 50) return Target;
    return TrendingUp;
  };

  const MilestoneIcon = getMilestoneIcon();

  return (
    <div className="bg-white rounded-xl p-6 border-2 border-gray-200 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <MilestoneIcon className="w-6 h-6 text-blue-600" />
          <h3 className="text-lg font-bold text-gray-900">{label}</h3>
        </div>
        <div className="text-3xl font-bold text-gray-900">
          {Math.round(displayCurrent)}/{total}
        </div>
      </div>

      <div className="relative w-32 h-32 mx-auto mb-4">
        <svg className="transform -rotate-90 w-32 h-32">
          <circle
            cx="64"
            cy="64"
            r="56"
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            className="text-gray-200"
          />
          <circle
            cx="64"
            cy="64"
            r="56"
            stroke="url(#gradient)"
            strokeWidth="8"
            fill="transparent"
            strokeDasharray={`${2 * Math.PI * 56}`}
            strokeDashoffset={`${2 * Math.PI * 56 * (1 - progress / 100)}`}
            className="transition-all duration-500 ease-out"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" className="text-blue-500" style={{ stopColor: 'currentColor' }} />
              <stop offset="100%" className="text-blue-600" style={{ stopColor: 'currentColor' }} />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="text-3xl font-bold text-gray-900">{Math.round(progress)}%</div>
          </div>
        </div>
      </div>

      <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
        <div
          className={`h-full bg-gradient-to-r ${getProgressColor()} transition-all duration-500 ease-out relative`}
          style={{ width: `${progress}%` }}
        >
          <div className="absolute inset-0 bg-white opacity-30 animate-pulse" />
        </div>
      </div>

      {showEstimate && startTime && current > 0 && current < total && (
        <div className="mt-4 flex items-center justify-center gap-2 text-gray-700">
          <Clock className="w-4 h-4" />
          <span className="text-sm font-semibold">Est. {getEstimatedTime()} remaining</span>
        </div>
      )}

      {progress >= 100 && (
        <div className="mt-4 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-full font-bold animate-pulse">
            <Award className="w-5 h-5" />
            Complete!
          </div>
        </div>
      )}
    </div>
  );
}
