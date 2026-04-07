# Usage Limits and Enforcement Guide

This guide explains the comprehensive usage limits and enforcement system implemented in the application.

## Overview

The system enforces subscription limits across multiple dimensions:
- **Order Processing Limits** - Monthly order processing quotas
- **User Seat Limits** - Team member restrictions
- **API Rate Limiting** - Daily API call quotas
- **Data Retention** - Automatic cleanup of old data
- **Storage Quotas** - Database usage tracking

## Database Functions

### `check_order_limit(org_uuid)`

Checks if an organization can create more orders this month.

**Returns:**
```json
{
  "allowed": true,
  "current_usage": 45,
  "limit": 500,
  "unlimited": false,
  "percentage": 9.0,
  "warning_level": "ok"
}
```

**Warning Levels:**
- `none` - Unlimited plan
- `ok` - Under 80% usage
- `warning` - 80-89% usage (yellow warning)
- `critical` - 90-99% usage (orange warning)
- `exceeded` - 100%+ usage (red block)

### `check_user_seat_limit(org_uuid)`

Checks if an organization can add more team members.

**Returns:** Same format as `check_order_limit`

### `increment_api_call_count(org_uuid, endpoint_name)`

Tracks and limits API calls per day.

**Returns:** Same format with daily limit tracking

### `enforce_data_retention()`

Automatically deletes old data based on plan retention limits.

**Deletes:**
- Old scan logs
- Old item history
- Old API call logs
- Other time-series data

**Returns:**
```json
{
  "status": "success",
  "message": "Data retention enforced",
  "timestamp": "2025-11-03T12:00:00Z"
}
```

### `calculate_storage_usage(org_uuid)`

Calculates current storage usage for an organization.

**Returns:**
```json
{
  "orders": 450,
  "items": 1250,
  "scans": 3500,
  "total_records": 5200,
  "estimated_size_mb": 5.2
}
```

## React Hooks

### `useUsageLimits()`

Main hook for accessing all usage limits.

```typescript
const { orders, users, api_calls, loading, error, refresh } = useUsageLimits();
```

**Returns:**
- `orders` - Order limit status
- `users` - User seat limit status
- `api_calls` - API rate limit status
- `loading` - Loading state
- `error` - Error message if any
- `refresh` - Function to manually refresh limits

### `useOrderLimitCheck()`

Check order limits before performing actions.

```typescript
const { checkLimit, checking } = useOrderLimitCheck();

const limit = await checkLimit();
if (!limit.allowed) {
  // Show upgrade prompt
}
```

### `useUserSeatLimitCheck()`

Check user seat limits before inviting team members.

```typescript
const { checkLimit, checking } = useUserSeatLimitCheck();

const limit = await checkLimit();
if (!limit.allowed) {
  // Block invitation, show upgrade
}
```

### `useApiRateLimit()`

Track API calls for rate limiting.

```typescript
const { incrementApiCall } = useApiRateLimit();

const result = await incrementApiCall('my-endpoint');
if (!result.allowed) {
  // Rate limit exceeded
}
```

## Components

### `UsageLimitWarning`

Shows warnings when approaching or exceeding limits.

```tsx
<UsageLimitWarning
  limit={orderLimit}
  limitType="orders"
  onUpgrade={() => navigate('/subscription')}
  onDismiss={() => setDismissed(true)}
  showDismiss={true}
/>
```

**Props:**
- `limit` - UsageLimit object
- `limitType` - 'orders' | 'users' | 'api_calls'
- `onUpgrade` - Callback for upgrade button
- `onDismiss` - Callback when dismissed
- `showDismiss` - Show/hide dismiss button

### `UpgradePromptModal`

Modal shown when limits are exceeded with hard blocks.

```tsx
<UpgradePromptModal
  isOpen={showModal}
  onClose={() => setShowModal(false)}
  limit={orderLimit}
  limitType="orders"
  onUpgrade={() => navigate('/subscription')}
/>
```

## Plan Limits

### Free Plan
- Orders: 50/month
- Users: 1
- Data Retention: 7 days
- API Calls: 100/day

### Starter Plan (£29/month)
- Orders: 500/month
- Users: 3
- Data Retention: 30 days
- API Calls: 1,000/day

### Professional Plan (£99/month)
- Orders: 5,000/month
- Users: 10
- Data Retention: 90 days
- API Calls: 10,000/day

### Enterprise Plan (£299/month)
- Orders: Unlimited (-1)
- Users: Unlimited (-1)
- Data Retention: Unlimited (-1)
- API Calls: Unlimited (-1)

## Implementation Examples

### Blocking Order Uploads

```typescript
// In UploadOrders component
const { checkLimit } = useOrderLimitCheck();

const handleUpload = async (orders: Order[]) => {
  // Check current limit
  const limitCheck = await checkLimit();

  if (!limitCheck.allowed) {
    setError('Order limit reached. Please upgrade.');
    setShowUpgradePrompt(true);
    return;
  }

  // Check if upload would exceed limit
  const projectedTotal = limitCheck.current_usage + orders.length;
  if (!limitCheck.unlimited && projectedTotal > limitCheck.limit) {
    setError(`This upload would exceed your limit.`);
    setShowUpgradePrompt(true);
    return;
  }

  // Proceed with upload
  await uploadOrders(orders);
};
```

