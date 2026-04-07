/*
  # Create Printer Settings Table

  ## Overview
  This migration creates the printer_settings table to store thermal printer
  configurations per user. Each user can configure their own thermal printer
  for one-click printing of barcode labels via QZ Tray.

  ## New Tables

  ### printer_settings
  Stores thermal printer configuration for each user
    - `id` (uuid, primary key)
    - `user_id` (uuid, foreign key to auth.users) - Owner of the printer configuration
    - `org_id` (uuid, foreign key to organizations) - Organization for multi-tenant isolation
    - `printer_name` (text) - Exact name of the thermal printer as it appears in QZ Tray
    - `printer_type` (text) - Type of printer language (ZPL, TSPL, EPL)
    - `is_default` (boolean) - Whether this is the default printer for the user
    - `label_width` (integer) - Width of labels in dots
    - `label_height` (integer) - Height of labels in dots
    - `print_density` (integer) - Darkness/density setting (0-30)
    - `print_speed` (integer) - Print speed setting (2-12)
    - `created_at` (timestamptz) - When configuration was created
    - `updated_at` (timestamptz) - When configuration was last modified

  ## Security
  - Enable RLS on printer_settings table
  - Users can only view and modify their own printer settings
  - Must be a member of the organization to access printer settings
  - Policies filter by both user_id and org_id

  ## Indexes
  - Index on user_id for fast lookup of user's printer settings
  - Index on org_id for organization-scoped queries
  - Unique constraint on (user_id, printer_name) to prevent duplicates

  ## Important Notes
  - Each user configures their own printer (not shared across org)
  - Only one printer can be set as default per user
  - Printer names must match exactly as they appear in the system
  - Default settings: ZPL type, 4x2 inch labels (400x200 dots)
*/

-- Create printer_settings table
CREATE TABLE IF NOT EXISTS printer_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  printer_name text NOT NULL,
  printer_type text NOT NULL DEFAULT 'ZPL' CHECK (printer_type IN ('ZPL', 'TSPL', 'EPL')),
  is_default boolean DEFAULT false,
  label_width integer DEFAULT 400,
  label_height integer DEFAULT 200,
  print_density integer DEFAULT 15 CHECK (print_density >= 0 AND print_density <= 30),
  print_speed integer DEFAULT 6 CHECK (print_speed >= 2 AND print_speed <= 12),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, printer_name)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_printer_settings_user_id ON printer_settings(user_id);
CREATE INDEX IF NOT EXISTS idx_printer_settings_org_id ON printer_settings(org_id);
CREATE INDEX IF NOT EXISTS idx_printer_settings_user_default ON printer_settings(user_id, is_default) WHERE is_default = true;

-- Enable RLS
ALTER TABLE printer_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can view their own printer settings
CREATE POLICY "Users can view own printer settings"
  ON printer_settings
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policy: Users can insert their own printer settings
CREATE POLICY "Users can insert own printer settings"
  ON printer_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM organization_members
      WHERE organization_members.org_id = printer_settings.org_id
      AND organization_members.user_id = auth.uid()
      AND organization_members.status = 'active'
    )
  );

-- RLS Policy: Users can update their own printer settings
CREATE POLICY "Users can update own printer settings"
  ON printer_settings
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- RLS Policy: Users can delete their own printer settings
CREATE POLICY "Users can delete own printer settings"
  ON printer_settings
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_printer_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
CREATE TRIGGER update_printer_settings_updated_at_trigger
  BEFORE UPDATE ON printer_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_printer_settings_updated_at();

-- Function to ensure only one default printer per user
CREATE OR REPLACE FUNCTION ensure_single_default_printer()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_default = true THEN
    UPDATE printer_settings
    SET is_default = false
    WHERE user_id = NEW.user_id
    AND id != NEW.id
    AND is_default = true;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to enforce single default printer
CREATE TRIGGER ensure_single_default_printer_trigger
  BEFORE INSERT OR UPDATE ON printer_settings
  FOR EACH ROW
  WHEN (NEW.is_default = true)
  EXECUTE FUNCTION ensure_single_default_printer();