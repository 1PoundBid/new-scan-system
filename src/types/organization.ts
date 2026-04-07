export interface Organization {
  id: string;
  name: string;
  slug: string;
  industry?: string;
  company_size?: string;
  owner_id?: string;
  created_at: string;
  updated_at: string;
  is_legacy: boolean;
}

export type OrganizationRole = 'owner' | 'admin' | 'member' | 'viewer';
export type MemberStatus = 'invited' | 'active' | 'suspended';

export interface OrganizationMember {
  id: string;
  org_id: string;
  user_id: string;
  role: OrganizationRole;
  invited_by?: string;
  invited_at: string;
  joined_at?: string;
  status: MemberStatus;
}

export interface OrganizationInvitation {
  id: string;
  org_id: string;
  email: string;
  role: OrganizationRole;
  invited_by?: string;
  token: string;
  expires_at: string;
  accepted_at?: string;
  created_at: string;
}

export interface OrganizationWithMembers extends Organization {
  members?: OrganizationMember[];
  memberCount?: number;
}
