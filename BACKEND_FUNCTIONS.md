# Backend Functions and Automation Guide

Complete guide to automated backend functions, Edge Functions, monitoring, and database management.

## Overview

The application uses Supabase Edge Functions for server-side automation including:
- Monthly usage resets
- Subscription renewals
- Payment retries
- Data cleanup
- System health monitoring
- Error logging
- Background job processing

## Edge Functions

### 1. Monthly Usage Reset

**Function:** `reset-monthly-usage`
**Schedule:** 1st of each month at 00:00 UTC
**Purpose:** Reset monthly usage counters for all organizations

#### What It Does

1. Fetches all active organizations
2. Counts orders created in the current month
3. Archives usage to `usage_history` table
4. Logs reset event in security audit logs
5. Returns summary of resets performed

#### Usage

```bash
# Manual trigger
curl -X POST \
  https://your-project.supabase.co/functions/v1/reset-monthly-usage \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

#### Response

```json
{
  "success": true,
  "message": "Usage reset completed for 50 organizations",
  "results": [
    {
      "organization_id": "uuid",
      "organization_name": "Acme Corp",
      "previous_usage": 450,
      "plan": "Professional",
      "reset_at": "2025-11-01T00:00:00Z"
    }
  ],
  "timestamp": "2025-11-01T00:00:00Z"
}
```

#### Scheduling

Set up with Vercel Cron, GitHub Actions, or cron-job.org:

```yaml
# .github/workflows/monthly-reset.yml
name: Monthly Usage Reset
on:
  schedule:
    - cron: '0 0 1 * *'  # 1st of month at midnight UTC
jobs:
  reset:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Edge Function
        run: |
          curl -X POST \
            ${{ secrets.SUPABASE_URL }}/functions/v1/reset-monthly-usage \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}"
```

### 2. Subscription Renewal

**Function:** `process-subscription-renewals`
**Schedule:** Daily at 02:00 UTC
**Purpose:** Process expiring subscriptions and handle renewals

#### What It Does

1. Finds subscriptions expiring within 24 hours
2. Attempts to renew via Stripe
3. Updates subscription periods
4. Handles failed renewals (marks as past_due)
5. Sends notifications
6. Logs all renewal events

#### Renewal Logic

```
Active Subscription
└─> Period Ending Soon?
    ├─> Yes: Has Stripe Subscription?
    │   ├─> Yes: Renew via Stripe
    │   │   ├─> Success: Extend period
    │   │   └─> Failure: Mark past_due → Retry
    │   └─> No: Is Free Plan?
    │       ├─> Yes: Auto-extend
    │       └─> No: Flag for review
    └─> No: Continue
```

#### Usage

```bash
curl -X POST \
  https://your-project.supabase.co/functions/v1/process-subscription-renewals \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

### 3. Payment Retry Logic

**Function:** `retry-failed-payments`
**Schedule:** Daily at 03:00 UTC
**Purpose:** Retry failed payment attempts with exponential backoff

#### Retry Strategy

| Attempt | Days After | Action |
|---------|------------|--------|
| 1 | 1 day | First retry |
| 2 | 3 days | Second retry |
| 3 | 7 days | Final retry |
| Failed | - | Cancel subscription |

#### What It Does

1. Finds failed payments eligible for retry
2. Attempts payment via Stripe
3. Success: Reactivate subscription
4. Failure: Schedule next retry or cancel
5. Logs all attempts
6. Sends notifications

#### States

- `pending` - Awaiting payment
- `processing` - Payment in progress
- `succeeded` - Payment successful
- `failed` - Payment failed (will retry)
- `cancelled` - Max retries reached

#### Usage

