import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';
import type { Organization, OrganizationMember } from '../lib/supabase';

interface OrganizationContextType {
  organization: Organization | null;
  membership: OrganizationMember | null;
  loading: boolean;
  refreshOrganization: () => Promise<void>;
  isOwner: boolean;
  isAdmin: boolean;
  canManage: boolean;
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

interface OrganizationProviderProps {
  children: ReactNode;
}

export function OrganizationProvider({ children }: OrganizationProviderProps) {
  const { user } = useAuth();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [membership, setMembership] = useState<OrganizationMember | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadOrganization();
    } else {
      setOrganization(null);
      setMembership(null);
      setLoading(false);
    }
  }, [user?.id]);

  async function loadOrganization() {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      console.log('[OrganizationContext] Loading organization for user:', user.id);

      // First, get the membership
      const { data: memberData, error: memberError } = await supabase
        .from('organization_members')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .maybeSingle();

      if (memberError) {
        console.error('[OrganizationContext] Error loading membership:', memberError);
        throw memberError;
      }

      if (memberData) {
        console.log('[OrganizationContext] Found membership for org:', memberData.org_id);
        setMembership(memberData as OrganizationMember);

        // Then, fetch the organization separately
        const { data: orgData, error: orgError } = await supabase
          .from('organizations')
          .select('*')
          .eq('id', memberData.org_id)
          .single();

        if (orgError) {
          console.error('[OrganizationContext] Error loading organization:', orgError);
          throw orgError;
        }

        console.log('[OrganizationContext] Loaded organization:', orgData.name);
        setOrganization(orgData as Organization);
      } else {
        console.log('[OrganizationContext] No active membership found for user');
        setMembership(null);
        setOrganization(null);
      }
    } catch (error) {
      console.error('[OrganizationContext] Error loading organization:', error);
      setMembership(null);
      setOrganization(null);
    } finally {
      setLoading(false);
    }
  }

  const isOwner = membership?.role === 'owner';
  const isAdmin = membership?.role === 'admin' || isOwner;
  const canManage = isAdmin;

  const value: OrganizationContextType = {
    organization,
    membership,
    loading,
    refreshOrganization: loadOrganization,
    isOwner,
    isAdmin,
    canManage,
  };

  return (
    <OrganizationContext.Provider value={value}>
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  const context = useContext(OrganizationContext);
  if (context === undefined) {
    throw new Error('useOrganization must be used within an OrganizationProvider');
  }
  return context;
}
