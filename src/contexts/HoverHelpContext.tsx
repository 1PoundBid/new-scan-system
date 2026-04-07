import { createContext, useContext, useState, useCallback, useRef, ReactNode, useEffect } from 'react';
import { useHelpTips } from './HelpTipsContext';
import { voiceService } from '../utils/voiceService';
import { dashboardHelpConfig, scanToTrayHelpConfig, scanToBoxHelpConfig, HoverHelpExplanation } from '../config/hoverHelpConfig';

interface HoverHelpContextType {
  isHoverHelpActive: boolean;
  currentHoveredElement: string | null;
  hoverProgress: number;
  registerHover: (elementId: string, element: HTMLElement) => void;
  unregisterHover: () => void;
}

const HoverHelpContext = createContext<HoverHelpContextType | undefined>(undefined);

const HOVER_DELAY_MS = 5000;

const allHelpConfigs = {
  ...dashboardHelpConfig,
  ...scanToTrayHelpConfig,
  ...scanToBoxHelpConfig
};

export function HoverHelpProvider({ children }: { children: ReactNode }) {
  const helpTipsContext = useHelpTips();
  const isEnabled = helpTipsContext?.isEnabled ?? false;
  const [currentHoveredElement, setCurrentHoveredElement] = useState<string | null>(null);
  const [hoverProgress, setHoverProgress] = useState(0);

  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hoverIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const hoverStartTimeRef = useRef<number | null>(null);
  const lastSpokenElementRef = useRef<string | null>(null);

  const clearHoverTimers = useCallback(() => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    if (hoverIntervalRef.current) {
      clearInterval(hoverIntervalRef.current);
      hoverIntervalRef.current = null;
    }
    setHoverProgress(0);
    hoverStartTimeRef.current = null;
  }, []);

  const speakExplanation = useCallback((elementId: string) => {
    const config = allHelpConfigs[elementId];
    if (config && isEnabled) {
      voiceService.speak(config.voiceText, true);
      lastSpokenElementRef.current = elementId;
    }
  }, [isEnabled]);

  const registerHover = useCallback((elementId: string, element: HTMLElement) => {
    if (!isEnabled) return;

    clearHoverTimers();
    setCurrentHoveredElement(elementId);
    hoverStartTimeRef.current = Date.now();

    hoverIntervalRef.current = setInterval(() => {
      if (hoverStartTimeRef.current) {
        const elapsed = Date.now() - hoverStartTimeRef.current;
        const progress = Math.min((elapsed / HOVER_DELAY_MS) * 100, 100);
        setHoverProgress(progress);
      }
    }, 50);

    hoverTimeoutRef.current = setTimeout(() => {
      speakExplanation(elementId);
      clearHoverTimers();
      setHoverProgress(100);
    }, HOVER_DELAY_MS);
  }, [isEnabled, clearHoverTimers, speakExplanation]);

  const unregisterHover = useCallback(() => {
    clearHoverTimers();
    setCurrentHoveredElement(null);
  }, [clearHoverTimers]);

  useEffect(() => {
    if (!isEnabled) {
      clearHoverTimers();
      setCurrentHoveredElement(null);
      voiceService.cancel();
    }
  }, [isEnabled, clearHoverTimers]);

  useEffect(() => {
    return () => {
      clearHoverTimers();
    };
  }, [clearHoverTimers]);

  return (
    <HoverHelpContext.Provider
      value={{
        isHoverHelpActive: isEnabled,
        currentHoveredElement,
        hoverProgress,
        registerHover,
        unregisterHover
      }}
    >
      {children}
    </HoverHelpContext.Provider>
  );
}

export function useHoverHelp() {
  const context = useContext(HoverHelpContext);
  if (context === undefined) {
    return {
      isHoverHelpActive: false,
      currentHoveredElement: null,
      hoverProgress: 0,
      registerHover: () => {},
      unregisterHover: () => {}
    };
  }
  return context;
}
