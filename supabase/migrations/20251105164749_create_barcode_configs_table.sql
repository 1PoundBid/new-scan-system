/*
  # Create Barcode Configuration System

  1. New Tables
    - `barcode_configs`
      - `id` (uuid, primary key) - Unique identifier for the configuration
      - `org_id` (uuid, foreign key) - Organization that owns this configuration
      - `small_start` (integer) - Start number for small labels
      - `small_end` (integer) - End number for small labels
      - `small_enabled` (boolean) - Whether small labels are enabled
      - `medium_start` (integer) - Start number for medium labels
      - `medium_end` (integer) - End number for medium labels
      - `medium_enabled` (boolean) - Whether medium labels are enabled
      - `large_start` (integer) - Start number for large labels
      - `large_end` (integer) - End number for large labels
      - `large_enabled` (boolean) - Whether large labels are enabled
      - `giveaway_start` (integer) - Start number for giveaway labels
      - `giveaway_end` (integer) - End number for giveaway labels
      - `giveaway_enabled` (boolean) - Whether giveaway labels are enabled
      - `pad_length` (integer) - Zero padding length for barcode numbers (1-4)
      - `created_at` (timestamptz) - When the configuration was created
      - `updated_at` (timestamptz) - When the configuration was last updated

  2. Security
    - Enable RLS on `barcode_configs` table
    - Add policy for authenticated users to manage their organization's configuration
    - One configuration per organization (unique constraint)

  3. Notes
    - Configurations persist automatically as users adjust barcode settings
    - Saves users time by remembering their last used settings
    - Supports all barcode types: small, medium, large, and giveaway
*/

-- Create barcode_configs table
CREATE TABLE IF NOT EXISTS barcode_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  small_start integer NOT NULL DEFAULT 0,
  small_end integer NOT NULL DEFAULT 0,
  small_enabled boolean NOT NULL DEFAULT false,
  medium_start integer NOT NULL DEFAULT 0,
  medium_end integer NOT NULL DEFAULT 0,
  medium_enabled boolean NOT NULL DEFAULT false,
  large_start integer NOT NULL DEFAULT 0,
  large_end integer NOT NULL DEFAULT 0,
  large_enabled boolean NOT NULL DEFAULT false,
  giveaway_start integer NOT NULL DEFAULT 0,
  giveaway_end integer NOT NULL DEFAULT 0,
  giveaway_enabled boolean NOT NULL DEFAULT false,
  pad_length integer NOT NULL DEFAULT 2,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT barcode_configs_org_id_unique UNIQUE (org_id),
  CONSTRAINT pad_length_range CHECK (pad_length >= 1 AND pad_length <= 4),
  CONSTRAINT small_range_valid CHECK (small_start >= 0 AND small_end >= 0),
  CONSTRAINT medium_range_valid CHECK (medium_start >= 0 AND medium_end >= 0),
  CONSTRAINT large_range_valid CHECK (large_start >= 0 AND large_end >= 0),
  CONSTRAINT giveaway_range_valid CHECK (giveaway_start >= 0 AND giveaway_end >= 0)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_barcode_configs_org_id ON barcode_configs(org_id);

-- Enable Row Level Security
ALTER TABLE barcode_configs ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their organization's barcode configuration
CREATE POLICY "Users can view own org barcode config"
  ON barcode_configs FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Policy: Users can insert their organization's barcode configuration
CREATE POLICY "Users can insert own org barcode config"
  ON barcode_configs FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Policy: Users can update their organization's barcode configuration
CREATE POLICY "Users can update own org barcode config"
  ON barcode_configs FOR UPDATE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );

-- Policy: Users can delete their organization's barcode configuration
CREATE POLICY "Users can delete own org barcode config"
  ON barcode_configs FOR DELETE
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid()
    )
  );
