# Analytics and Reporting System Guide

This guide covers the comprehensive analytics and reporting system for your SaaS platform.

## Overview

The analytics system provides deep insights into business performance, customer behavior, revenue metrics, and operational efficiency.

## Features Implemented

### 1. Core Analytics Infrastructure
- ✅ Daily analytics snapshots for historical tracking
- ✅ Revenue metrics calculation (MRR, ARR, growth)
- ✅ Customer churn analysis and tracking
- ✅ Usage trend visualizations
- ✅ Custom report builder for enterprise plans

### 2. Key Metrics Tracked

#### Revenue Metrics
- **MRR (Monthly Recurring Revenue)** - Current monthly revenue
- **ARR (Annual Recurring Revenue)** - Annualized revenue
- **New Revenue** - Revenue from new customers
- **Expansion Revenue** - Revenue from upgrades
- **Contraction Revenue** - Revenue lost from downgrades
- **Churn Revenue** - Revenue lost from cancellations

#### Customer Metrics
- **Total Customers** - Active customer count
- **New Customers** - New sign-ups in period
- **Churned Customers** - Customers who canceled
- **Customer Lifetime Value** - Total revenue per customer
- **Customer Retention Rate** - Percentage of customers retained

#### Operational Metrics
- **Orders Scanned** - Total order processing activity
- **Items Tracked** - Individual items managed
- **Boxes Created** - Storage containers created
- **Packing Efficiency** - Percentage of completed orders
- **Today's Scans** - Real-time activity tracking

### 3. Reports and Visualizations

#### Advanced Analytics Dashboard
Location: `src/components/AdvancedAnalytics.tsx`

Features:
- Revenue trend charts
- Churn analysis tables
- Usage trend visualizations
- Growth metrics with YoY/MoM comparisons
- Time range filters (7d, 30d, 90d)

#### Custom Report Builder
Location: `src/components/CustomReportBuilder.tsx`

Features:
- Drag-and-drop metric selection
- Flexible scheduling (daily, weekly, monthly, quarterly)
- Email distribution lists
- Manual report generation
- Report history tracking

#### Operations Report
Location: `src/components/ReportsAnalytics.tsx`

Features:
- Real-time operational metrics
- Location-based analytics
- Item condition tracking
- Activity timeline
- Status breakdowns

### 4. Export Capabilities

#### Supported Formats
- **CSV** - Spreadsheet-compatible format
- **PDF** - Print-ready formatted reports
- **JSON** - API-accessible data format

#### Export Functions
Location: `src/utils/reportExport.ts`

```typescript
// Export to CSV
exportToCSV(data, filename);

// Generate PDF Report
generatePDFReport(data, reportType);

// Prepare data for export
prepareReportData(type, data);
```

## Database Schema

### Analytics Snapshots
```sql
CREATE TABLE analytics_snapshots (
  id uuid PRIMARY KEY,
  org_id uuid REFERENCES organizations(id),
  snapshot_date date NOT NULL,
  metrics jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE(org_id, snapshot_date)
);
```

### Revenue Metrics
```sql
CREATE TABLE revenue_metrics (
  id uuid PRIMARY KEY,
  org_id uuid REFERENCES organizations(id),
  period_start date NOT NULL,
  period_end date NOT NULL,
  mrr numeric(12,2),
  arr numeric(12,2),
  new_revenue numeric(12,2),
  expansion_revenue numeric(12,2),
  contraction_revenue numeric(12,2),
  churn_revenue numeric(12,2),
  total_customers integer,
  new_customers integer,
  churned_customers integer,
  UNIQUE(org_id, period_start, period_end)
);
```

### Churn Analysis
```sql
CREATE TABLE churn_analysis (
  id uuid PRIMARY KEY,
  org_id uuid REFERENCES organizations(id),
  churned_at timestamptz,
  subscription_duration_days integer,
  plan_id uuid REFERENCES subscription_plans(id),
  total_revenue numeric(12,2),
  churn_reason text,
  feedback text
);
```

### Custom Reports
```sql
CREATE TABLE custom_reports (
  id uuid PRIMARY KEY,
  org_id uuid REFERENCES organizations(id),
  name text NOT NULL,
  description text,
  query_config jsonb NOT NULL,
  schedule text,
  recipients text[],
  is_active boolean DEFAULT true,
  last_run_at timestamptz
);
```

## Edge Functions

### 1. Generate Report Export
**Path:** `supabase/functions/generate-report-export`

Generates export files (CSV, PDF) for analytics data.

```typescript
// Usage
await supabase.functions.invoke('generate-report-export', {
  body: { export_id: 'uuid' }
});
```

