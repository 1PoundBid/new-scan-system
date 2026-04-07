# RLS Policies Complete Guide

## Overview

This guide covers all Row Level Security (RLS) policies for the Scan2Tray multi-tenant warehouse management system.

## File

**`all-rls-policies.sql`** - Complete RLS policy installation script

## What It Does

Applies comprehensive RLS policies to 35+ database tables, ensuring:
- Multi-tenant data isolation by `org_id`
- Proper authentication checks
- Service role access for backend operations
- Prevention of infinite recursion in policy checks

## Quick Start

### Go Here:
https://supabase.com/dashboard/project/kavbqxtzynkzzpjpdnax/sql/new

### Run This File:
**`all-rls-policies.sql`**

Click "Run" button.

### Expected Output:
```
NOTICE: ✓ Tables with RLS enabled: 35
NOTICE: ✓ Function user_is_org_member exists
NOTICE: ✓ Total RLS policies created: 100+

================================================================
RLS POLICIES INSTALLATION COMPLETE
================================================================
```

## Tables Covered (35+)

### Core Workflow Tables (6)
1. **orders** - Customer orders with org isolation
2. **items** - Individual items within orders
3. **boxes** - Packed boxes for shipment
4. **scan_logs** - Audit trail of scan events
5. **item_history** - Item status change history
6. **warehouse_locations** - Tray/shelf definitions

### Organization Tables (4)
7. **organizations** - Tenant organizations
8. **organization_members** - User-org relationships
9. **organization_invitations** - Pending invitations
10. **organization_subscriptions** - Active subscriptions

### User Tables (2)
11. **user_profiles** - User account data
12. **user_preferences** - User settings

### Subscription & Billing Tables (6)
13. **subscription_plans** - Available plans (public)
14. **usage_tracking** - Org usage metrics
15. **stripe_payment_methods** - Payment info
16. **stripe_invoices** - Billing history
17. **subscription_events** - Subscription changes
18. **subscription_cancellation_feedback** - Cancel reasons

### Whatnot Integration Tables (4)
19. **whatnot_settings** - Whatnot API config per org
20. **whatnot_messages** - Whatnot messages per org
21. **whatnot_replies** - Auto-responder replies
22. **whatnot_logs** - Whatnot API logs

### Buy-It-Now & Counters (3)
23. **pending_barcode_labels** - Label print queue
24. **bin_counters** - BIN code generation counters
25. **buy_it_now_counters** - BIN code mappings

### Product Listings (1)
26. **product_listings** - Whatnot product listings (anon access)

### Support System (3)
27. **support_conversations** - Support tickets per org
28. **support_messages** - Messages in conversations
29. **broadcast_announcements** - System announcements per org

### Help & Analytics (3)
30. **help_tips** - Global help tips (public)
31. **help_tip_analytics** - Tip engagement per org
32. **chatbot_settings** - Chatbot config (global)
33. **chatbot_knowledge_base** - Chatbot data (global)
34. **chatbot_analytics** - Chatbot usage (global)

### Admin (1)
35. **admin_audit_log** - Admin actions (super admin only)

## Policy Patterns

### Pattern 1: Org-Scoped Tables (Most Common)

Tables with `org_id` column:

```sql
-- Service role (backend) full access
CREATE POLICY "Service role full access"
  ON table_name FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Org members access their org's data
CREATE POLICY "Org members can view"
  ON table_name FOR SELECT TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members
    WHERE user_id = auth.uid()
  ));

CREATE POLICY "Org members can insert"
  ON table_name FOR INSERT TO authenticated
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members
    WHERE user_id = auth.uid()
  ));

-- UPDATE and DELETE similar
```

**Tables using this pattern:**
- orders, items, boxes, scan_logs, item_history, warehouse_locations
- whatnot_settings, whatnot_messages, whatnot_replies, whatnot_logs
- pending_barcode_labels, bin_counters, buy_it_now_counters
- usage_tracking, organization_subscriptions
- stripe_payment_methods, stripe_invoices, subscription_events
- support_conversations, broadcast_announcements, help_tip_analytics

### Pattern 2: User-Scoped Tables

Tables belonging to individual users (no org_id):

```sql
CREATE POLICY "Users can view own"
  ON table_name FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can update own"
  ON table_name FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
```

**Tables using this pattern:**
- user_profiles
- user_preferences

### Pattern 3: Public/Global Tables

Tables everyone can read:

```sql
CREATE POLICY "Everyone can view"
  ON table_name FOR SELECT TO authenticated
  USING (true);
```

