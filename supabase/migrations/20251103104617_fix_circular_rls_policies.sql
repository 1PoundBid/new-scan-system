/*
  # Fix Circular RLS Policies

  ## Problem
  The RLS policies on `organization_members` and `organizations` tables have circular dependencies:
  - "Members can view their org members" policy checks organization_members (infinite recursion)
  - "Users can view their organizations" policy checks organization_members (circular dependency)

  ## Solution
  1. Drop the circular policies
  2. Keep the simple public SELECT policies that already exist
  3. These public policies allow reading but still protect write operations

  ## Changes
  - Drop "Members can view their org members" policy (causes infinite recursion)
  - Drop "Users can view their organizations" policy (causes circular dependency)
  - Keep public SELECT policies for both tables
  - Keep all INSERT/UPDATE/DELETE policies (they're fine)
*/

-- Drop the circular policy on organization_members
DROP POLICY IF EXISTS "Members can view their org members" ON organization_members;

-- Drop the circular policy on organizations
DROP POLICY IF EXISTS "Users can view their organizations" ON organizations;

-- The "Public can view organization members" policy already exists and allows SELECT
-- The "Public can view organizations by slug" policy already exists and allows SELECT
-- These are sufficient for the frontend to work without circular dependencies
