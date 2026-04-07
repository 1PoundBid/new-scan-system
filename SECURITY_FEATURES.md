# Security Features and Authentication Guide

Complete guide to authentication and security features.

## Overview

The application now includes comprehensive security features:

1. **Password Reset** - Self-service password recovery
2. **Two-Factor Authentication (2FA)** - TOTP-based MFA
3. **Session Management** - Track and control active sessions
4. **Email Verification** - Verify user email addresses
5. **Social Login** - Google and Microsoft OAuth
6. **Organization Security Settings** - Org-level security policies
7. **API Key Management** - Secure API keys for integrations
8. **IP Whitelisting** - Enterprise-level access control
9. **Security Audit Logs** - Comprehensive event tracking

## Password Reset

### User Flow

**Request Reset:**
- Navigate to `/forgot-password`
- Enter email address
- Check email for reset link

**Reset Password:**
- Click link from email
- Redirected to `/reset-password`
- Enter new password (must meet requirements)
- Redirected to login

### Password Requirements

- Minimum 8 characters (configurable)
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- Optional special characters

### Components

- `src/pages/ForgotPassword.tsx` - Request reset
- `src/pages/ResetPassword.tsx` - Reset form

## Two-Factor Authentication

### Setup

Supabase provides built-in 2FA support. Organization can enforce it for all members.

### Enable Organization-Wide 2FA

```typescript
await supabase
  .from('organization_security_settings')
  .update({ require_2fa: true })
  .eq('org_id', organizationId);
```

### User Enrollment

When `require_2FA` is enabled, users must:
1. Set up authenticator app
2. Scan QR code
3. Enter verification code
4. Save backup codes

## Session Management

View and control all active sessions across devices.

### Features

- List all active sessions
- Show device type, browser, OS
- Display IP address and location
- Track last activity
- Revoke individual sessions

### Component

```tsx
<SessionManagement />
```

Located at: `src/components/SessionManagement.tsx`

### Database

```sql
user_sessions table tracks:
- Device information
- Browser and OS
- IP address
- Last activity timestamp
- Session expiration
```

## Email Verification

### Enable for Organization

```typescript
await supabase
  .from('organization_security_settings')
  .update({ require_email_verification: true })
  .eq('org_id', organizationId);
```

### Flow

1. User signs up
2. Verification email sent automatically
3. User clicks link
4. Email verified
5. Access granted

## Social Login

### Supported Providers

- **Google** - OAuth 2.0
- **Microsoft** - Azure AD OAuth

### Enable for Organization

```tsx
<SecuritySettings />
```

Toggle "Allow Social Login" in security settings.

### Supabase Configuration

1. Go to Supabase Dashboard > Authentication > Providers
2. Enable Google and/or Microsoft
3. Configure client IDs and secrets
4. Add authorized redirect URLs

## Organization Security Settings

Comprehensive security policies configurable at the organization level.

### Settings Categories

**Authentication**
- Require 2FA
- Require email verification
- Allow social login
- Allowed email domains

**Session Management**
- Session timeout (minutes)

**Password Policy**
- Minimum length
- Require uppercase
- Require lowercase
- Require numbers
- Require special characters

**Login Protection**
- Max login attempts
- Lockout duration

**Access Control**
- IP whitelisting (Enterprise)

### Component

```tsx
<SecuritySettings />
```

Located at: `src/components/SecuritySettings.tsx`

### Access

Only organization **owners** can modify security settings.

## API Key Management

Secure API keys for external integrations.

### Features

- Generate secure API keys
- View active keys
- Track last usage
- Revoke keys
- Key format: `sk_XyZ123...`

### Permissions

Only organization **admins** and **owners** can manage API keys.

### Key Generation

```typescript
// Generate key (shown only once)
const { data: apiKey } = await supabase.rpc('generate_api_key');

// Hash for secure storage
const { data: keyHash } = await supabase.rpc('hash_api_key', {
  api_key: apiKey
});

// Store in database
await supabase.from('api_keys').insert({
  org_id: organizationId,
  name: 'Production API',
  key_hash: keyHash,
  key_prefix: apiKey.substring(0, 12)
});
```

### Component

```tsx
<ApiKeyManagement />
```

Located at: `src/components/ApiKeyManagement.tsx`

## IP Whitelisting

Enterprise feature for restricting access by IP address.

### Enable

```typescript
await supabase
  .from('organization_security_settings')
  .update({ ip_whitelist_enabled: true })
  .eq('org_id', organizationId);
```

### Add IPs

