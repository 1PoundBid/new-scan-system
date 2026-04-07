import { useEffect } from 'react';
import { useHelpTips } from '../contexts/HelpTipsContext';
import { useInactivityDetector } from './useInactivityDetector';

export function usePageHelpTips(pageName: string, enabled: boolean = true) {
  const { isEnabled: helpTipsEnabled, requestTipForPage, currentTip } = useHelpTips();

  const { secondsRemaining } = useInactivityDetector(
    () => {
      if (helpTipsEnabled && enabled && !currentTip) {
        requestTipForPage(pageName);
      }
    },
    {
      timeoutMs: 60000,
      enabled: helpTipsEnabled && enabled && !currentTip
    }
  );

  useEffect(() => {
    if (helpTipsEnabled && enabled && !currentTip) {
    }
  }, [helpTipsEnabled, enabled, currentTip]);

  return {
    secondsUntilTip: secondsRemaining,
    tipEnabled: helpTipsEnabled && enabled
  };
}
