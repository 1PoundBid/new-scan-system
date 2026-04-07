import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { useOrganization } from './OrganizationContext';
import { helpTipManager, HelpTip, UserPreferences } from '../utils/helpTipManager';

interface HelpTipsContextType {
  isEnabled: boolean;
  currentTip: HelpTip | null;
  userPreferences: UserPreferences | null;
  loading: boolean;
  showTip: (tip: HelpTip) => void;
  dismissTip: (tipId: string, forever?: boolean) => Promise<void>;
  toggleHelpTips: (enabled: boolean) => Promise<void>;
  resetTutorial: () => Promise<void>;
  requestTipForPage: (pageName: string) => Promise<void>;
  clearCurrentTip: () => void;
}

const HelpTipsContext = createContext<HelpTipsContextType | undefined>(undefined);

export function HelpTipsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { organization } = useOrganization();
  const [isEnabled, setIsEnabled] = useState(true);
  const [currentTip, setCurrentTip] = useState<HelpTip | null>(null);
  const [userPreferences, setUserPreferences] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [tipShownAt, setTipShownAt] = useState<Date | null>(null);

  useEffect(() => {
    if (user?.id) {
      loadUserPreferences();
      helpTipManager.setCurrentUser(user.id);
    } else {
      setUserPreferences(null);
      setIsEnabled(false);
      setLoading(false);
      helpTipManager.clearSessionCache();
    }
  }, [user?.id]);

  const loadUserPreferences = async () => {
    if (!user?.id) return;

    setLoading(true);

    await helpTipManager.ensureUserPreferencesExist(user.id, organization?.id || null);

    const prefs = await helpTipManager.getUserPreferences(user.id);

    if (prefs) {
      setUserPreferences(prefs);
      setIsEnabled(prefs.help_tips_enabled);
    }

    setLoading(false);
  };

  const showTip = (tip: HelpTip) => {
    if (!isEnabled) return;
    setCurrentTip(tip);
    setTipShownAt(new Date());
    helpTipManager.markTipAsShownThisSession(tip.tip_code);
  };

  const dismissTip = async (tipId: string, forever: boolean = false) => {
    if (!user?.id || !currentTip) return;

    const interactionTime = tipShownAt
      ? Math.floor((new Date().getTime() - tipShownAt.getTime()) / 1000)
      : 0;

    await helpTipManager.dismissTip(user.id, currentTip.tip_code, forever);

    await helpTipManager.logTipAnalytics(
      user.id,
      organization?.id || null,
      currentTip.id,
      true,
      forever,
      interactionTime
    );

    setCurrentTip(null);
    setTipShownAt(null);

    await loadUserPreferences();
  };

  const toggleHelpTips = async (enabled: boolean) => {
    if (!user?.id) return;

    const success = await helpTipManager.toggleHelpTips(user.id, enabled);

    if (success) {
      setIsEnabled(enabled);
      if (!enabled) {
        setCurrentTip(null);
      }
      await loadUserPreferences();
    }
  };

  const resetTutorial = async () => {
    if (!user?.id) return;

    const success = await helpTipManager.resetTutorial(user.id);

    if (success) {
      await loadUserPreferences();
    }
  };

  const requestTipForPage = async (pageName: string) => {
    if (!user?.id || !isEnabled || currentTip) return;

    const dismissedTips = userPreferences?.dismissed_tips || [];

    const tip = await helpTipManager.getNextTipToShow(pageName, user.id, dismissedTips);

    if (tip) {
      showTip(tip);
    }
  };

  const clearCurrentTip = () => {
    setCurrentTip(null);
    setTipShownAt(null);
  };

  return (
    <HelpTipsContext.Provider
      value={{
        isEnabled,
        currentTip,
        userPreferences,
        loading,
        showTip,
        dismissTip,
        toggleHelpTips,
        resetTutorial,
        requestTipForPage,
        clearCurrentTip
      }}
    >
      {children}
    </HelpTipsContext.Provider>
  );
}

export function useHelpTips() {
  const context = useContext(HelpTipsContext);
  if (context === undefined) {
    throw new Error('useHelpTips must be used within a HelpTipsProvider');
  }
  return context;
}