### Blocking User Invitations

```typescript
// In Team Management component
const { checkLimit } = useUserSeatLimitCheck();

const handleInvite = async (email: string) => {
  const limitCheck = await checkLimit();

  if (!limitCheck.allowed) {
    setError('User seat limit reached. Please upgrade.');
    setShowUpgradeModal(true);
    return;
  }

  // Send invitation
  await inviteUser(email);
};
```

### API Rate Limiting

```typescript
// In API call wrapper
const { incrementApiCall } = useApiRateLimit();

const callExternalAPI = async (endpoint: string) => {
  const rateCheck = await incrementApiCall(endpoint);

  if (!rateCheck.allowed) {
    throw new Error('API rate limit exceeded. Try again tomorrow.');
  }

  // Make API call
  return await fetch(externalAPI);
};
```

### Showing Usage Warnings

```typescript
// In Dashboard or any component
const { orders, users } = useUsageLimits();

return (
  <div>
    {orders && orders.warning_level !== 'ok' && (
      <UsageLimitWarning
        limit={orders}
        limitType="orders"
        onUpgrade={() => navigate('/subscription')}
      />
    )}

    {users && users.warning_level === 'exceeded' && (
      <UpgradePromptModal
        isOpen={true}
        onClose={() => {}}
        limit={users}
        limitType="users"
        onUpgrade={() => navigate('/subscription')}
      />
    )}
  </div>
);
```

## Data Retention Enforcement

### Automatic Cleanup

Set up a cron job to run the data retention enforcement:

```bash
# Using GitHub Actions, Vercel Cron, or any cron service
# Call the Edge Function daily
curl -X POST \
  https://your-project.supabase.co/functions/v1/enforce-data-retention \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

### Manual Trigger

```typescript
// Trigger from admin panel
const enforceRetention = async () => {
  const response = await fetch(
    `${supabaseUrl}/functions/v1/enforce-data-retention`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${serviceRoleKey}`,
      },
    }
  );

  const result = await response.json();
  console.log('Retention enforced:', result);
};
```

## Storage Tracking

### Calculate Current Usage

```typescript
const calculateUsage = async (orgId: string) => {
  const { data, error } = await supabase
    .rpc('calculate_storage_usage', { org_uuid: orgId });

  console.log('Storage usage:', data);
  // {
  //   orders: 450,
  //   items: 1250,
  //   scans: 3500,
  //   total_records: 5200,
  //   estimated_size_mb: 5.2
  // }
};
```

## Testing

### Test Order Limits

1. Create organization with Free plan
2. Upload 40 orders (should succeed)
3. Upload 15 more orders (should show warning at 50, block after)
4. Verify warning appears at 40 orders (80%)
5. Verify error appears at 50 orders (100%)

### Test User Seats

1. Create organization with Starter plan (3 users)
2. Add 2 team members (should succeed)
3. Try to add 3rd member (should show warning)
4. Try to add 4th member (should block)

### Test API Rate Limits

1. Make 80 API calls (should succeed)
2. Make 10 more (should show warning at 90)
3. Make 11 more (should block at 101)

### Test Data Retention

1. Create old scan logs (8 days old on Free plan)
2. Run enforce_data_retention()
3. Verify logs older than 7 days are deleted
4. Verify recent logs remain

## Monitoring

### View Organization Limits

```sql
SELECT * FROM organization_limits WHERE org_id = 'your-org-id';
```

### View API Call Logs

```sql
SELECT * FROM api_call_logs
WHERE org_id = 'your-org-id'
ORDER BY call_date DESC
LIMIT 10;
```

### View Storage Usage

```sql
SELECT * FROM storage_usage WHERE org_id = 'your-org-id';
```

## Best Practices

1. **Check Limits Early** - Check limits before starting expensive operations
2. **Show Warnings** - Display warnings at 80% to encourage upgrades
3. **Soft Blocks** - Allow viewing data even when limit is reached
4. **Hard Blocks** - Prevent creation of new data when limit exceeded
5. **Clear Messaging** - Explain why action is blocked and how to resolve
6. **Easy Upgrade Path** - One-click upgrade from any limit warning
7. **Cache Limits** - Refresh limits periodically, not on every action
8. **Log Everything** - Track limit checks for analytics and debugging

## Troubleshooting

### Limits Not Updating

```typescript
// Manually refresh limits
const { refresh } = useUsageLimits();
await refresh();
```

### False Positives

Check if organization has active subscription:

```sql
SELECT * FROM organization_subscriptions
WHERE org_id = 'your-org-id' AND status = 'active';
```

### Data Not Being Cleaned

- Check if `enforce_data_retention()` function exists
- Verify cron job is running
- Check function logs for errors
- Manually trigger function to test

## Future Enhancements

- [ ] Email notifications before hitting limits
- [ ] Slack/Discord integration for limit warnings
- [ ] Automatic plan upgrade suggestions based on usage patterns
- [ ] Usage prediction and forecasting
- [ ] Custom limit overrides for special customers
- [ ] Temporary limit increases for special events
- [ ] Usage analytics dashboard for admins
- [ ] Bulk operations with progressive limit checking