```bash
curl -X POST \
  https://your-project.supabase.co/functions/v1/retry-failed-payments \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

### 4. Data Cleanup

**Function:** `enforce-data-retention`
**Schedule:** Daily at 04:00 UTC
**Purpose:** Delete old data based on plan retention policies

#### What It Deletes

| Plan | Retention | Data Deleted |
|------|-----------|--------------|
| Free | 7 days | Scan logs, item history, API logs |
| Starter | 30 days | Scan logs, item history, API logs |
| Professional | 90 days | Scan logs, item history, API logs |
| Enterprise | Unlimited | Nothing |

#### What It Does

1. Fetches retention policy per organization
2. Calculates cutoff date based on policy
3. Deletes old scan logs
4. Deletes old item history
5. Deletes old API call logs
6. Logs cleanup summary

#### Usage

```bash
curl -X POST \
  https://your-project.supabase.co/functions/v1/enforce-data-retention \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

### 5. System Health Check

**Function:** `system-health-check`
**Schedule:** Every 5 minutes
**Purpose:** Monitor system health and performance

#### Checks Performed

1. **Database** - Connection and query performance
2. **Auth** - Authentication system availability
3. **Storage** - File storage accessibility
4. **Subscriptions** - Active subscription count
5. **Error Rate** - Critical errors in last hour
6. **Background Jobs** - Overdue job count

#### Health Status

- `healthy` - All systems operational
- `degraded` - Some slowdowns detected
- `unhealthy` - Major issues detected
- `error` - System failure

#### Response

```json
{
  "status": "healthy",
  "checks": [
    {
      "name": "database",
      "status": "healthy",
      "responseTime": 45,
      "metadata": {}
    },
    {
      "name": "error_rate",
      "status": "healthy",
      "responseTime": 12,
      "metadata": {
        "criticalErrorsLastHour": 2
      }
    }
  ],
  "timestamp": "2025-11-03T12:00:00Z",
  "totalResponseTime": 150
}
```

#### Usage

```bash
# Check health
curl https://your-project.supabase.co/functions/v1/system-health-check

# Set up monitoring with Better Uptime, Pingdom, etc.
# Monitor URL: https://your-project.supabase.co/functions/v1/system-health-check
# Interval: 5 minutes
# Alert on: 503 status or response time > 5s
```

### 6. Database Backup

**Function:** `backup-database`
**Schedule:** Daily at 01:00 UTC
**Purpose:** Create automated database backups

#### What It Backs Up

All tables with data:
- Organizations and memberships
- Subscriptions and payments
- Orders and items
- Security settings and audit logs
- Usage history
- Error logs

#### Backup Process

1. Export all tables sequentially
2. Create backup metadata
3. Compress data (gzip)
4. Encrypt backup (AES-256)
5. Upload to secure storage
6. Verify backup integrity
7. Clean up old backups (keep last 30 days)

#### Usage

```bash
curl -X POST \
  https://your-project.supabase.co/functions/v1/backup-database \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

## Database Tables

### Supporting Tables

#### usage_history

Stores historical usage data for analytics and billing.

```sql
CREATE TABLE usage_history (
  id uuid PRIMARY KEY,
  org_id uuid REFERENCES organizations,
  period_start timestamptz,
  period_end timestamptz,
  orders_count integer,
  api_calls_count integer,
  storage_bytes bigint,
  plan_id uuid REFERENCES subscription_plans,
  created_at timestamptz
);
```

#### payment_attempts

Tracks payment attempts for retry logic.

```sql
CREATE TABLE payment_attempts (
  id uuid PRIMARY KEY,
  subscription_id uuid REFERENCES organization_subscriptions,
  stripe_payment_intent_id text,
  amount integer,
  currency text,
  status text, -- pending, processing, succeeded, failed, cancelled
  retry_count integer DEFAULT 0,
  max_retries integer DEFAULT 3,
  next_retry_at timestamptz,
  error_message text,
  succeeded_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz
);
```

#### system_health_checks

Records system health check results.

```sql
CREATE TABLE system_health_checks (
  id uuid PRIMARY KEY,
  check_type text,
  status text, -- healthy, degraded, unhealthy, error
  response_time_ms integer,
  error_message text,
  metadata jsonb,
  checked_at timestamptz,
  created_at timestamptz
);
```

#### error_logs

Centralized error tracking.

```sql
CREATE TABLE error_logs (
  id uuid PRIMARY KEY,
  error_type text,
  error_message text,
  error_stack text,
  severity text, -- low, medium, high, critical
  source text,
  user_id uuid REFERENCES auth.users,
  org_id uuid REFERENCES organizations,
  metadata jsonb,
  resolved boolean DEFAULT false,
  resolved_at timestamptz,
  created_at timestamptz
);
```

#### background_jobs

Job queue for async processing.

```sql
CREATE TABLE background_jobs (
  id uuid PRIMARY KEY,
  job_type text,
  status text, -- pending, running, completed, failed, cancelled
  priority integer DEFAULT 0,
  payload jsonb,
  result jsonb,
  error_message text,
  attempts integer DEFAULT 0,
  max_attempts integer DEFAULT 3,
  scheduled_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz
);
```

## Database Functions

### Error Logging

```sql
-- Log an error
SELECT log_error(
  'database_error',           -- error_type
  'Connection timeout',       -- error_message
  'Stack trace...',          -- error_stack
  'high',                    -- severity
  'user-api',                -- source
  auth.uid(),                -- user_id
  org_id,                    -- org_id
  '{"query": "SELECT..."}'   -- metadata
);
```

### Health Checks

```sql
-- Record health check
SELECT record_health_check(
  'database',                    -- check_type
  'healthy',                     -- status
  45,                           -- response_time_ms
  NULL,                         -- error_message
  '{"connection_pool": 10}'     -- metadata
);
```

### Background Jobs

```sql
-- Enqueue a job
SELECT enqueue_job(
  'send_email',                 -- job_type
  '{"to": "user@example.com"}', -- payload
  5,                            -- priority
  now()                         -- scheduled_at
);

