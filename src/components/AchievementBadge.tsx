import { useEffect, useState } from 'react';
import { Award, Zap, Target, TrendingUp, Star, Crown } from 'lucide-react';

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: 'award' | 'zap' | 'target' | 'trending' | 'star' | 'crown';
  color: string;
  unlocked: boolean;
}

interface AchievementBadgeProps {
  achievement: Achievement;
  onClose: () => void;
}

export default function AchievementBadge({ achievement, onClose }: AchievementBadgeProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setTimeout(() => setIsVisible(true), 100);

    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onClose, 500);
    }, 5000);

    return () => clearTimeout(timer);
  }, [onClose]);

  const getIcon = () => {
    switch (achievement.icon) {
      case 'award':
        return Award;
      case 'zap':
        return Zap;
      case 'target':
        return Target;
      case 'trending':
        return TrendingUp;
      case 'star':
        return Star;
      case 'crown':
        return Crown;
      default:
        return Award;
    }
  };

  const Icon = getIcon();

  return (
    <div
      className={`fixed top-20 right-6 z-[10002] transition-all duration-500 ${
        isVisible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
      }`}
    >
      <div className="bg-gradient-to-br from-yellow-400 via-yellow-500 to-orange-500 rounded-2xl shadow-2xl p-6 border-4 border-yellow-300 max-w-sm animate-bounce-gentle">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0">
            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-lg animate-spin-slow">
              <Icon className={`w-10 h-10 ${achievement.color}`} />
            </div>
          </div>

          <div className="flex-1">
            <div className="text-white font-bold text-xl mb-1 flex items-center gap-2">
              <Star className="w-5 h-5" />
              Achievement Unlocked!
            </div>
            <div className="text-yellow-900 font-bold text-lg mb-1">
              {achievement.title}
            </div>
            <div className="text-yellow-800 text-sm">
              {achievement.description}
            </div>
          </div>

          <button
            onClick={() => {
              setIsVisible(false);
              setTimeout(onClose, 500);
            }}
            className="text-yellow-900 hover:text-yellow-950 transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 h-2 bg-yellow-200 rounded-full overflow-hidden">
          <div className="h-full bg-white animate-progress-fill" />
        </div>
      </div>

      <style>{`
        @keyframes bounce-gentle {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-10px);
          }
        }
        .animate-bounce-gentle {
          animation: bounce-gentle 1s ease-in-out 3;
        }

        @keyframes spin-slow {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        .animate-spin-slow {
          animation: spin-slow 3s linear infinite;
        }

        @keyframes progress-fill {
          from {
            width: 0%;
          }
          to {
            width: 100%;
          }
        }
        .animate-progress-fill {
          animation: progress-fill 5s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
