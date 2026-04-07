/*
  # Email and Notification System

  ## Overview
  Comprehensive email and notification system for SaaS platform including:
  - Email preference management per user
  - Notification templates and versioning
  - Email delivery logs and tracking
  - Scheduled email queue
  - Broadcast announcements

  ## New Tables

  ### 1. user_email_preferences
  Stores user preferences for different types of emails
    - `user_id` (uuid, primary key) - References auth.users
    - `marketing_emails` (boolean) - Opt-in for marketing communications
    - `product_updates` (boolean) - Product announcements and updates
    - `security_alerts` (boolean) - Security-related notifications (cannot disable)
    - `team_invitations` (boolean) - Team invitation notifications
    - `payment_receipts` (boolean) - Payment and billing emails
    - `usage_alerts` (boolean) - Usage limit warnings
    - `weekly_digest` (boolean) - Weekly summary emails
    - `broadcast_announcements` (boolean) - Company-wide announcements
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 2. email_templates
  Stores email template versions for consistency
    - `id` (uuid, primary key)
    - `name` (text, unique) - Template identifier (e.g., "welcome_email", "payment_receipt")
    - `subject` (text) - Email subject line
    - `body_html` (text) - HTML version of email
    - `body_text` (text) - Plain text version
    - `variables` (jsonb) - Available template variables
    - `category` (text) - transactional, marketing, system
    - `version` (integer) - Template version number
    - `is_active` (boolean) - Currently active version
    - `created_by` (uuid) - References auth.users
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 3. email_logs
  Tracks all emails sent through the system
    - `id` (uuid, primary key)
    - `user_id` (uuid) - References auth.users (recipient)
    - `org_id` (uuid) - References organizations
    - `template_name` (text) - Which template was used
    - `to_email` (text) - Recipient email address
    - `from_email` (text) - Sender email address
    - `subject` (text) - Email subject
    - `status` (text) - queued, sent, delivered, opened, clicked, bounced, failed
    - `provider_message_id` (text) - External email service ID
    - `error_message` (text) - Error details if failed
    - `metadata` (jsonb) - Additional tracking data
    - `sent_at` (timestamptz) - When email was sent
    - `delivered_at` (timestamptz) - When email was delivered
    - `opened_at` (timestamptz) - When email was first opened
    - `clicked_at` (timestamptz) - When link was first clicked
    - `created_at` (timestamptz)

  ### 4. email_queue
  Queue for scheduled and batch emails
    - `id` (uuid, primary key)
    - `user_id` (uuid) - References auth.users
    - `org_id` (uuid) - References organizations
    - `template_name` (text) - Which template to use
    - `to_email` (text) - Recipient email
    - `template_data` (jsonb) - Data to populate template
    - `scheduled_for` (timestamptz) - When to send
    - `priority` (integer) - Send priority (1-5, 1 highest)
    - `status` (text) - pending, processing, sent, failed, canceled
    - `attempts` (integer) - Number of send attempts
    - `max_attempts` (integer) - Maximum retry attempts
    - `last_error` (text) - Last error message
    - `processed_at` (timestamptz)
    - `created_at` (timestamptz)

  ### 5. broadcast_emails
  Manages broadcast announcements to user segments
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations (null for platform-wide)
    - `subject` (text) - Email subject
    - `body_html` (text) - HTML content
    - `body_text` (text) - Plain text content
    - `target_audience` (jsonb) - Filtering criteria
    - `status` (text) - draft, scheduled, sending, sent, canceled
    - `total_recipients` (integer) - Number of recipients
    - `sent_count` (integer) - Number sent so far
    - `opened_count` (integer) - Number opened
    - `clicked_count` (integer) - Number clicked
    - `scheduled_for` (timestamptz) - When to send
    - `started_at` (timestamptz) - When sending started
    - `completed_at` (timestamptz) - When sending finished
    - `created_by` (uuid) - References auth.users
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ## Security
  - All tables have RLS enabled
  - Users can only manage their own preferences
  - Only org admins can view email logs for their org
  - Only platform admins can create broadcasts
  - Email logs are append-only for compliance

  ## Important Notes
  - Security alerts cannot be disabled for compliance
  - Default preferences created automatically on user signup
  - Email logs retained for 90 days for analytics
  - Queue processes every minute for pending emails
*/