-- Get next pending job
SELECT * FROM get_next_pending_job('send_email');

-- Mark job as completed
SELECT complete_job(job_id, '{"sent": true}');

-- Mark job as failed
SELECT fail_job(job_id, 'SMTP connection failed');
```

## Cron Schedules

Recommended cron schedule for all functions:

```yaml
# Monthly Usage Reset - 1st of month at midnight
0 0 1 * * /usr/bin/curl -X POST $SUPABASE_URL/functions/v1/reset-monthly-usage

# Daily Subscription Renewals - 2 AM daily
0 2 * * * /usr/bin/curl -X POST $SUPABASE_URL/functions/v1/process-subscription-renewals

# Daily Payment Retries - 3 AM daily
0 3 * * * /usr/bin/curl -X POST $SUPABASE_URL/functions/v1/retry-failed-payments

# Daily Data Cleanup - 4 AM daily
0 4 * * * /usr/bin/curl -X POST $SUPABASE_URL/functions/v1/enforce-data-retention

# Daily Backup - 1 AM daily
0 1 * * * /usr/bin/curl -X POST $SUPABASE_URL/functions/v1/backup-database

# Health Check - Every 5 minutes
*/5 * * * * /usr/bin/curl $SUPABASE_URL/functions/v1/system-health-check
```

## Monitoring and Alerting

### Metrics to Track

1. **System Health**
   - Response times
   - Error rates
   - Uptime percentage

2. **Usage Metrics**
   - Active subscriptions
   - Monthly orders processed
   - API call volume

3. **Business Metrics**
   - Revenue (MRR)
   - Churn rate
   - Failed payments

4. **Performance Metrics**
   - Database query times
   - Edge Function execution time
   - Job queue backlog

### Alert Configuration

#### Critical Alerts (PagerDuty/Opsgenie)

- System health check fails
- Database connection errors
- Critical error rate > 10/hour
- Payment processing failures
- Backup failures

#### Warning Alerts (Email/Slack)

- Response time degradation (>1s)
- Error rate increase (>5/hour)
- Job queue backlog (>50 jobs)
- Storage approaching limit
- Failed payment retries

### Monitoring Tools

**Recommended Stack:**
- **Better Uptime** - Uptime monitoring
- **Sentry** - Error tracking and performance
- **Datadog** - Infrastructure monitoring
- **LogRocket** - Session replay and debugging

## Error Handling

### Error Logging Best Practices

```typescript
try {
  // Your code
} catch (error: any) {
  // Log error to database
  await supabase.rpc('log_error', {
    p_error_type: 'api_error',
    p_error_message: error.message,
    p_error_stack: error.stack,
    p_severity: 'high',
    p_source: 'edge-function-name',
    p_metadata: { context: 'additional info' }
  });

  // Return error response
  return new Response(
    JSON.stringify({ error: 'An error occurred' }),
    { status: 500 }
  );
}
```

### Viewing Errors

```sql
-- Recent critical errors
SELECT * FROM error_logs
WHERE severity = 'critical'
  AND created_at >= now() - interval '24 hours'
