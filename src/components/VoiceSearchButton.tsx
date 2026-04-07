import { useState, useEffect } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { voiceSearchService } from '../utils/voiceSearchService';

interface VoiceSearchButtonProps {
  onResult: (text: string) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function VoiceSearchButton({ onResult, className = '', size = 'md' }: VoiceSearchButtonProps) {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(true);

  useEffect(() => {
    setIsSupported(voiceSearchService.isSupported());
  }, []);

  const handleToggleListening = () => {
    if (isListening) {
      voiceSearchService.stop();
      setIsListening(false);
    } else {
      setError(null);
      const started = voiceSearchService.start(
        (text) => {
          setIsListening(false);
          onResult(text);
        },
        (errorMessage) => {
          setError(errorMessage);
          setIsListening(false);
          setTimeout(() => setError(null), 3000);
        }
      );
      setIsListening(started);
    }
  };

  if (!isSupported) {
    return null;
  }

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12'
  };

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6'
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleToggleListening}
        className={`${sizeClasses[size]} flex items-center justify-center rounded-lg transition-all ${
          isListening
            ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
            : 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white'
        } ${className}`}
        title={isListening ? 'Stop listening' : 'Voice search'}
      >
        {isListening ? (
          <MicOff className={iconSizes[size]} />
        ) : (
          <Mic className={iconSizes[size]} />
        )}
      </button>

      {error && (
        <div className="absolute top-full mt-2 right-0 bg-red-100 border-2 border-red-300 text-red-700 px-3 py-2 rounded-lg text-xs whitespace-nowrap shadow-lg z-10">
          {error}
        </div>
      )}

      {isListening && (
        <div className="absolute top-full mt-2 right-0 bg-blue-100 border-2 border-blue-300 text-blue-700 px-3 py-2 rounded-lg text-xs whitespace-nowrap shadow-lg z-10 animate-pulse">
          Listening...
        </div>
      )}
    </div>
  );
}
