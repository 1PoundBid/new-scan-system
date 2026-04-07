import { supabase } from '../lib/supabase';

export interface HelpTip {
  id: string;
  tip_code: string;
  page_name: string;
  element_selector: string | null;
  tip_title: string;
  tip_content: string;
  tip_priority: number;
  display_after_seconds: number;
  position: 'top' | 'bottom' | 'left' | 'right' | 'center';
  tip_type: 'info' | 'warning' | 'tutorial' | 'feature';
  is_active: boolean;
}

export interface UserPreferences {
  id: string;
  user_id: string;
  org_id: string | null;
  help_tips_enabled: boolean;
  tutorial_completed: boolean;
  last_help_shown_at: string | null;
  dismissed_tips: string[];
  preferences: Record<string, any>;
}

class HelpTipManager {
  private shownTipsThisSession: Set<string> = new Set();
  private currentUserId: string | null = null;

  async getUserPreferences(userId: string): Promise<UserPreferences | null> {
    const { data, error } = await supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error fetching user preferences:', error);
      return null;
    }

    return data;
  }

  async createUserPreferences(userId: string, orgId: string | null): Promise<UserPreferences | null> {
    const { data, error } = await supabase
      .from('user_preferences')
      .insert({
        user_id: userId,
        org_id: orgId,
        help_tips_enabled: true,
        tutorial_completed: false,
        dismissed_tips: []
      })
      .select()
      .maybeSingle();

    if (error) {
      console.error('Error creating user preferences:', error);
      return null;
    }

    return data;
  }

  async updateUserPreferences(
    userId: string,
    updates: Partial<UserPreferences>
  ): Promise<boolean> {
    const { error } = await supabase
      .from('user_preferences')
      .update(updates)
      .eq('user_id', userId);

    if (error) {
      console.error('Error updating user preferences:', error);
      return false;
    }

    return true;
  }

  async getHelpTipsForPage(pageName: string): Promise<HelpTip[]> {
    const { data, error } = await supabase
      .from('help_tips')
      .select('*')
      .eq('page_name', pageName)
      .eq('is_active', true)
      .order('tip_priority', { ascending: true });

    if (error) {
      console.error('Error fetching help tips:', error);
      return [];
    }

    return data || [];
  }

  async getNextTipToShow(
    pageName: string,
    userId: string,
    dismissedTips: string[]
  ): Promise<HelpTip | null> {
    const tips = await this.getHelpTipsForPage(pageName);

    const availableTips = tips.filter(
      tip =>
        !dismissedTips.includes(tip.tip_code) &&
        !this.shownTipsThisSession.has(tip.tip_code)
    );

    if (availableTips.length === 0) {
      return null;
    }

    return availableTips[0];
  }

  markTipAsShownThisSession(tipCode: string) {
    this.shownTipsThisSession.add(tipCode);
  }

  async dismissTip(userId: string, tipCode: string, forever: boolean = false): Promise<void> {
    if (forever) {
      const prefs = await this.getUserPreferences(userId);
      if (prefs) {
        const updatedDismissedTips = [...prefs.dismissed_tips, tipCode];
        await this.updateUserPreferences(userId, {
          dismissed_tips: updatedDismissedTips,
          last_help_shown_at: new Date().toISOString()
        });
      }
    } else {
      await this.updateUserPreferences(userId, {
        last_help_shown_at: new Date().toISOString()
      });
    }

    this.markTipAsShownThisSession(tipCode);
  }

  async logTipAnalytics(
    userId: string,
    orgId: string | null,
    tipId: string,
    dismissed: boolean,
    dismissedForever: boolean,
    interactionTimeSeconds: number
  ): Promise<void> {
    const { error } = await supabase.from('help_tip_analytics').insert({
      user_id: userId,
      org_id: orgId,
      tip_id: tipId,
      dismissed,
      dismissed_forever: dismissedForever,
      interaction_time_seconds: interactionTimeSeconds
    });

    if (error) {
      console.error('Error logging tip analytics:', error);
    }
  }

  async toggleHelpTips(userId: string, enabled: boolean): Promise<boolean> {
    return await this.updateUserPreferences(userId, {
      help_tips_enabled: enabled
    });
  }

  async resetTutorial(userId: string): Promise<boolean> {
    const success = await this.updateUserPreferences(userId, {
      dismissed_tips: [],
      tutorial_completed: false
    });

    if (success) {
      this.shownTipsThisSession.clear();
    }

    return success;
  }

  clearSessionCache() {
    this.shownTipsThisSession.clear();
  }

  setCurrentUser(userId: string) {
    if (this.currentUserId !== userId) {
      this.currentUserId = userId;
      this.clearSessionCache();
    }
  }

  async isHelpTipsEnabled(userId: string): Promise<boolean> {
    const prefs = await this.getUserPreferences(userId);
    return prefs?.help_tips_enabled ?? true;
  }

  async ensureUserPreferencesExist(userId: string, orgId: string | null): Promise<void> {
    const prefs = await this.getUserPreferences(userId);
    if (!prefs) {
      await this.createUserPreferences(userId, orgId);
    }
  }
}

export const helpTipManager = new HelpTipManager();