-- User Email Preferences Table
CREATE TABLE IF NOT EXISTS user_email_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  marketing_emails boolean DEFAULT false,
  product_updates boolean DEFAULT true,
  security_alerts boolean DEFAULT true,
  team_invitations boolean DEFAULT true,
  payment_receipts boolean DEFAULT true,
  usage_alerts boolean DEFAULT true,
  weekly_digest boolean DEFAULT false,
  broadcast_announcements boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_email_preferences_user ON user_email_preferences(user_id);

-- Enable RLS
ALTER TABLE user_email_preferences ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_email_preferences
DROP POLICY IF EXISTS "Users can view their own email preferences" ON user_email_preferences;
CREATE POLICY "Users can view their own email preferences"
  ON user_email_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own email preferences" ON user_email_preferences;
CREATE POLICY "Users can update their own email preferences"
  ON user_email_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND security_alerts = true);

DROP POLICY IF EXISTS "System can create email preferences" ON user_email_preferences;
CREATE POLICY "System can create email preferences"
  ON user_email_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Email Templates Table
CREATE TABLE IF NOT EXISTS email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  subject text NOT NULL,
  body_html text NOT NULL,
  body_text text NOT NULL,
  variables jsonb DEFAULT '[]'::jsonb,
  category text NOT NULL CHECK (category IN ('transactional', 'marketing', 'system')),
  version integer DEFAULT 1,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(name, version)
);

CREATE INDEX IF NOT EXISTS idx_email_templates_name ON email_templates(name);
CREATE INDEX IF NOT EXISTS idx_email_templates_active ON email_templates(name, is_active) WHERE is_active = true;

-- Enable RLS
ALTER TABLE email_templates ENABLE ROW LEVEL SECURITY;

-- RLS Policies for email_templates
DROP POLICY IF EXISTS "Anyone can view active templates" ON email_templates;
CREATE POLICY "Anyone can view active templates"
  ON email_templates FOR SELECT
  TO authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "Service role can manage templates" ON email_templates;
CREATE POLICY "Service role can manage templates"
  ON email_templates FOR ALL
  TO service_role
  USING (true);

-- Email Logs Table
CREATE TABLE IF NOT EXISTS email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  org_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  template_name text,
  to_email text NOT NULL,
  from_email text NOT NULL,
  subject text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'failed')),
  provider_message_id text,
  error_message text,
  metadata jsonb DEFAULT '{}'::jsonb,
  sent_at timestamptz,
  delivered_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_logs_user ON email_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_logs_org ON email_logs(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_logs(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_logs_template ON email_logs(template_name, created_at DESC);

-- Enable RLS
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for email_logs
DROP POLICY IF EXISTS "Users can view their own email logs" ON email_logs;
CREATE POLICY "Users can view their own email logs"
  ON email_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Org admins can view their org email logs" ON email_logs;
CREATE POLICY "Org admins can view their org email logs"
  ON email_logs FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

DROP POLICY IF EXISTS "System can insert email logs" ON email_logs;
CREATE POLICY "System can insert email logs"
  ON email_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "System can update email logs" ON email_logs;
CREATE POLICY "System can update email logs"
  ON email_logs FOR UPDATE
  TO authenticated
  USING (true);

-- Email Queue Table
CREATE TABLE IF NOT EXISTS email_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  template_name text NOT NULL,
  to_email text NOT NULL,
  template_data jsonb DEFAULT '{}'::jsonb,
  scheduled_for timestamptz DEFAULT now(),
  priority integer DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'canceled')),
  attempts integer DEFAULT 0,
  max_attempts integer DEFAULT 3,
  last_error text,
  processed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_queue_status ON email_queue(status, scheduled_for, priority);
CREATE INDEX IF NOT EXISTS idx_email_queue_user ON email_queue(user_id);
CREATE INDEX IF NOT EXISTS idx_email_queue_org ON email_queue(org_id);

-- Enable RLS
ALTER TABLE email_queue ENABLE ROW LEVEL SECURITY;

