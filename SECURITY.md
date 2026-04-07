# Security Guidelines

## Environment Variables & API Keys

### CRITICAL: Protecting Your Credentials

This application uses several API keys and secrets that **MUST** be kept secure:

1. **Supabase Credentials**
   - `VITE_SUPABASE_URL` - Your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` - Public anon key (safe for frontend)

2. **OpenAI API Key**
   - `OPENAI_API_KEY` - Used in Edge Functions for AI features
   - **NEVER expose this in frontend code**
   - Only use in Supabase Edge Functions

3. **Webhook Secrets**
   - `WEBHOOK_SHARED_SECRET` - For validating incoming webhooks

4. **Twilio Credentials** (if using SMS)
   - `TWILIO_SID` and `TWILIO_TOKEN`
   - Used for SMS notifications

### Setup Instructions

1. **Copy the example file**:
   ```bash
   cp .env.example .env
   ```

2. **Fill in your actual credentials**:
   - Get Supabase credentials from your [Supabase dashboard](https://supabase.com/dashboard)
   - Get OpenAI key from [OpenAI platform](https://platform.openai.com/api-keys)
   - Generate a strong webhook secret: `openssl rand -base64 32`

3. **Verify `.env` is in `.gitignore`**:
   - The `.env` file should NEVER be committed to git
   - Already included in `.gitignore` by default

### If Credentials Are Compromised

If you accidentally exposed your API keys:

1. **OpenAI**:
   - Immediately revoke the key at https://platform.openai.com/api-keys
   - Generate a new key
   - Update your `.env` file and Edge Functions

2. **Supabase**:
   - Reset your Supabase project keys from the dashboard
   - Update all deployed Edge Functions
   - Update your `.env` file

3. **Twilio**:
   - Reset your auth token from Twilio console
   - Update your configuration

### Best Practices

- ✅ Use different API keys for development, staging, and production
- ✅ Rotate keys regularly (every 90 days)
- ✅ Use environment-specific `.env` files (`.env.development`, `.env.production`)
- ✅ Never log API keys or secrets
- ✅ Use Supabase Edge Functions for sensitive operations
- ❌ Never commit `.env` files to git
- ❌ Never share API keys in screenshots or support requests
- ❌ Never hardcode credentials in source code

## Row Level Security (RLS)

### Current Status: No Authentication

⚠️ **WARNING**: This application currently has NO authentication system. All data is publicly accessible.

Before deploying to production:

1. **Implement Authentication**
   - Add Supabase Auth (email/password, OAuth, etc.)
   - Require login to access the system

2. **Enable RLS Policies**
   - Update database policies to check `auth.uid()`
   - Restrict data access to authenticated users only
   - Add organization/team isolation if multi-tenant

3. **Update RLS Policies**:
   ```sql
   -- Example: Restrict orders to authenticated users
   CREATE POLICY "Users can only see their organization's orders"
   ON orders FOR SELECT
   TO authenticated
   USING (
     organization_id = (
       SELECT organization_id FROM users WHERE id = auth.uid()
     )
   );
   ```

## Content Security

### Voice Messages

All voice feedback messages have been sanitized to be professional and workplace-appropriate. The system uses browser Text-to-Speech for audio feedback.

### User Input Validation

- All barcode inputs are sanitized
- CSV/PDF uploads are validated before processing
- SQL injection is prevented by using Supabase's query builder

## Edge Function Security

All Edge Functions should:

1. Validate request origins
2. Check authentication tokens
3. Implement rate limiting
4. Handle errors gracefully
5. Never expose internal errors to clients
6. Log suspicious activity

## Reporting Security Issues

If you discover a security vulnerability, please email security@yourcompany.com instead of using the issue tracker.

## Compliance

Depending on your use case, you may need to comply with:

- GDPR (if handling EU customer data)
- CCPA (if handling California resident data)
- SOC 2 (for enterprise customers)
- PCI DSS (if handling payment information)

Consult with legal counsel to determine your compliance requirements.
