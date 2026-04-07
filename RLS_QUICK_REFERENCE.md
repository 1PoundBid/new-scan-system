# RLS Policies - Quick Reference

## ⚡ Install in 3 Minutes

### 1. Go to SQL Editor
https://supabase.com/dashboard/project/kavbqxtzynkzzpjpdnax/sql/new

### 2. Run This File
**`all-rls-policies.sql`**

### 3. Verify Success
```
✓ Tables with RLS enabled: 35
✓ Function user_is_org_member exists
✓ Total RLS policies created: 100+
```

## 📋 What It Does

Secures **35 tables** with **100+ RLS policies**:

### Core Workflow (6 tables)
- orders, items, boxes, scan_logs, item_history, warehouse_locations

### Organizations (4 tables)
- organizations, organization_members, organization_invitations, organization_subscriptions

### Users (2 tables)
- user_profiles, user_preferences

### Billing (6 tables)
- subscription_plans, usage_tracking, stripe_payment_methods, stripe_invoices, subscription_events, subscription_cancellation_feedback

### Whatnot (4 tables)
- whatnot_settings, whatnot_messages, whatnot_replies, whatnot_logs

### Counters (3 tables)
- pending_barcode_labels, bin_counters, buy_it_now_counters

### Products (1 table)
- product_listings

### Support (3 tables)
- support_conversations, support_messages, broadcast_announcements

### Help (6 tables)
- help_tips, help_tip_analytics, chatbot_settings, chatbot_knowledge_base, chatbot_analytics, admin_audit_log

## 🔒 Security Guarantees

✅ **Multi-Tenant Isolation**
- Users only see their organization's data
- Zero cross-org data leakage

✅ **Authentication Required**
- All tenant data requires valid auth token
- Anonymous access only where explicitly allowed

✅ **Service Role Access**
- Edge Functions work via service_role key
- Backend operations bypass RLS safely

✅ **Helper Function**
- `user_is_org_member()` prevents infinite recursion
- Used in organizations and members tables

## 🎯 Policy Patterns

### Pattern 1: Org-Scoped (Most Tables)
```sql
-- Check user is org member
USING (org_id IN (
  SELECT org_id FROM organization_members
  WHERE user_id = auth.uid()
))
```

### Pattern 2: User-Scoped
```sql
-- Check user owns record
USING (user_id = auth.uid())
```

### Pattern 3: Public/Global
```sql
-- Everyone can read
USING (true)
```

### Pattern 4: Service Role
```sql
-- Backend full access
FOR ALL TO service_role
USING (true) WITH CHECK (true)
```

## ✅ Testing

### Test Cross-Org Isolation
```sql
-- As Org A user, try to see Org B data
SELECT * FROM orders WHERE org_id = '<org_b_id>';
-- Should return 0 rows ✓
```

### Test Service Role
```javascript
// Edge Function
const supabase = createClient(url, SERVICE_ROLE_KEY);
const { data } = await supabase.from('orders').select('*');
// Should work ✓
```

### Test Helper Function
```sql
SELECT user_is_org_member('<your_org_id>'::uuid);
-- Returns true if you're a member ✓
```

## 🚨 Common Issues

### "new row violates row-level security policy"
**Fix:** Ensure `org_id` matches user's organization

### Can't see data after login
**Fix:** Check user exists in `organization_members` with `status = 'active'`

### Edge Function blocked
**Fix:** Use `SUPABASE_SERVICE_ROLE_KEY` not anon key

### Infinite recursion
**Fix:** Use `user_is_org_member()` helper function

## 📊 Verification Queries

```sql
-- Count RLS-enabled tables
SELECT COUNT(*) FROM pg_tables
WHERE schemaname = 'public'
  AND rowsecurity = true;
-- Should be 35+

-- List all policies
SELECT tablename, COUNT(*) as policies
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename;

-- Check helper function
SELECT user_is_org_member(
  (SELECT org_id FROM organization_members
   WHERE user_id = auth.uid() LIMIT 1)
);
-- Should return true
```

## 📁 Related Files

1. **all-rls-policies.sql** - Complete policies (run this!)
2. **RLS_POLICIES_GUIDE.md** - Detailed documentation
3. **all-database-functions.sql** - Includes helper function
4. **add-user-is-org-member-function.sql** - Just helper function

## 🎓 Key Concepts

**RLS (Row Level Security)**
- PostgreSQL feature for row-level access control
- Policies filter queries automatically
- Transparent to application code

**org_id**
- Every tenant-owned record has this column
- Links record to organization
- Basis for all multi-tenant isolation

**user_is_org_member()**
- Helper function to check org membership
- Prevents recursive policy checks
- Marked STABLE for performance

**service_role**
- Special Postgres role for backend
- Bypasses RLS policies
- Never expose in client code

**Multi-Tenant**
- Single database, multiple organizations
- Complete data isolation
- Each org is a "tenant"

## 🚀 Next Steps After Installation

1. **Test Signup Flow**
   - New user should auto-join organization
   - Check `organization_members` table

2. **Test Upload**
   - Upload orders CSV
   - Verify only visible to your org

3. **Test Scanning**
   - Scan items to tray
   - Check `scan_logs` created

4. **Test Cross-Org**
   - Create second test org
   - Verify data isolation

5. **Monitor Logs**
   - Watch Supabase logs
   - Look for RLS violations

## ⚙️ Adding New Table

```sql
-- 1. Add org_id
ALTER TABLE new_table ADD COLUMN org_id uuid
  REFERENCES organizations(id) NOT NULL;

-- 2. Enable RLS
ALTER TABLE new_table ENABLE ROW LEVEL SECURITY;

-- 3. Add policies (follow patterns above)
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

-- 4. Add index
CREATE INDEX idx_new_table_org_id ON new_table(org_id);
```

## 📞 Support

**Issue:** Policies not working
**Check:**
1. RLS enabled? `SELECT rowsecurity FROM pg_tables WHERE tablename = 'orders';`
2. Policies exist? `SELECT * FROM pg_policies WHERE tablename = 'orders';`
3. User authenticated? `SELECT auth.uid();`
4. User in org? `SELECT * FROM organization_members WHERE user_id = auth.uid();`

**Issue:** Performance slow
**Check:**
1. Indexes on `org_id`? `SELECT * FROM pg_indexes WHERE tablename = 'orders';`
2. Using service role in Edge Functions?
3. Policies too complex?

---

**Time to Install:** 3 minutes
**Tables Protected:** 35+
**Policies Created:** 100+
**Security Level:** Enterprise-grade multi-tenant