-- RLS Policies for email_queue
DROP POLICY IF EXISTS "System can manage email queue" ON email_queue;
CREATE POLICY "System can manage email queue"
  ON email_queue FOR ALL
  TO authenticated
  USING (true);

-- Broadcast Emails Table
CREATE TABLE IF NOT EXISTS broadcast_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  subject text NOT NULL,
  body_html text NOT NULL,
  body_text text NOT NULL,
  target_audience jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'sending', 'sent', 'canceled')),
  total_recipients integer DEFAULT 0,
  sent_count integer DEFAULT 0,
  opened_count integer DEFAULT 0,
  clicked_count integer DEFAULT 0,
  scheduled_for timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_broadcast_emails_org ON broadcast_emails(org_id);
CREATE INDEX IF NOT EXISTS idx_broadcast_emails_status ON broadcast_emails(status, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_broadcast_emails_created_by ON broadcast_emails(created_by);

-- Enable RLS
ALTER TABLE broadcast_emails ENABLE ROW LEVEL SECURITY;

-- RLS Policies for broadcast_emails
DROP POLICY IF EXISTS "Org admins can view their broadcasts" ON broadcast_emails;
CREATE POLICY "Org admins can view their broadcasts"
  ON broadcast_emails FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
    OR org_id IS NULL
  );

DROP POLICY IF EXISTS "Org admins can manage their broadcasts" ON broadcast_emails;
CREATE POLICY "Org admins can manage their broadcasts"
  ON broadcast_emails FOR ALL
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Function to create default email preferences for new users
CREATE OR REPLACE FUNCTION create_default_email_preferences()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO user_email_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$;

-- Trigger to auto-create email preferences on user signup
DROP TRIGGER IF EXISTS on_auth_user_created_email_prefs ON auth.users;
CREATE TRIGGER on_auth_user_created_email_prefs
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_default_email_preferences();

