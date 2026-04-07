/*
  # Whatnot Auto-Responder Database Schema

  1. New Tables
    - `whatnot_messages`
      - `id` (uuid, primary key)
      - `message_id` (text, unique) - External message ID from Whatnot
      - `customer_name` (text) - Name of the customer
      - `message_text` (text) - The message content
      - `timestamp` (timestamptz) - When message was received
      - `status` (text) - Status: 'pending', 'auto_replied', 'manual_review', 'manually_replied'
      - `category` (text) - Category: 'simple', 'complex', 'unclear'
      - `auto_reply` (text) - The auto-generated reply text if applicable
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `whatnot_replies`
      - `id` (uuid, primary key)
      - `message_id` (uuid, foreign key to whatnot_messages)
      - `reply_text` (text) - The reply content
      - `sent_by` (text) - Who sent it: 'AI' or 'Manual'
      - `sent_at` (timestamptz) - When the reply was sent
      - `created_at` (timestamptz)
    
    - `whatnot_logs`
      - `id` (uuid, primary key)
      - `job_type` (text) - Type of job: 'message_check', 'auto_reply', 'manual_reply'
      - `run_time` (timestamptz) - When the job ran
      - `messages_found` (integer) - Number of messages found
      - `replies_sent` (integer) - Number of replies sent
      - `errors` (text) - Any errors encountered
      - `created_at` (timestamptz)
    
    - `whatnot_settings`
      - `id` (uuid, primary key)
      - `key` (text, unique) - Setting key
      - `value` (text) - Setting value (JSON stringified for complex values)
      - `updated_at` (timestamptz)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated access
    - All tables require authentication to access

  3. Important Notes
    - Messages are deduplicated by message_id
    - Logs track all automated activities
    - Settings store operating hours and credentials securely
*/

-- Create whatnot_messages table
CREATE TABLE IF NOT EXISTS whatnot_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id text UNIQUE NOT NULL,
  customer_name text NOT NULL,
  message_text text NOT NULL,
  timestamp timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  category text,
  auto_reply text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create whatnot_replies table
CREATE TABLE IF NOT EXISTS whatnot_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid REFERENCES whatnot_messages(id) ON DELETE CASCADE,
  reply_text text NOT NULL,
  sent_by text NOT NULL,
  sent_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create whatnot_logs table
CREATE TABLE IF NOT EXISTS whatnot_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL,
  run_time timestamptz DEFAULT now(),
  messages_found integer DEFAULT 0,
  replies_sent integer DEFAULT 0,
  errors text,
  created_at timestamptz DEFAULT now()
);

-- Create whatnot_settings table
CREATE TABLE IF NOT EXISTS whatnot_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value text NOT NULL,
  updated_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE whatnot_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatnot_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatnot_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatnot_settings ENABLE ROW LEVEL SECURITY;

-- Policies for whatnot_messages
CREATE POLICY "Authenticated users can view messages"
  ON whatnot_messages FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert messages"
  ON whatnot_messages FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update messages"
  ON whatnot_messages FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Policies for whatnot_replies
CREATE POLICY "Authenticated users can view replies"
  ON whatnot_replies FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert replies"
  ON whatnot_replies FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Policies for whatnot_logs
CREATE POLICY "Authenticated users can view logs"
  ON whatnot_logs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert logs"
  ON whatnot_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Policies for whatnot_settings
CREATE POLICY "Authenticated users can view settings"
  ON whatnot_settings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert settings"
  ON whatnot_settings FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update settings"
  ON whatnot_settings FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Insert default settings
INSERT INTO whatnot_settings (key, value)
VALUES 
  ('operating_hours_start', '9'),
  ('operating_hours_end', '22'),
  ('whatnot_url', ''),
  ('whatnot_username', ''),
  ('whatnot_password', ''),
  ('openai_api_key', ''),
  ('notification_email', ''),
  ('notification_phone', '')
ON CONFLICT (key) DO NOTHING;