### 2. Send Scheduled Reports
**Path:** `supabase/functions/send-scheduled-reports`

Processes and emails scheduled custom reports.

**Schedule:** Should run daily via cron

```bash
# Setup cron job
supabase functions schedule send-scheduled-reports \
  --schedule "0 9 * * *"  # Daily at 9 AM
```

### 3. Run Custom Report
**Path:** `supabase/functions/run-custom-report`

Executes a custom report and emails results to recipients.

```typescript
// Usage
await supabase.functions.invoke('run-custom-report', {
  body: { report_id: 'uuid' }
});
```

## Database Functions

### Create Analytics Snapshot
Creates daily snapshot of key metrics for an organization.

```sql
SELECT create_analytics_snapshot('org-uuid');
```

**Schedule:** Run daily via cron
```bash
supabase functions schedule create-daily-snapshots \
  --schedule "0 2 * * *"  # Daily at 2 AM
```

### Calculate Revenue Metrics
Calculates revenue metrics for a given period.

```sql
SELECT calculate_revenue_metrics(
  '2024-01-01',  -- period_start
  '2024-01-31'   -- period_end
);
```

**Schedule:** Run monthly
```bash
supabase functions schedule calculate-monthly-revenue \
  --schedule "0 3 1 * *"  # 1st of month at 3 AM
```

### Record Churn
Records customer churn when subscription is canceled.

```sql
SELECT record_churn(
  'org-uuid',
  'subscription-uuid',
  'Too expensive',      -- optional reason
  'Great product but...' -- optional feedback
);
```

### Get Usage Trends
Retrieves usage trends for specified period.

```sql
SELECT * FROM get_usage_trends(
  'org-uuid',
  30  -- days to look back
);
```

### Get Churn Metrics
Retrieves churn analysis for date range.

```sql
SELECT * FROM get_churn_metrics(
  '2024-01-01',  -- start_date
  '2024-03-31'   -- end_date
);
```

## Using the Analytics System

### 1. View Advanced Analytics

```tsx
import { AdvancedAnalytics } from './components/AdvancedAnalytics';

function AnalyticsPage() {
  return <AdvancedAnalytics />;
}
```

Features:
- Revenue growth tracking
- Churn rate analysis
- Customer metrics
- Time range selection
- Export capabilities

### 2. Create Custom Reports

```tsx
import { CustomReportBuilder } from './components/CustomReportBuilder';

function ReportsPage() {
  return <CustomReportBuilder />;
}
```

Steps:
1. Click "New Report"
2. Enter report name and description
3. Select metrics to include
4. Configure schedule (optional)
5. Add email recipients
6. Save report

### 3. Export Data

#### From UI
```typescript
import { exportToCSV, generatePDFReport } from './utils/reportExport';

// Export to CSV
const data = prepareReportData('revenue', revenueMetrics);
exportToCSV(data, 'revenue-report-2024');

// Generate PDF
generatePDFReport(analyticsData, 'Revenue Analytics');
```

#### From API
```typescript
// Create export record
const { data } = await supabase
  .from('report_exports')
  .insert({
    org_id: currentOrg.id,
    report_type: 'analytics_summary',
    format: 'csv',
    generated_by: user.id,
  })
  .select()
  .single();

// Generate export
await supabase.functions.invoke('generate-report-export', {
  body: { export_id: data.id }
});
```

### 4. Schedule Reports

```typescript
// Create scheduled report
await supabase.from('custom_reports').insert({
  org_id: currentOrg.id,
  name: 'Weekly Operations Report',
  description: 'Weekly summary of warehouse operations',
  query_config: {
    metrics: ['orders_scanned', 'items_tracked', 'boxes_created'],
    groupBy: 'week',
  },
  schedule: '0 9 * * 1',  // Monday at 9 AM
  recipients: ['admin@company.com', 'manager@company.com'],
  is_active: true,
});
```

## Metric Definitions

### Available Metrics

| Metric | Description | Category |
|--------|-------------|----------|
| orders_scanned | Number of orders processed | Operations |
| items_tracked | Individual items in system | Operations |
| boxes_created | Storage containers created | Operations |
| revenue | Total revenue | Financial |
| mrr | Monthly recurring revenue | Financial |
| arr | Annual recurring revenue | Financial |
| active_users | Active team members | Team |
| storage_usage | Data storage consumed | System |
| api_calls | API requests made | System |

### Calculated Metrics

**MRR Growth Rate**
```
((Current MRR - Previous MRR) / Previous MRR) × 100
```

**Churn Rate**
```
(Churned Customers / Total Customers at Start) × 100
```