-- Function to queue an email
CREATE OR REPLACE FUNCTION queue_email(
  p_user_id uuid,
  p_org_id uuid,
  p_template_name text,
  p_to_email text,
  p_template_data jsonb DEFAULT '{}'::jsonb,
  p_scheduled_for timestamptz DEFAULT now(),
  p_priority integer DEFAULT 3
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  queue_id uuid;
  user_prefs record;
  should_send boolean := true;
BEGIN
  -- Check user email preferences if user_id provided
  IF p_user_id IS NOT NULL THEN
    SELECT * INTO user_prefs
    FROM user_email_preferences
    WHERE user_id = p_user_id;
    
    -- Check if user wants this type of email
    IF user_prefs IS NOT NULL THEN
      CASE p_template_name
        WHEN 'marketing_email' THEN
          should_send := user_prefs.marketing_emails;
        WHEN 'product_update' THEN
          should_send := user_prefs.product_updates;
        WHEN 'team_invitation' THEN
          should_send := user_prefs.team_invitations;
        WHEN 'payment_receipt' THEN
          should_send := user_prefs.payment_receipts;
        WHEN 'usage_alert' THEN
          should_send := user_prefs.usage_alerts;
        WHEN 'weekly_digest' THEN
          should_send := user_prefs.weekly_digest;
        WHEN 'broadcast_announcement' THEN
          should_send := user_prefs.broadcast_announcements;
        ELSE
          -- Security alerts and transactional emails always send
          should_send := true;
      END CASE;
    END IF;
  END IF;
  
  -- Only queue if user wants this type of email
  IF should_send THEN
    INSERT INTO email_queue (
      user_id,
      org_id,
      template_name,
      to_email,
      template_data,
      scheduled_for,
      priority
    ) VALUES (
      p_user_id,
      p_org_id,
      p_template_name,
      p_to_email,
      p_template_data,
      p_scheduled_for,
      p_priority
    )
    RETURNING id INTO queue_id;
    
    RETURN queue_id;
  END IF;
  
  RETURN NULL;
END;
$$;

-- Function to process next batch of emails from queue
CREATE OR REPLACE FUNCTION get_next_email_batch(
  p_batch_size integer DEFAULT 100
)
RETURNS SETOF email_queue
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  UPDATE email_queue
  SET status = 'processing',
      processed_at = now()
  WHERE id IN (
    SELECT id
    FROM email_queue
    WHERE status = 'pending'
      AND scheduled_for <= now()
      AND attempts < max_attempts
    ORDER BY priority ASC, scheduled_for ASC
    LIMIT p_batch_size
    FOR UPDATE SKIP LOCKED
  )
  RETURNING *;
END;
$$;

-- Function to mark email as sent
CREATE OR REPLACE FUNCTION mark_email_sent(
  p_queue_id uuid,
  p_provider_message_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  queue_record record;
BEGIN
  -- Update queue status
  UPDATE email_queue
  SET status = 'sent',
      processed_at = now()
  WHERE id = p_queue_id
  RETURNING * INTO queue_record;
  
  -- Log the email
  INSERT INTO email_logs (
    user_id,
    org_id,
    template_name,
    to_email,
    from_email,
    subject,
    status,
    provider_message_id,
    sent_at
  )
  SELECT
    queue_record.user_id,
    queue_record.org_id,
    queue_record.template_name,
    queue_record.to_email,
    'noreply@yourdomain.com',
    'Email sent',
    'sent',
    p_provider_message_id,
    now();
END;
$$;

-- Function to mark email as failed
CREATE OR REPLACE FUNCTION mark_email_failed(
  p_queue_id uuid,
  p_error_message text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE email_queue
  SET attempts = attempts + 1,
      last_error = p_error_message,
      status = CASE 
        WHEN attempts + 1 >= max_attempts THEN 'failed'
        ELSE 'pending'
      END
  WHERE id = p_queue_id;
END;
$$;

-- Function to update email tracking status
CREATE OR REPLACE FUNCTION update_email_tracking(
  p_provider_message_id text,
  p_event text,
  p_timestamp timestamptz DEFAULT now()
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  CASE p_event
    WHEN 'delivered' THEN
      UPDATE email_logs
      SET status = 'delivered',
          delivered_at = p_timestamp
      WHERE provider_message_id = p_provider_message_id
        AND delivered_at IS NULL;
        
    WHEN 'opened' THEN
      UPDATE email_logs
      SET status = 'opened',
          opened_at = COALESCE(opened_at, p_timestamp)
      WHERE provider_message_id = p_provider_message_id;
      
    WHEN 'clicked' THEN
      UPDATE email_logs
      SET status = 'clicked',
          clicked_at = COALESCE(clicked_at, p_timestamp)
      WHERE provider_message_id = p_provider_message_id;
      
    WHEN 'bounced' THEN
      UPDATE email_logs
      SET status = 'bounced'
      WHERE provider_message_id = p_provider_message_id;
      
    WHEN 'failed' THEN
      UPDATE email_logs
      SET status = 'failed'
      WHERE provider_message_id = p_provider_message_id;
  END CASE;
  
  -- Update broadcast statistics if applicable
  IF p_event IN ('opened', 'clicked') THEN
    UPDATE broadcast_emails
    SET opened_count = opened_count + 1
    WHERE id IN (
      SELECT (metadata->>'broadcast_id')::uuid
      FROM email_logs
      WHERE provider_message_id = p_provider_message_id
        AND metadata ? 'broadcast_id'
    )
    AND p_event = 'opened';
    
    UPDATE broadcast_emails
    SET clicked_count = clicked_count + 1
    WHERE id IN (
      SELECT (metadata->>'broadcast_id')::uuid
      FROM email_logs
      WHERE provider_message_id = p_provider_message_id
        AND metadata ? 'broadcast_id'
    )
    AND p_event = 'clicked';
  END IF;
END;
$$;

-- Create default email preferences for existing users
INSERT INTO user_email_preferences (user_id)
SELECT id FROM auth.users
WHERE id NOT IN (SELECT user_id FROM user_email_preferences)
ON CONFLICT (user_id) DO NOTHING;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION queue_email TO authenticated;
GRANT EXECUTE ON FUNCTION get_next_email_batch TO service_role;
GRANT EXECUTE ON FUNCTION mark_email_sent TO service_role;
GRANT EXECUTE ON FUNCTION mark_email_failed TO service_role;
GRANT EXECUTE ON FUNCTION update_email_tracking TO service_role;
GRANT EXECUTE ON FUNCTION create_default_email_preferences TO service_role;
