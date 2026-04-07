/*
  # Security Features and Session Management

  ## Overview
  Implements comprehensive security features including:
  - Session tracking and device management
  - API key management for integrations
  - Organization security settings
  - IP whitelisting for enterprise
  - Audit logs for security events

  ## Tables Created
  1. user_sessions - Track active sessions and devices
  2. api_keys - Organization API keys for integrations
  3. organization_security_settings - Org-level security config
  4. security_audit_logs - Security event tracking
  5. ip_whitelist - IP restrictions for enterprise

  ## Security Notes
  - All tables have RLS enabled
  - API keys are hashed before storage
  - Sessions auto-expire based on settings
  - Audit logs are append-only
*/

-- User Sessions Table (for device tracking and session management)
CREATE TABLE IF NOT EXISTS user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_token text NOT NULL,
  device_name text,
  device_type text,
  browser text,
  os text,
  ip_address inet,
  user_agent text,
  last_activity timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  revoked_at timestamptz,
  revoked_reason text
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON user_sessions(user_id, is_active) WHERE is_active = true;

-- Enable RLS
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_sessions
CREATE POLICY "Users can view their own sessions"
  ON user_sessions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can revoke their own sessions"
  ON user_sessions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "System can manage sessions"
  ON user_sessions FOR ALL
  TO service_role
  USING (true);

-- API Keys Table (for organization integrations)
CREATE TABLE IF NOT EXISTS api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  key_prefix text NOT NULL,
  permissions jsonb DEFAULT '[]'::jsonb,
  last_used_at timestamptz,
  last_used_ip inet,
  expires_at timestamptz,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id),
  revoked_reason text
);

CREATE INDEX IF NOT EXISTS idx_api_keys_org ON api_keys(org_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON api_keys(key_hash);
CREATE INDEX IF NOT EXISTS idx_api_keys_active ON api_keys(org_id, is_active) WHERE is_active = true;

-- Enable RLS
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

-- RLS Policies for api_keys
CREATE POLICY "Org admins can view their api keys"
  ON api_keys FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

CREATE POLICY "Org admins can manage their api keys"
  ON api_keys FOR ALL
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Organization Security Settings
CREATE TABLE IF NOT EXISTS organization_security_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE UNIQUE,
  require_2fa boolean DEFAULT false,
  session_timeout_minutes integer DEFAULT 480,
  require_email_verification boolean DEFAULT true,
  allowed_email_domains text[],
  password_min_length integer DEFAULT 8,
  password_require_uppercase boolean DEFAULT true,
  password_require_lowercase boolean DEFAULT true,
  password_require_numbers boolean DEFAULT true,
  password_require_special boolean DEFAULT false,
  max_login_attempts integer DEFAULT 5,
  lockout_duration_minutes integer DEFAULT 30,
  allow_social_login boolean DEFAULT true,
  ip_whitelist_enabled boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_org_security_settings_org ON organization_security_settings(org_id);

-- Enable RLS
ALTER TABLE organization_security_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies for organization_security_settings
CREATE POLICY "Org members can view their security settings"
  ON organization_security_settings FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Org owners can manage security settings"
  ON organization_security_settings FOR ALL
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  );

-- IP Whitelist Table (for enterprise plans)
CREATE TABLE IF NOT EXISTS ip_whitelist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  ip_address inet NOT NULL,
  ip_range cidr,
  description text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  is_active boolean DEFAULT true,
  UNIQUE(org_id, ip_address)
);

CREATE INDEX IF NOT EXISTS idx_ip_whitelist_org ON ip_whitelist(org_id);
CREATE INDEX IF NOT EXISTS idx_ip_whitelist_active ON ip_whitelist(org_id, is_active) WHERE is_active = true;

-- Enable RLS
ALTER TABLE ip_whitelist ENABLE ROW LEVEL SECURITY;

-- RLS Policies for ip_whitelist
CREATE POLICY "Org admins can view their ip whitelist"
  ON ip_whitelist FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

CREATE POLICY "Org owners can manage ip whitelist"
  ON ip_whitelist FOR ALL
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  );

