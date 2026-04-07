import { useState, useEffect } from 'react';
import { X, Lightbulb, AlertTriangle, BookOpen, Sparkles } from 'lucide-react';

interface HelpTipBoxProps {
  tipId: string;
  title: string;
  content: string;
  position?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  tipType?: 'info' | 'warning' | 'tutorial' | 'feature';
  targetElement?: string;
  onDismiss: (tipId: string) => void;
  onDismissForever: (tipId: string) => void;
}

export default function HelpTipBox({
  tipId,
  title,
  content,
  position = 'center',
  tipType = 'info',
  targetElement,
  onDismiss,
  onDismissForever
}: HelpTipBoxProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [dismissForever, setDismissForever] = useState(false);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    setTimeout(() => setIsVisible(true), 100);

    if (targetElement) {
      const element = document.querySelector(targetElement);
      if (element) {
        setTargetRect(element.getBoundingClientRect());
      }
    }
  }, [targetElement]);

  const handleDismiss = () => {
    setIsVisible(false);
    setTimeout(() => {
      if (dismissForever) {
        onDismissForever(tipId);
      } else {
        onDismiss(tipId);
      }
    }, 300);
  };

  const getIcon = () => {
    switch (tipType) {
      case 'warning':
        return <AlertTriangle className="w-6 h-6 flex-shrink-0 animate-pulse" />;
      case 'tutorial':
        return <BookOpen className="w-6 h-6 flex-shrink-0 animate-pulse" />;
      case 'feature':
        return <Sparkles className="w-6 h-6 flex-shrink-0 animate-pulse" />;
      default:
        return <Lightbulb className="w-6 h-6 flex-shrink-0 animate-pulse" />;
    }
  };

  const getColorClasses = () => {
    switch (tipType) {
      case 'warning':
        return {
          bg: 'from-orange-400 to-orange-500',
          border: 'border-orange-500',
          text: 'text-white',
          arrow: 'border-orange-500'
        };
      case 'tutorial':
        return {
          bg: 'from-sky-400 to-sky-500',
          border: 'border-sky-500',
          text: 'text-white',
          arrow: 'border-sky-500'
        };
      case 'feature':
        return {
          bg: 'from-emerald-400 to-emerald-500',
          border: 'border-emerald-500',
          text: 'text-white',
          arrow: 'border-emerald-500'
        };
      default:
        return {
          bg: 'from-blue-300 to-blue-400',
          border: 'border-blue-400',
          text: 'text-gray-900',
          arrow: 'border-blue-400'
        };
    }
  };

  const getPositionClasses = () => {
    if (position === 'center' || !targetRect) {
      return 'fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2';
    }

    const styles: Record<string, string> = {
      top: `fixed`,
      bottom: `fixed`,
      left: `fixed`,
      right: `fixed`
    };

    return styles[position] || '';
  };

  const getPositionStyle = () => {
    if (position === 'center' || !targetRect) {
      return {};
    }

    const offset = 20;
    const width = 320;

    switch (position) {
      case 'top':
        return {
          top: `${targetRect.top - offset}px`,
          left: `${targetRect.left + targetRect.width / 2}px`,
          transform: 'translate(-50%, -100%)'
        };
      case 'bottom':
        return {
          top: `${targetRect.bottom + offset}px`,
          left: `${targetRect.left + targetRect.width / 2}px`,
          transform: 'translateX(-50%)'
        };
      case 'left':
        return {
          top: `${targetRect.top + targetRect.height / 2}px`,
          left: `${targetRect.left - offset}px`,
          transform: 'translate(-100%, -50%)'
        };
      case 'right':
        return {
          top: `${targetRect.top + targetRect.height / 2}px`,
          left: `${targetRect.right + offset}px`,
          transform: 'translateY(-50%)'
        };
      default:
        return {};
    }
  };

  const colors = getColorClasses();

  return (
    <>
      <div
        className={`fixed inset-0 bg-black transition-opacity duration-300 z-[9998] ${
          isVisible ? 'bg-opacity-40' : 'bg-opacity-0 pointer-events-none'
        }`}
        onClick={handleDismiss}
      />

      <div
        className={`${getPositionClasses()} z-[9999] max-w-sm w-full mx-4 transition-all duration-300 ${
          isVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
        style={getPositionStyle()}
      >
        <div
          className={`bg-gradient-to-br ${colors.bg} rounded-xl p-5 shadow-2xl border-4 ${colors.border} relative animate-pulse-glow`}
        >
          {position !== 'center' && targetRect && (
            <div
              className={`absolute w-0 h-0 ${
                position === 'top'
                  ? `bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full border-l-8 border-r-8 border-t-8 border-l-transparent border-r-transparent ${colors.arrow}`
                  : position === 'bottom'
                  ? `top-0 left-1/2 transform -translate-x-1/2 -translate-y-full border-l-8 border-r-8 border-b-8 border-l-transparent border-r-transparent ${colors.arrow}`
                  : position === 'left'
                  ? `right-0 top-1/2 transform translate-x-full -translate-y-1/2 border-t-8 border-b-8 border-l-8 border-t-transparent border-b-transparent ${colors.arrow}`
                  : `left-0 top-1/2 transform -translate-x-full -translate-y-1/2 border-t-8 border-b-8 border-r-8 border-t-transparent border-b-transparent ${colors.arrow}`
              }`}
            />
          )}

          <div className="flex items-start gap-3 mb-3">
            <div className={colors.text}>{getIcon()}</div>
            <div className="flex-1 min-w-0">
              <h3 className={`text-lg font-bold ${colors.text} mb-1`}>{title}</h3>
              <p className={`text-sm ${colors.text} leading-relaxed`}>{content}</p>
            </div>
            <button
              onClick={handleDismiss}
              className={`${colors.text} hover:opacity-80 transition-opacity flex-shrink-0 p-1`}
              aria-label="Close tip"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center justify-between mt-4 pt-3 border-t border-white border-opacity-30">
            <label className="flex items-center gap-2 cursor-pointer group">
              <input
                type="checkbox"
                checked={dismissForever}
                onChange={(e) => setDismissForever(e.target.checked)}
                className="w-4 h-4 rounded border-2 border-white bg-white bg-opacity-20 checked:bg-white checked:border-white cursor-pointer"
              />
              <span className={`text-xs ${colors.text} font-medium group-hover:opacity-80`}>
                Don't show this again
              </span>
            </label>
            <button
              onClick={handleDismiss}
              className={`px-4 py-2 bg-white bg-opacity-90 hover:bg-opacity-100 ${
                tipType === 'info' ? 'text-blue-700' : 'text-gray-900'
              } rounded-lg font-semibold text-sm transition-all shadow-md hover:shadow-lg`}
            >
              Got it!
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse-glow {
          0%, 100% {
            box-shadow: 0 0 20px rgba(96, 165, 250, 0.4), 0 0 40px rgba(96, 165, 250, 0.2);
          }
          50% {
            box-shadow: 0 0 30px rgba(96, 165, 250, 0.6), 0 0 60px rgba(96, 165, 250, 0.3);
          }
        }
        .animate-pulse-glow {
          animation: pulse-glow 3s ease-in-out infinite;
        }
      `}</style>
    </>
  );
}
