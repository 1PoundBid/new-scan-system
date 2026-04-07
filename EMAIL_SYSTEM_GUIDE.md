# Email and Notification System Guide

This guide covers the complete email and notification system implementation for your SaaS platform.

## Overview

The email system is built with:
- **Resend** - Modern, developer-friendly email API
- **Supabase** - Database for email preferences, logs, and queue
- **Edge Functions** - Serverless functions for email processing
- **React Components** - User interfaces for managing preferences

## Features Implemented

### 1. Email Infrastructure
- ✅ Email queue system with priority and scheduling
- ✅ Email template management with versioning
- ✅ Email delivery tracking (sent, delivered, opened, clicked)
- ✅ User email preferences with granular controls
- ✅ Automated retry logic for failed deliveries

### 2. Transactional Emails
- ✅ Welcome email sequence for new users
- ✅ Team invitation emails
- ✅ Payment receipt emails
- ✅ Trial expiration reminders (7-day and 3-day)
- ✅ Usage limit alerts
- ✅ Security alerts (always sent)

### 3. Marketing Emails
- ✅ Broadcast announcements to teams
- ✅ Weekly digest emails
- ✅ Product update notifications

### 4. User Experience
- ✅ Email preference management UI
- ✅ Broadcast email composer for admins
- ✅ Email analytics dashboard

## Setup Instructions

### Step 1: Get Resend API Key

