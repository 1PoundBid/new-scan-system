import { supabase } from '../lib/supabase';
import type { Session } from '@supabase/supabase-js';

export interface SessionValidationResult {
  valid: boolean;
  session: Session | null;
  error: Error | null;
  needsRefresh: boolean;
}

export async function validateAndRefreshSession(): Promise<SessionValidationResult> {
  try {
    console.log('[SessionValidation] Starting session validation...');

    const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();

    if (sessionError) {
      console.error('[SessionValidation] Error getting session:', sessionError);
      return {
        valid: false,
        session: null,
        error: sessionError,
        needsRefresh: false,
      };
    }

    if (!currentSession) {
      console.warn('[SessionValidation] No active session found');
      return {
        valid: false,
        session: null,
        error: new Error('No active session'),
        needsRefresh: false,
      };
    }

    const expiresAt = currentSession.expires_at;
    const now = Math.floor(Date.now() / 1000);
    const timeUntilExpiry = expiresAt ? expiresAt - now : 0;

    console.log('[SessionValidation] Session expires in:', timeUntilExpiry, 'seconds');
    console.log('[SessionValidation] Expiry timestamp:', new Date((expiresAt || 0) * 1000).toISOString());

    // If token expires in less than 5 minutes, refresh it
    if (timeUntilExpiry < 300) {
      console.log('[SessionValidation] Session expiring soon, refreshing...');

      const { data: { session: refreshedSession }, error: refreshError } = await supabase.auth.refreshSession();

      if (refreshError) {
        console.error('[SessionValidation] Session refresh failed:', refreshError);
        return {
          valid: false,
          session: currentSession,
          error: refreshError,
          needsRefresh: true,
        };
      }

      if (!refreshedSession) {
        console.error('[SessionValidation] No session returned after refresh');
        return {
          valid: false,
          session: null,
          error: new Error('No session returned after refresh'),
          needsRefresh: true,
        };
      }

      console.log('[SessionValidation] Session refreshed successfully');
      console.log('[SessionValidation] New expiry:', new Date(refreshedSession.expires_at! * 1000).toISOString());

      return {
        valid: true,
        session: refreshedSession,
        error: null,
        needsRefresh: false,
      };
    }

    console.log('[SessionValidation] Session is valid');
    return {
      valid: true,
      session: currentSession,
      error: null,
      needsRefresh: false,
    };
  } catch (error) {
    console.error('[SessionValidation] Exception during validation:', error);
    return {
      valid: false,
      session: null,
      error: error as Error,
      needsRefresh: false,
    };
  }
}

export async function ensureValidSession(): Promise<Session> {
  const result = await validateAndRefreshSession();

  if (!result.valid || !result.session) {
    const errorMessage = result.needsRefresh
      ? 'Your session has expired and could not be refreshed. Please log out and log back in.'
      : result.error?.message || 'Unable to validate your session. Please log out and log back in.';

    throw new Error(errorMessage);
  }

  return result.session;
}

export function getSessionExpiryInfo(session: Session | null): {
  expiresAt: Date | null;
  timeUntilExpiry: number;
  isExpiringSoon: boolean;
  isExpired: boolean;
} {
  if (!session || !session.expires_at) {
    return {
      expiresAt: null,
      timeUntilExpiry: 0,
      isExpiringSoon: false,
      isExpired: true,
    };
  }

  const expiresAt = new Date(session.expires_at * 1000);
  const now = Date.now();
  const timeUntilExpiry = Math.floor((expiresAt.getTime() - now) / 1000);
  const isExpired = timeUntilExpiry <= 0;
  const isExpiringSoon = timeUntilExpiry > 0 && timeUntilExpiry < 300;

  return {
    expiresAt,
    timeUntilExpiry,
    isExpiringSoon,
    isExpired,
  };
}

export async function withValidSession<T>(
  operation: (session: Session) => Promise<T>,
  retryOnAuth = true
): Promise<T> {
  try {
    const session = await ensureValidSession();
    return await operation(session);
  } catch (error) {
    if (retryOnAuth && error instanceof Error && error.message.includes('401')) {
      console.log('[SessionValidation] Got 401 error, attempting one retry with fresh session...');

      const { data: { session: freshSession }, error: refreshError } = await supabase.auth.refreshSession();

      if (refreshError || !freshSession) {
        throw new Error('Authentication failed. Please log out and log back in.');
      }

      return await operation(freshSession);
    }

    throw error;
  }
}