**Customer Lifetime Value**
```
Average Revenue per Customer × Average Lifetime (months)
```

**Customer Retention Rate**
```
((Total - Churned) / Total) × 100
```

## Best Practices

### 1. Regular Snapshot Creation
Create daily snapshots to maintain historical data:

```sql
-- Automated via cron
SELECT create_analytics_snapshot(org_id)
FROM organizations
WHERE is_active = true;
```

### 2. Revenue Tracking
Calculate revenue metrics monthly:

```sql
SELECT calculate_revenue_metrics(
  date_trunc('month', CURRENT_DATE),
  CURRENT_DATE
);
```

### 3. Churn Analysis
Review churn metrics regularly to identify trends:

```typescript
const { data: churnData } = await supabase.rpc('get_churn_metrics', {
  p_start_date: '2024-01-01',
  p_end_date: '2024-12-31',
});

// Analyze churn reasons
const topReasons = churnData
  .flatMap(d => d.churn_reason)
  .reduce((acc, reason) => {
    acc[reason] = (acc[reason] || 0) + 1;
    return acc;
  }, {});
```

### 4. Custom Report Scheduling
Set up key reports for stakeholders:

- **Daily:** Operations summary, system health
- **Weekly:** Usage trends, team activity
- **Monthly:** Revenue metrics, churn analysis
- **Quarterly:** Business review, growth metrics

### 5. Export Management
Clean up old exports to save storage:

```sql
-- Delete exports older than 30 days
DELETE FROM report_exports
WHERE created_at < NOW() - INTERVAL '30 days';
```

## Troubleshooting

### Snapshots Not Creating
1. Check if scheduled function is running
2. Verify organization data exists
3. Check database permissions

```sql
-- Manually create snapshot
SELECT create_analytics_snapshot('org-uuid');
```

### Revenue Metrics Incorrect
1. Verify Stripe webhook is configured
2. Check subscription data is syncing
3. Recalculate metrics manually

```sql
-- Recalculate for specific period
SELECT calculate_revenue_metrics(
  '2024-01-01',
  '2024-01-31'
);
```

### Reports Not Sending
1. Check Resend API key is configured
2. Verify recipient email addresses
3. Check report schedule configuration

```sql
-- Check scheduled reports
SELECT * FROM custom_reports
WHERE is_active = true
AND schedule IS NOT NULL;

-- Manually trigger report
SELECT * FROM run_custom_report('report-uuid');
```

### Export Generation Failed
1. Check data exists for requested period
2. Verify user has permissions
3. Check export format is supported

## Performance Considerations

### Query Optimization
- Use indexes on date columns
- Limit result sets for large datasets
- Cache frequently accessed metrics

### Storage Management
- Archive old snapshots (>1 year)
- Compress export files
- Delete expired exports automatically

### Real-time Updates
- Use database triggers for instant updates
- Subscribe to relevant tables only
- Debounce refresh requests

## Security Notes

1. **Row Level Security**: All analytics tables have RLS enabled
2. **Access Control**: Only org members can view their data
3. **Export Permissions**: Only admins can generate exports
4. **Data Retention**: Follow your data retention policy
5. **PII Handling**: Anonymize sensitive data in exports

## Next Steps

1. ✅ Configure scheduled functions for automated processing
2. ✅ Set up custom reports for stakeholders
3. ✅ Review and optimize queries for performance
4. ✅ Configure data retention policies
5. ✅ Set up monitoring for analytics pipeline
6. ✅ Train team on using analytics dashboards
7. ✅ Establish reporting cadence for different audiences

## Support

For issues with analytics:
1. Check database function logs
2. Verify edge function deployment
3. Review RLS policies
4. Check scheduled job execution

## API Reference

### Get Organization Analytics
```typescript
const { data } = await supabase
  .from('analytics_snapshots')
  .select('*')
  .eq('org_id', orgId)
  .gte('snapshot_date', startDate)
  .order('snapshot_date', { ascending: false });
```

### Get Revenue Metrics
```typescript
const { data } = await supabase
  .from('revenue_metrics')
  .select('*')
  .eq('org_id', orgId)
  .gte('period_start', startDate)
  .order('period_start', { ascending: false });
```

### Get Churn Analysis
```typescript
const { data } = await supabase.rpc('get_churn_metrics', {
  p_start_date: startDate,
  p_end_date: endDate,
});
```

### Create Export
```typescript
const { data } = await supabase
  .from('report_exports')
  .insert({
    org_id: orgId,
    report_type: 'analytics_summary',
    format: 'csv',
    generated_by: userId,
    parameters: { timeRange: '30d' },
  })
  .select()
  .single();
```
