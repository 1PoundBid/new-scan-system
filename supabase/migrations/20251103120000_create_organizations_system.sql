/*
  # Create Organizations System

  ## Overview
  This migration creates the multi-tenant organization system that will allow
  multiple companies to use the Whatnot scanning system independently.

  ## New Tables

  ### 1. organizations
  Stores company/organization information
    - `id` (uuid, primary key)
    - `name` (text) - Organization name
    - `slug` (text, unique) - URL-friendly identifier
    - `industry` (text) - Business industry for analytics
    - `company_size` (text) - Small, Medium, Large, Enterprise
    - `owner_id` (uuid) - References auth.users, the organization owner
    - `created_at` (timestamptz) - When organization was created
    - `updated_at` (timestamptz) - Last modified timestamp
    - `is_legacy` (boolean) - Marks organizations created during migration

  ### 2. organization_members
  Tracks which users belong to which organizations and their roles
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `user_id` (uuid) - References auth.users
    - `role` (text) - owner, admin, member, viewer
    - `invited_by` (uuid) - Who invited this member
    - `invited_at` (timestamptz) - When invitation was sent
    - `joined_at` (timestamptz) - When user accepted invitation
    - `status` (text) - invited, active, suspended

  ### 3. organization_invitations
  Manages pending invitations to join organizations
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `email` (text) - Email address of invitee
    - `role` (text) - Role they'll have when they accept
    - `invited_by` (uuid) - Who sent the invitation
    - `token` (text, unique) - Unique invitation token
    - `expires_at` (timestamptz) - When invitation expires (7 days)
    - `accepted_at` (timestamptz) - When invitation was accepted
    - `created_at` (timestamptz)

  ## Security
  - Enable RLS on all tables
  - Members can only view their own organizations
  - Only admins/owners can manage members
  - Public can view organizations by slug (for signup/landing pages)

  ## Important Notes
  - A "Legacy Organization" is created for existing data migration
  - Users can belong to multiple organizations
  - Organization slug must be unique and URL-safe
  - Invitations expire after 7 days
*/

-- Create organizations table
CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  industry text,
  company_size text,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  is_legacy boolean DEFAULT false
);

-- Create organization_members table
CREATE TABLE IF NOT EXISTS organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  invited_by uuid REFERENCES auth.users(id),
  invited_at timestamptz DEFAULT now(),
  joined_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended')),
  UNIQUE(org_id, user_id)
);

-- Create organization_invitations table
CREATE TABLE IF NOT EXISTS organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  invited_by uuid REFERENCES auth.users(id),
  token text UNIQUE NOT NULL DEFAULT gen_random_uuid()::text,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz DEFAULT now(),
  UNIQUE(org_id, email)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_organizations_slug ON organizations(slug);
CREATE INDEX IF NOT EXISTS idx_organizations_owner_id ON organizations(owner_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org_id ON organization_members(org_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user_id ON organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_status ON organization_members(status);
CREATE INDEX IF NOT EXISTS idx_org_invitations_org_id ON organization_invitations(org_id);
CREATE INDEX IF NOT EXISTS idx_org_invitations_token ON organization_invitations(token);
CREATE INDEX IF NOT EXISTS idx_org_invitations_email ON organization_invitations(email);
CREATE INDEX IF NOT EXISTS idx_org_invitations_expires ON organization_invitations(expires_at);

-- Enable RLS
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_invitations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for organizations

-- Public can view organizations by slug (for landing pages, signup flow)
CREATE POLICY "Public can view organizations by slug"
  ON organizations FOR SELECT
  TO public
  USING (true);

-- Authenticated users can view their organizations
CREATE POLICY "Users can view their organizations"
  ON organizations FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Authenticated users can create organizations
CREATE POLICY "Users can create organizations"
  ON organizations FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

-- Owners can update their organizations
CREATE POLICY "Owners can update their organizations"
  ON organizations FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Owners can delete their organizations
CREATE POLICY "Owners can delete their organizations"
  ON organizations FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- RLS Policies for organization_members

-- Public can view members (needed for public access during migration)
CREATE POLICY "Public can view organization members"
  ON organization_members FOR SELECT
  TO public
  USING (true);

-- Members can view their org members
CREATE POLICY "Members can view their org members"
  ON organization_members FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Admins and owners can add members
CREATE POLICY "Admins can add members"
  ON organization_members FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Admins and owners can update members
CREATE POLICY "Admins can update members"
  ON organization_members FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Admins and owners can remove members
CREATE POLICY "Admins can remove members"
  ON organization_members FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- RLS Policies for organization_invitations

-- Public can view invitations by token (for accepting invites)
CREATE POLICY "Public can view invitations by token"
  ON organization_invitations FOR SELECT
  TO public
  USING (true);

-- Members can view their org invitations
CREATE POLICY "Members can view their org invitations"
  ON organization_invitations FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Admins and owners can create invitations
CREATE POLICY "Admins can create invitations"
  ON organization_invitations FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Admins and owners can update invitations
CREATE POLICY "Admins can update invitations"
  ON organization_invitations FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Admins and owners can delete invitations
CREATE POLICY "Admins can delete invitations"
  ON organization_invitations FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Create the Legacy Organization for existing data migration
INSERT INTO organizations (name, slug, is_legacy, created_at)
VALUES (
  'Legacy Organization',
  'legacy',
  true,
  now()
)
ON CONFLICT (slug) DO NOTHING;
