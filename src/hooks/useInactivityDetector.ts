import { useEffect, useRef, useState, useCallback } from 'react';

interface UseInactivityDetectorOptions {
  timeoutMs?: number;
  events?: string[];
  enabled?: boolean;
}

export function useInactivityDetector(
  onInactive: () => void,
  options: UseInactivityDetectorOptions = {}
) {
  const {
    timeoutMs = 60000,
    events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'],
    enabled = true
  } = options;

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isInactive, setIsInactive] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
  const countdownRef = useRef<NodeJS.Timeout | null>(null);
  const lastActivityRef = useRef<Date>(new Date());

  const clearTimers = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    setSecondsRemaining(null);
  }, []);

  const resetTimer = useCallback(() => {
    if (!enabled) return;

    clearTimers();
    setIsInactive(false);
    lastActivityRef.current = new Date();

    let remainingSeconds = Math.floor(timeoutMs / 1000);
    setSecondsRemaining(remainingSeconds);

    countdownRef.current = setInterval(() => {
      remainingSeconds -= 1;
      setSecondsRemaining(remainingSeconds);

      if (remainingSeconds <= 0) {
        if (countdownRef.current) {
          clearInterval(countdownRef.current);
          countdownRef.current = null;
        }
      }
    }, 1000);

    timeoutRef.current = setTimeout(() => {
      setIsInactive(true);
      setSecondsRemaining(null);
      onInactive();

      if (countdownRef.current) {
        clearInterval(countdownRef.current);
        countdownRef.current = null;
      }
    }, timeoutMs);
  }, [enabled, timeoutMs, onInactive, clearTimers]);

  const handleActivity = useCallback(() => {
    if (!enabled) return;
    resetTimer();
  }, [enabled, resetTimer]);

  useEffect(() => {
    if (!enabled) {
      clearTimers();
      return;
    }

    resetTimer();

    events.forEach(event => {
      window.addEventListener(event, handleActivity);
    });

    return () => {
      events.forEach(event => {
        window.removeEventListener(event, handleActivity);
      });
      clearTimers();
    };
  }, [enabled, events, handleActivity, resetTimer, clearTimers]);

  const manualReset = useCallback(() => {
    resetTimer();
  }, [resetTimer]);

  const getTimeSinceLastActivity = useCallback(() => {
    return Math.floor((new Date().getTime() - lastActivityRef.current.getTime()) / 1000);
  }, []);

  return {
    isInactive,
    secondsRemaining,
    resetTimer: manualReset,
    timeSinceLastActivity: getTimeSinceLastActivity
  };
}