1. Sign up at [resend.com](https://resend.com)
2. Verify your domain (or use their test domain for development)
3. Create an API key from the dashboard
4. Add to your environment variables:

```env
RESEND_API_KEY=re_xxxxxxxxxxxxx
DEFAULT_FROM_EMAIL=noreply@yourdomain.com
DEFAULT_FROM_NAME=Whatnot Scanner
APP_URL=https://yourdomain.com
```

### Step 2: Configure Scheduled Functions

Set up cron jobs to process emails and send reminders:

#### Process Email Queue (Every 1 minute)
```bash
# Using Supabase CLI or dashboard
supabase functions schedule process-email-queue \
  --schedule "*/1 * * * *"
```

#### Send Trial Reminders (Daily at 9 AM)
```bash
supabase functions schedule send-trial-reminders \
  --schedule "0 9 * * *"
```

### Step 3: Database Migration

The email system database tables are already created via the migration:
- `user_email_preferences` - User email opt-in/opt-out settings
- `email_templates` - Template storage with versioning
- `email_logs` - Delivery tracking and analytics
- `email_queue` - Pending emails with scheduling
- `broadcast_emails` - Broadcast announcements

### Step 4: Configure Stripe Webhook

The payment receipt emails are automatically triggered by Stripe webhooks. Ensure your Stripe webhook includes:
- `invoice.paid` event
- Points to: `https://your-project.supabase.co/functions/v1/stripe-webhook`

## Email Templates

### Available Templates

1. **welcome** - New user welcome email
   - Subject: "Welcome to Whatnot Scanner! 🎉"
   - Variables: `user_name`, `dashboard_url`, `docs_url`, `video_url`, `support_url`

2. **team_invitation** - Team member invitation
   - Subject: "You've been invited to join {{org_name}}"
   - Variables: `inviter_name`, `org_name`, `role`, `invitation_url`

3. **payment_receipt** - Payment confirmation
   - Subject: "Payment Receipt for {{plan_name}} - {{amount}}"
   - Variables: `invoice_number`, `payment_date`, `plan_name`, `billing_period`, `amount`, `next_billing_date`

4. **trial_expiring** - Trial expiration warning
   - Subject: "Your trial ends in {{days_left}} days"
   - Variables: `user_name`, `days_left`, `trial_end_date`, `orders_scanned`, `items_tracked`, `boxes_created`

5. **usage_alert** - Usage limit notification
   - Subject: "You've used {{usage_percent}}% of your monthly limit"
   - Variables: `user_name`, `usage_percent`, `plan_name`, `current_usage`, `plan_limit`, `metric_name`

6. **broadcast_announcement** - Custom announcements
   - Subject: Custom (set by admin)
   - Variables: `body_html` (custom HTML content)

## Using the Email System

### Send a Welcome Email

```typescript
import { supabase } from './lib/supabase';

// Automatically triggered on signup in AuthContext
// Or manually:
await supabase.functions.invoke('send-welcome-email', {
  body: {
    user_id: user.id,
    email: user.email,
    name: user.user_metadata?.name,
  },
});
```

### Send a Team Invitation

```typescript
await supabase.functions.invoke('send-team-invitation', {
  body: {
    invitation_id: invitation.id,
  },
});
```

### Queue a Custom Email

```typescript
const { data, error } = await supabase.rpc('queue_email', {
  p_user_id: user.id,
  p_org_id: organization.id,
  p_template_name: 'welcome',
  p_to_email: user.email,
  p_template_data: { user_name: 'John', dashboard_url: 'https://...' },
  p_scheduled_for: new Date().toISOString(),
  p_priority: 1, // 1-5, 1 is highest priority
});
```

### Send a Broadcast

```typescript
// 1. Create broadcast in UI or via API
const { data: broadcast } = await supabase
  .from('broadcast_emails')
  .insert({
    org_id: currentOrg.id,
    subject: 'New Feature Announcement',
    body_html: '<h1>Check out our new feature!</h1>',
    body_text: 'Check out our new feature!',
    status: 'draft',
  })
  .select()
  .single();

// 2. Send the broadcast
await supabase.functions.invoke('send-broadcast-email', {
  body: { broadcast_id: broadcast.id },
});
```

## User Interface Components

### Email Preferences Component

Add to your settings page:

```tsx
import { EmailPreferences } from './components/EmailPreferences';

function SettingsPage() {
  return (
    <div>
      <EmailPreferences />
    </div>
  );
}
```

### Broadcast Email Manager

Add to your admin dashboard:

```tsx
import { BroadcastEmailManager } from './components/BroadcastEmailManager';

function AdminDashboard() {
  return (
    <div>
      <BroadcastEmailManager />
    </div>
  );
}
```

## Email Preference Types

Users can control these email types:

| Preference | Default | Can Disable | Description |
|------------|---------|-------------|-------------|
| Marketing Emails | Off | ✅ | Promotional content |
| Product Updates | On | ✅ | New features |
| Security Alerts | On | ❌ | Security notifications |
| Team Invitations | On | ✅ | Team invites |
| Payment Receipts | On | ✅ | Billing receipts |
| Usage Alerts | On | ✅ | Usage warnings |
| Weekly Digest | Off | ✅ | Activity summary |
| Broadcast Announcements | On | ✅ | Team announcements |

**Note**: Security alerts cannot be disabled for compliance and security reasons.

## Email Analytics

Track email performance in the database:

```sql
-- Email delivery rates
SELECT
  template_name,
  COUNT(*) as total,
  COUNT(*) FILTER (WHERE status = 'delivered') as delivered,
  COUNT(*) FILTER (WHERE status = 'opened') as opened,
  COUNT(*) FILTER (WHERE status = 'clicked') as clicked
FROM email_logs
WHERE created_at > NOW() - INTERVAL '30 days'
GROUP BY template_name;

-- Broadcast performance
SELECT
  id,
  subject,
  total_recipients,
  sent_count,
  opened_count,
  clicked_count,
  ROUND((opened_count::float / NULLIF(sent_count, 0) * 100), 2) as open_rate,
  ROUND((clicked_count::float / NULLIF(sent_count, 0) * 100), 2) as click_rate
FROM broadcast_emails
WHERE status = 'sent'
ORDER BY created_at DESC;
```

## Troubleshooting

### Emails not sending

1. Check Resend API key is configured correctly
2. Verify email queue has pending items: `SELECT * FROM email_queue WHERE status = 'pending'`
3. Check for errors: `SELECT * FROM email_queue WHERE status = 'failed'`
4. Manually trigger processing: Call `process-email-queue` edge function

### User not receiving emails

1. Check user's email preferences: `SELECT * FROM user_email_preferences WHERE user_id = '...'`
2. Verify email was queued: `SELECT * FROM email_logs WHERE user_id = '...' ORDER BY created_at DESC`
3. Check spam folder
4. Verify Resend domain is properly configured

### Failed deliveries

Check error messages:
```sql
SELECT
  to_email,
  template_name,
  error_message,
  created_at
FROM email_logs
WHERE status = 'failed'
ORDER BY created_at DESC
LIMIT 10;
```

## Best Practices

### 1. Respect User Preferences
Always check preferences before queuing emails. The `queue_email` function automatically respects user preferences.

### 2. Use Appropriate Priority
- Priority 1: Critical (security alerts, password resets)
- Priority 2: Important (trial expiring, payment failed)
- Priority 3: Normal (receipts, notifications)
- Priority 4: Low (marketing, digests)
- Priority 5: Bulk (newsletters)

### 3. Schedule Appropriately
- Transactional: Send immediately
- Marketing: Schedule during business hours
- Digests: Schedule for specific times (e.g., Monday 9 AM)

### 4. Monitor Delivery
- Track open and click rates
- Remove inactive subscribers
- Handle bounces and complaints
- Monitor sender reputation

### 5. Test Templates
Always test email templates before sending to large audiences:

```typescript
// Send test email
await supabase.rpc('queue_email', {
  p_user_id: null,
  p_org_id: null,
  p_template_name: 'broadcast_announcement',
  p_to_email: 'test@youremail.com',
  p_template_data: { body_html: '<h1>Test</h1>' },
  p_scheduled_for: new Date().toISOString(),
  p_priority: 1,
});
```

## Security Considerations

1. **Email Content**: Never include sensitive data in email bodies
2. **Unsubscribe Links**: Always include preference management links
3. **Rate Limiting**: Process emails in batches to avoid overwhelming Resend
4. **Authentication**: Always verify user permissions before sending broadcasts
5. **Data Retention**: Email logs are retained for 90 days (configure as needed)

## Cost Estimation

### Resend Pricing (as of 2024)
- **Free**: 3,000 emails/month, 100 emails/day
- **Pro**: $20/month - 50,000 emails/month
- **Enterprise**: Custom pricing

### Expected Usage
- New user signups: 1 email per user
- Team invitations: 1 email per invitation
- Payment receipts: 1 email per payment
- Trial reminders: 2 emails per trial user
- Weekly digests: 4 emails per user per month
- Broadcasts: Variable

**Example**: 100 users, 10 new signups/month, 5 payments/month
- Welcome: 10 emails
- Receipts: 5 emails
- Digests: 400 emails (if enabled)
- **Total**: ~415 emails/month (within free tier)

## Support

For issues or questions about the email system:
1. Check the troubleshooting section above
2. Review Resend dashboard for delivery issues
3. Check Supabase logs for function errors
4. Review email_logs table for detailed tracking

## Next Steps

1. ✅ Set up Resend account and verify domain
2. ✅ Configure environment variables
3. ✅ Set up scheduled functions
4. ✅ Test email delivery
5. ✅ Monitor analytics and delivery rates
6. ✅ Adjust templates based on user feedback
7. ✅ Configure alerts for failed deliveries
