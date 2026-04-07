import { supabase } from '../lib/supabase';

export async function getCurrentOrgId(userId: string): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from('organization_members')
      .select('org_id')
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle();

    if (error) throw error;
    return data?.org_id || null;
  } catch (error) {
    console.error('Error getting current org_id:', error);
    return null;
  }
}

export async function getLegacyOrgId(): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from('organizations')
      .select('id')
      .eq('slug', 'legacy')
      .maybeSingle();

    if (error) throw error;
    return data?.id || null;
  } catch (error) {
    console.error('Error getting legacy org_id:', error);
    return null;
  }
}

export function getOrgIdForQuery(orgId?: string | null): string | null {
  return orgId || null;
}
