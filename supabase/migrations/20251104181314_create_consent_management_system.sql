/*
  # Create Consent Management System

  1. New Tables
    - `user_consent_preferences`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `org_id` (uuid, foreign key to organizations)
      - `marketing_emails` (boolean) - Consent for marketing communications
      - `product_updates` (boolean) - Consent for product update emails
      - `usage_analytics` (boolean) - Consent for usage analytics collection
      - `performance_monitoring` (boolean) - Consent for performance tracking
      - `third_party_integrations` (boolean) - Consent for third-party data sharing
      - `data_sharing_partners` (boolean) - Consent for anonymized data sharing
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `user_consent_preferences` table
    - Add policy for users to read their own consent preferences
    - Add policy for users to update their own consent preferences
    - Add policy for users to insert their own consent preferences

  3. Notes
    - Each user can have only one consent preferences record
    - Default values are set for new users (product_updates = true, others = false)
    - updated_at timestamp tracks when preferences were last modified
*/

-- Create user_consent_preferences table
CREATE TABLE IF NOT EXISTS user_consent_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  marketing_emails boolean DEFAULT false,
  product_updates boolean DEFAULT true,
  usage_analytics boolean DEFAULT true,
  performance_monitoring boolean DEFAULT true,
  third_party_integrations boolean DEFAULT false,
  data_sharing_partners boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_consent_preferences_user_id 
  ON user_consent_preferences(user_id);

CREATE INDEX IF NOT EXISTS idx_user_consent_preferences_org_id 
  ON user_consent_preferences(org_id);

-- Enable RLS
ALTER TABLE user_consent_preferences ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own consent preferences
CREATE POLICY "Users can view own consent preferences"
  ON user_consent_preferences
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own consent preferences
CREATE POLICY "Users can insert own consent preferences"
  ON user_consent_preferences
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own consent preferences
CREATE POLICY "Users can update own consent preferences"
  ON user_consent_preferences
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_consent_preferences_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update timestamp on changes
DROP TRIGGER IF EXISTS set_consent_preferences_timestamp ON user_consent_preferences;
CREATE TRIGGER set_consent_preferences_timestamp
  BEFORE UPDATE ON user_consent_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_consent_preferences_timestamp();