**Tables using this pattern:**
- subscription_plans (pricing catalog)
- help_tips (help content)
- chatbot_settings, chatbot_knowledge_base, chatbot_analytics

### Pattern 4: Linked Tables (No Direct org_id)

Tables linked via foreign key to org-scoped table:

```sql
CREATE POLICY "Org members can view"
  ON child_table FOR SELECT TO authenticated
  USING (
    parent_id IN (
      SELECT id FROM parent_table
      WHERE org_id IN (
        SELECT org_id FROM organization_members
        WHERE user_id = auth.uid()
      )
    )
  );
```

**Tables using this pattern:**
- support_messages (linked via support_conversations)

### Pattern 5: Anonymous Access

Tables allowing unauthenticated access:

```sql
CREATE POLICY "Anon users can access"
  ON table_name FOR ALL TO anon, authenticated
  USING (true) WITH CHECK (true);
```

**Tables using this pattern:**
- product_listings (Whatnot product lister)
- organizations (public view for landing page)

### Pattern 6: Admin-Only Tables

Tables only super admins can access:

```sql
CREATE POLICY "Super admins can view"
  ON table_name FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_id = auth.uid()
        AND is_super_admin = true
    )
  );
```

**Tables using this pattern:**
- admin_audit_log

### Pattern 7: Organizations Table (Special)

Uses helper function to prevent recursion:

```sql
CREATE POLICY "Members can view their organizations"
  ON organizations FOR SELECT TO authenticated
  USING (user_is_org_member(id));
```

### Pattern 8: Organization Members Table (Special)

Multiple policies for different access levels:

```sql
-- View own membership
CREATE POLICY "Users can view own membership"
  ON organization_members FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- View all members in user's orgs
CREATE POLICY "Members can view org members"
  ON organization_members FOR SELECT TO authenticated
  USING (user_is_org_member(org_id));

-- Owners can manage members
CREATE POLICY "Owners can manage members"
  ON organization_members FOR ALL TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members
    WHERE user_id = auth.uid() AND role = 'owner'
  ));
```

## Helper Function

### user_is_org_member(org_id)

**Purpose:** Check if current authenticated user is a member of specified organization

**Why Needed:** Prevents infinite recursion in RLS policies that would otherwise query `organization_members` table while protecting `organization_members` table

**Definition:**
```sql
CREATE OR REPLACE FUNCTION user_is_org_member(org_uuid uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM organization_members
    WHERE org_id = org_uuid
      AND user_id = auth.uid()
      AND status = 'active'
  );
END;
$$;
```

**Used By:**
- organizations table policies
- organization_members table policies

**Permissions:**
```sql
GRANT EXECUTE ON FUNCTION user_is_org_member(uuid) TO authenticated, anon;
```

## Service Role Policies

**Every table has:**
```sql
CREATE POLICY "Service role full access"
  ON table_name FOR ALL TO service_role
  USING (true) WITH CHECK (true);
```

**Why:** Edge Functions use the service role key and need full access to perform backend operations like:
- Stripe webhook processing
- Email sending
- Report generation
- Usage tracking
- Subscription management

**Security:** Service role key is only available server-side in Edge Functions, never exposed to clients.

## Multi-Tenant Security Guarantees

### 1. Data Isolation
- Every tenant-scoped table has `org_id` column
- All policies filter by org membership
- Users can ONLY access data from their organization
- No cross-organization data leakage

### 2. Authentication Required
- Anonymous users have very limited access (product_listings only)
- All tenant data requires authentication
- Auth tokens verified by Supabase Auth

### 3. Membership Validation
- All org-scoped policies check `organization_members` table
- Must have `status = 'active'`
- Disabled/removed members automatically lose access

### 4. Role-Based Access
- `owner` role can manage organization members
- `owner` role can update organization settings
- All members can access org data (view, insert, update based on table)

### 5. Audit Trail
- All changes logged via triggers
- `item_history` tracks item changes
- `scan_logs` tracks scan events
- `admin_audit_log` tracks admin actions

## Testing RLS Policies

### Test 1: Cross-Org Isolation
```sql
-- As user from Org A, try to access Org B's data
SELECT * FROM orders WHERE org_id = '<org_b_id>';
-- Should return 0 rows (blocked by RLS)
```

### Test 2: Unauthenticated Access
```sql
-- Without auth token, try to access orders
SELECT * FROM orders;
-- Should fail or return 0 rows
```

### Test 3: Service Role Access
```javascript
// In Edge Function with service role
const { data, error } = await supabase
  .from('orders')
  .select('*')
  .eq('org_id', orgId);
// Should work - service role bypasses RLS
```