-- Security Audit Logs
CREATE TABLE IF NOT EXISTS security_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  event_data jsonb DEFAULT '{}'::jsonb,
  ip_address inet,
  user_agent text,
  severity text CHECK (severity IN ('info', 'warning', 'critical')),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_org ON security_audit_logs(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_logs_user ON security_audit_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_logs_type ON security_audit_logs(event_type, created_at DESC);

-- Enable RLS
ALTER TABLE security_audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for security_audit_logs
CREATE POLICY "Org admins can view their audit logs"
  ON security_audit_logs FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

CREATE POLICY "System can insert audit logs"
  ON security_audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Function to check IP whitelist
CREATE OR REPLACE FUNCTION check_ip_whitelist(
  org_uuid uuid,
  client_ip inet
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  whitelist_enabled boolean;
  ip_allowed boolean := false;
BEGIN
  -- Check if IP whitelisting is enabled for org
  SELECT ip_whitelist_enabled
  INTO whitelist_enabled
  FROM organization_security_settings
  WHERE org_id = org_uuid;

  -- If whitelisting not enabled, allow all IPs
  IF whitelist_enabled IS NULL OR whitelist_enabled = false THEN
    RETURN true;
  END IF;

  -- Check if IP is in whitelist
  SELECT EXISTS (
    SELECT 1
    FROM ip_whitelist
    WHERE org_id = org_uuid
      AND is_active = true
      AND (
        ip_address = client_ip
        OR (ip_range IS NOT NULL AND client_ip << ip_range)
      )
  ) INTO ip_allowed;

  RETURN ip_allowed;
END;
$$;

-- Function to log security events
CREATE OR REPLACE FUNCTION log_security_event(
  p_org_id uuid,
  p_user_id uuid,
  p_event_type text,
  p_event_data jsonb DEFAULT '{}'::jsonb,
  p_ip_address inet DEFAULT NULL,
  p_user_agent text DEFAULT NULL,
  p_severity text DEFAULT 'info'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  log_id uuid;
BEGIN
  INSERT INTO security_audit_logs (
    org_id,
    user_id,
    event_type,
    event_data,
    ip_address,
    user_agent,
    severity
  ) VALUES (
    p_org_id,
    p_user_id,
    p_event_type,
    p_event_data,
    p_ip_address,
    p_user_agent,
    p_severity
  )
  RETURNING id INTO log_id;

  RETURN log_id;
END;
$$;

-- Function to clean up expired sessions
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deleted_count integer;
BEGIN
  UPDATE user_sessions
  SET is_active = false,
      revoked_at = now(),
      revoked_reason = 'Expired'
  WHERE is_active = true
    AND expires_at < now();

  GET DIAGNOSTICS deleted_count = ROW_COUNT;

  RETURN deleted_count;
END;
$$;

-- Function to generate API key
CREATE OR REPLACE FUNCTION generate_api_key()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  key_bytes bytea;
  api_key text;
BEGIN
  -- Generate 32 random bytes
  key_bytes := gen_random_bytes(32);

  -- Convert to base64 and create key with prefix
  api_key := 'sk_' || encode(key_bytes, 'base64');

  -- Remove padding and make URL-safe
  api_key := replace(replace(replace(api_key, '+', '-'), '/', '_'), '=', '');

  RETURN api_key;
END;
$$;

-- Function to hash API key for storage
CREATE OR REPLACE FUNCTION hash_api_key(api_key text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN encode(digest(api_key, 'sha256'), 'hex');
END;
$$;

-- Create default security settings for existing organizations
INSERT INTO organization_security_settings (org_id)
SELECT id FROM organizations
WHERE id NOT IN (SELECT org_id FROM organization_security_settings)
ON CONFLICT (org_id) DO NOTHING;

-- Function to create session
CREATE OR REPLACE FUNCTION create_user_session(
  p_user_id uuid,
  p_session_token text,
  p_device_info jsonb DEFAULT '{}'::jsonb,
  p_ip_address inet DEFAULT NULL,
  p_expires_minutes integer DEFAULT 480
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  session_id uuid;
BEGIN
  INSERT INTO user_sessions (
    user_id,
    session_token,
    device_name,
    device_type,
    browser,
    os,
    ip_address,
    user_agent,
    expires_at
  ) VALUES (
    p_user_id,
    p_session_token,
    p_device_info->>'device_name',
    p_device_info->>'device_type',
    p_device_info->>'browser',
    p_device_info->>'os',
    p_ip_address,
    p_device_info->>'user_agent',
    now() + (p_expires_minutes || ' minutes')::interval
  )
  RETURNING id INTO session_id;

  RETURN session_id;
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION check_ip_whitelist TO authenticated;
GRANT EXECUTE ON FUNCTION log_security_event TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_expired_sessions TO service_role;
GRANT EXECUTE ON FUNCTION generate_api_key TO authenticated;
GRANT EXECUTE ON FUNCTION hash_api_key TO authenticated;
GRANT EXECUTE ON FUNCTION create_user_session TO authenticated;