```typescript
// Single IP
await supabase.from('ip_whitelist').insert({
  org_id: organizationId,
  ip_address: '192.168.1.100',
  description: 'Office IP'
});

// IP Range (CIDR)
await supabase.from('ip_whitelist').insert({
  org_id: organizationId,
  ip_address: '192.168.1.1',
  ip_range: '192.168.1.0/24',
  description: 'Office network'
});
```

### Check Access

```typescript
const allowed = await supabase.rpc('check_ip_whitelist', {
  org_uuid: organizationId,
  client_ip: userIp
});
```

## Security Audit Logs

Track all security events.

### Event Types

- `login_success` / `login_failure`
- `password_reset`
- `session_created` / `session_revoked`
- `api_key_created` / `api_key_revoked`
- `security_settings_changed`
- `2fa_enabled` / `2fa_disabled`
- `ip_blocked`

### Severity Levels

- `info` - Normal operations
- `warning` - Suspicious activity
- `critical` - Security violations

### Log Event

```typescript
await supabase.rpc('log_security_event', {
  p_org_id: organizationId,
  p_user_id: userId,
  p_event_type: 'login_success',
  p_event_data: { method: 'password' },
  p_ip_address: ipAddress,
  p_user_agent: navigator.userAgent,
  p_severity: 'info'
});
```

### View Logs

```typescript
const { data } = await supabase
  .from('security_audit_logs')
  .select('*')
  .eq('org_id', organizationId)
  .order('created_at', { ascending: false })
  .limit(100);
```

## Database Schema

### Tables Created

- `user_sessions` - Active session tracking
- `api_keys` - API key management
- `organization_security_settings` - Org security config
- `ip_whitelist` - IP access control
- `security_audit_logs` - Event logging

### Database Functions

- `create_user_session()` - Create tracked session
- `cleanup_expired_sessions()` - Remove old sessions
- `generate_api_key()` - Generate secure key
- `hash_api_key()` - Hash key for storage
- `check_ip_whitelist()` - Validate IP access
- `log_security_event()` - Log security event

## Migration File

All security features are in:
```
supabase/migrations/20251103190000_create_security_features.sql
```

## Best Practices

### Password Policy
- Use 12+ characters for sensitive accounts
- Rotate passwords every 90 days
- Enforce 2FA for admins

### Session Management
- 2-4 hour timeout for sensitive ops
- 24 hour maximum session lifetime
- Invalidate on password change

### API Keys
- Rotate every 90 days
- Different keys per environment
- Never commit to git
- Monitor usage patterns

### IP Whitelisting
- Enterprise customers only
- Include VPN ranges
- Document all IPs
- Review quarterly

### Audit Logs
- Log all auth events
- Alert on critical events
- Retain 1 year minimum
- Monthly reviews

## Testing Security Features

### Test Password Reset
1. Go to `/forgot-password`
2. Enter email
3. Check inbox for email
4. Click link
5. Reset password
6. Login with new password

### Test Session Management
1. Login from multiple devices
2. View sessions in settings
3. Revoke one session
4. Verify logged out on that device

### Test API Keys
1. Go to API Key Management
2. Create new key
3. Copy key (shown once)
4. View in list with prefix
5. Revoke key
6. Verify no longer works

### Test IP Whitelisting
1. Enable in security settings
2. Add your current IP
3. Try accessing from different IP
4. Should be blocked

## Troubleshooting

**Password reset email not received:**
- Check spam folder
- Verify email config in Supabase
- Check rate limits

**Session expired frequently:**
- Check session timeout setting
- Verify activity tracking works
- Check browser cookies

**IP whitelist blocking users:**
- Verify user's IP address
- Check CIDR range config
- Add emergency access IPs

## Future Enhancements

- WebAuthn/Passkeys
- Biometric authentication
- Risk-based authentication
- Geolocation access control
- Device fingerprinting
- Threat detection
- Security dashboard
- SIEM integration
- Compliance reports (SOC 2, GDPR)

## Components Summary

| Component | File | Purpose |
|-----------|------|---------|
| ForgotPassword | `src/pages/ForgotPassword.tsx` | Request password reset |
| ResetPassword | `src/pages/ResetPassword.tsx` | Reset password form |
| SecuritySettings | `src/components/SecuritySettings.tsx` | Org security config |
| ApiKeyManagement | `src/components/ApiKeyManagement.tsx` | API key CRUD |
| SessionManagement | `src/components/SessionManagement.tsx` | View/revoke sessions |

## Routes Added

- `/forgot-password` - Password reset request
- `/reset-password` - Password reset form

Both routes are publicly accessible (no authentication required).
