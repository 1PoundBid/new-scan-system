import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { User, Session } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isSuperAdmin: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<{ session: Session | null; error: Error | null }>;
  getValidSession: () => Promise<{ session: Session | null; error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const checkSuperAdminStatus = async (userId: string | undefined) => {
    if (!userId) {
      setIsSuperAdmin(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('is_super_admin')
        .eq('user_id', userId)
        .maybeSingle();

      if (!error && data) {
        setIsSuperAdmin(data.is_super_admin || false);
      } else {
        setIsSuperAdmin(false);
      }
    } catch (error) {
      console.error('Error checking super admin status:', error);
      setIsSuperAdmin(false);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);

      // Check super admin status asynchronously without blocking
      if (session?.user?.id) {
        checkSuperAdminStatus(session.user.id);
      }
    }).catch((error) => {
      console.error('Error getting session:', error);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('[AuthContext] Auth state change:', event, 'User ID:', session?.user?.id);
      setSession(session);
      setUser(session?.user ?? null);

      // Check super admin status asynchronously without blocking
      if (session?.user?.id) {
        checkSuperAdminStatus(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signUp = async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (!error && data.user) {
        try {
          await supabase.functions.invoke('send-welcome-email', {
            body: {
              user_id: data.user.id,
              email: data.user.email,
              name: data.user.user_metadata?.name,
            },
          });
        } catch (emailError) {
          console.error('Failed to send welcome email:', emailError);
        }
      }

      return { error, data };
    } catch (error) {
      return { error: error as Error, data: null };
    }
  };

  const signOut = async () => {
    setUser(null);
    setSession(null);
    setIsSuperAdmin(false);
    await supabase.auth.signOut();
  };

  const refreshSession = async () => {
    try {
      console.log('[AuthContext] Refreshing session...');
      const { data, error } = await supabase.auth.refreshSession();

      if (error) {
        console.error('[AuthContext] Session refresh failed:', error);
        return { session: null, error };
      }

      if (data.session) {
        console.log('[AuthContext] Session refreshed successfully');
        setSession(data.session);
        setUser(data.session.user);
        return { session: data.session, error: null };
      }

      return { session: null, error: new Error('No session returned after refresh') };
    } catch (error) {
      console.error('[AuthContext] Exception during session refresh:', error);
      return { session: null, error: error as Error };
    }
  };

  const getValidSession = async () => {
    try {
      console.log('[AuthContext] Getting valid session...');
      const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError) {
        console.error('[AuthContext] Error getting session:', sessionError);
        return { session: null, error: sessionError };
      }

      if (!currentSession) {
        console.warn('[AuthContext] No active session found');
        return { session: null, error: new Error('No active session') };
      }

      const expiresAt = currentSession.expires_at;
      const now = Math.floor(Date.now() / 1000);
      const timeUntilExpiry = expiresAt ? expiresAt - now : 0;

      console.log('[AuthContext] Session expires in:', timeUntilExpiry, 'seconds');

      if (timeUntilExpiry < 300) {
        console.log('[AuthContext] Session expiring soon, refreshing...');
        return await refreshSession();
      }

      console.log('[AuthContext] Session is valid');
      return { session: currentSession, error: null };
    } catch (error) {
      console.error('[AuthContext] Exception getting valid session:', error);
      return { session: null, error: error as Error };
    }
  };

  const value = {
    user,
    session,
    loading,
    isSuperAdmin,
    signIn,
    signUp,
    signOut,
    refreshSession,
    getValidSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