ORDER BY created_at DESC;

-- Unresolved errors by type
SELECT error_type, COUNT(*)
FROM error_logs
WHERE resolved = false
GROUP BY error_type
ORDER BY COUNT(*) DESC;

-- Error rate by hour
SELECT
  date_trunc('hour', created_at) as hour,
  COUNT(*) as error_count,
  severity
FROM error_logs
WHERE created_at >= now() - interval '7 days'
GROUP BY hour, severity
ORDER BY hour DESC;
```

## Backup and Restore

### Manual Backup

```bash
# Trigger backup
curl -X POST \
  https://your-project.supabase.co/functions/v1/backup-database \
  -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
  -o backup-$(date +%Y%m%d).json
```

### Restore Process

1. **Review Backup**
   ```bash
   # Check backup contents
   jq '.backup_info' backup.json
   ```

2. **Prepare Database**
   ```sql
   -- Clear existing data (CAUTION!)
   TRUNCATE TABLE orders CASCADE;
   TRUNCATE TABLE items CASCADE;
   -- etc...
   ```

3. **Restore Data**
   ```bash
   # Use pg_restore or custom script
   node scripts/restore-backup.js backup.json
   ```

4. **Verify Restoration**
   ```sql
   -- Check record counts
   SELECT COUNT(*) FROM orders;
   SELECT COUNT(*) FROM items;
   ```

### Backup Retention

- **Daily backups**: 30 days
- **Weekly backups**: 90 days
- **Monthly backups**: 1 year
- **Annual backups**: Permanent

## Performance Optimization

### Database Indexing

All tables have proper indexes for:
- Foreign keys
- Frequently queried columns
- Time-range queries (`created_at`, `updated_at`)
- Status filters

### Query Optimization

```sql
-- Bad: Full table scan
SELECT * FROM orders WHERE status = 'pending';

-- Good: Uses index
SELECT * FROM orders
WHERE status = 'pending'
  AND created_at >= now() - interval '7 days'
LIMIT 100;
```

### Edge Function Performance

- Use connection pooling
- Cache frequently accessed data
- Batch database operations
- Use `head: true` for count queries
- Limit result sets

## Troubleshooting

### Edge Function Not Running

1. Check function logs in Supabase Dashboard
2. Verify environment variables set
3. Test with manual curl request
4. Check cron job configuration

### Database Performance Issues

```sql
-- Check slow queries
SELECT * FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 10;

-- Check table sizes
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename))
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

### Failed Payments Not Retrying

1. Check `payment_attempts` table
2. Verify `next_retry_at` is set correctly
3. Check Edge Function logs
4. Verify Stripe integration

## Best Practices

1. **Always use service role key** for Edge Functions
2. **Log all critical operations** to audit logs
3. **Set up monitoring** before going to production
4. **Test backup restoration** regularly
5. **Monitor error rates** and set up alerts
6. **Use background jobs** for long-running tasks
7. **Implement circuit breakers** for external APIs
8. **Version your Edge Functions** for rollback capability

## Security Considerations

- Never expose service role key in client
- Use RLS on all tables
- Encrypt backups before storage
- Rotate API keys regularly
- Implement rate limiting
- Log security events
- Regular security audits

## Future Enhancements

- [ ] Implement distributed tracing
- [ ] Add Prometheus metrics export
- [ ] Build admin dashboard for monitoring
- [ ] Implement automated rollback
- [ ] Add A/B testing framework
- [ ] Build data analytics pipeline
- [ ] Implement CDC (Change Data Capture)
- [ ] Add GraphQL subscriptions for real-time monitoring