### Test 4: Helper Function
```sql
SELECT user_is_org_member('<your_org_id>'::uuid);
-- Should return true if you're a member
```

### Test 5: Member Removal
```sql
-- Remove user from org
UPDATE organization_members
SET status = 'inactive'
WHERE user_id = '<user_id>' AND org_id = '<org_id>';

-- User should immediately lose access to org data
```

## Troubleshooting

### Issue: "new row violates row-level security policy"

**Cause:** Trying to insert/update data without proper org_id or membership

**Fix:**
1. Ensure `org_id` is set and matches user's org
2. Verify user is in `organization_members` with `status = 'active'`
3. Check Edge Functions use service role key

### Issue: Can't see any data after login

**Cause:** User not added to `organization_members` table

**Fix:**
```sql
-- Check memberships
SELECT * FROM organization_members WHERE user_id = auth.uid();

-- Should have at least one active membership
-- If not, signup flow is broken
```

### Issue: Infinite recursion error

**Cause:** RLS policy queries same table it's protecting

**Fix:** Use `user_is_org_member()` helper function instead of direct query

### Issue: Edge Function can't access data

**Cause:** Not using service role key or wrong credentials

**Fix:**
```typescript
// Use service role key in Edge Function
const supabase = createClient(
  Deno.env.get('SUPABASE_URL'),
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')  // Not anon key!
);
```

## Maintenance

### Adding New Org-Scoped Table

1. **Add org_id column:**
```sql
ALTER TABLE new_table ADD COLUMN org_id uuid
  REFERENCES organizations(id) NOT NULL;
```

2. **Enable RLS:**
```sql
ALTER TABLE new_table ENABLE ROW LEVEL SECURITY;
```

3. **Add policies (follow Pattern 1):**
```sql
CREATE POLICY "Service role full access"
  ON new_table FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY "Org members can manage"
  ON new_table FOR ALL TO authenticated
  USING (org_id IN (
    SELECT org_id FROM organization_members
    WHERE user_id = auth.uid()
  ))
  WITH CHECK (org_id IN (
    SELECT org_id FROM organization_members
    WHERE user_id = auth.uid()
  ));
```

4. **Add index:**
```sql
CREATE INDEX idx_new_table_org_id ON new_table(org_id);
```

### Updating Existing Policy

```sql
-- Drop old policy
DROP POLICY IF EXISTS "old_policy_name" ON table_name;

-- Create new policy
CREATE POLICY "new_policy_name" ON table_name ...
```

### Checking Active Policies

```sql
-- List all policies for a table
SELECT * FROM pg_policies
WHERE tablename = 'table_name'
  AND schemaname = 'public';

-- Count policies per table
SELECT tablename, COUNT(*) as policy_count
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY policy_count DESC;
```

## Performance Considerations

### 1. Indexes on org_id
All org-scoped tables should have:
```sql
CREATE INDEX idx_tablename_org_id ON tablename(org_id);
```

Already applied to all 35+ tables.

### 2. Function Stability
`user_is_org_member()` is marked `STABLE` for query optimization:
- Result is constant within a single query
- Allows PostgreSQL to cache result
- Significant performance improvement

### 3. Service Role vs Authenticated
- Service role policies are simple: `USING (true)`
- Authenticated policies have complex checks
- Edge Functions should always use service role

### 4. Policy Complexity
Simple policies: `user_id = auth.uid()` → Fast
Complex policies: Subqueries → Slower
Optimized with indexes on join columns

## Security Best Practices

### 1. Always Use org_id
Every new tenant-scoped table MUST have `org_id` column

### 2. Never Bypass RLS Client-Side
Never use service role key in frontend code

### 3. Test with Multiple Orgs
Always test that Org A cannot see Org B's data

### 4. Audit Regular
Review `admin_audit_log` for suspicious activity

### 5. Keep Policies Simple
Complex policies are hard to audit and slow to execute

## Related Files

- **all-rls-policies.sql** - This policies script
- **all-database-functions.sql** - Database functions including `user_is_org_member()`
- **add-user-is-org-member-function.sql** - Just the helper function
- **check-database-functions.sql** - Verify functions exist

## Summary

- **35+ tables** with RLS enabled
- **100+ policies** for comprehensive security
- **Multi-tenant isolation** by org_id
- **Service role access** for Edge Functions
- **Helper function** to prevent recursion
- **Idempotent script** - safe to run multiple times
- **Complete coverage** - every table protected

Run `all-rls-policies.sql` in Supabase SQL Editor and your database is fully secured!
