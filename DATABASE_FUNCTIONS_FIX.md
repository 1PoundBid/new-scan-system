# Database Functions - Quick Fix Guide

## Issue
Your database is missing PostgreSQL functions needed for the application to work properly.

## ✅ Solution (3 minutes)

### Step 1: Check What's Missing

Go to SQL Editor: https://supabase.com/dashboard/project/kavbqxtzynkzzpjpdnax/sql/new

Copy and run: `check-database-functions.sql`

This will show which functions exist (✓) and which are missing (✗).

### Step 2: Install All Functions

Copy and run: `all-database-functions.sql`

This single file creates all 11 critical functions:

1. **handle_new_user()** - Auto-creates organization on signup
2. **is_org_member()** - Checks organization membership
3. **track_usage()** - Tracks usage metrics
4. **check_usage_limit()** - Checks subscription limits
5. **generate_next_bin_code()** - Generates BIN codes for items
6. **reset_bin_counter()** - Resets BIN counter on new upload
7. **is_super_admin()** - Checks admin status
8. **admin_delete_customer()** - Admin function to delete customers
9. **update_updated_at_column()** - Auto-updates timestamps
10. **get_user_org_id()** - Gets user's organization ID
11. **is_org_owner()** - Checks organization ownership

### Step 3: Verify Installation

Run `check-database-functions.sql` again.

All functions should now show ✓.

## 🔍 What These Functions Do

### Signup Flow
When a user signs up, `handle_new_user()` automatically:
- Creates user profile
- Creates new organization
- Adds user as organization owner
- Creates 7-day trial subscription
- Sets up user preferences

### Multi-Tenant Security
Functions like `is_org_member()` and `get_user_org_id()` ensure:
- Users only see their organization's data
- RLS policies work correctly
- No cross-organization data leakage

### Usage Tracking
`track_usage()` and `check_usage_limit()` handle:
- Counting scans, uploads, items
- Enforcing subscription limits
- Showing usage warnings

### Buy It Now System
`generate_next_bin_code()` creates sequential codes:
- BIN-0001, BIN-0002, etc.
- Resets with each new PDF upload
- Unique per organization

## 🚨 Common Errors Without These Functions

### Error: "organization_id is null"
**Missing**: `handle_new_user()`
**Fix**: Install all-database-functions.sql

### Error: "Cannot scan items"
**Missing**: `track_usage()`, `check_usage_limit()`
**Fix**: Install all-database-functions.sql

### Error: "Cannot generate BIN codes"
**Missing**: `generate_next_bin_code()`
**Fix**: Install all-database-functions.sql

### Error: "Cannot delete organization"
**Missing**: `admin_delete_customer()`
**Fix**: Install all-database-functions.sql

## 📝 Files

1. **check-database-functions.sql** - Diagnostic script
2. **all-database-functions.sql** - Complete function installer
3. This guide

## ⚡ Quick Commands

### Check Functions
```sql
-- In SQL Editor
\df public.*
```

### List Missing Functions
```bash
-- Count public functions
SELECT COUNT(*) FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public' AND p.prokind = 'f';
```

Should show at least 11 functions.

## 🎯 After Installation

Test the functions:

### Test 1: Signup
Sign up a new user. Should auto-create:
- User profile ✓
- Organization ✓
- Trial subscription ✓
- Organization membership ✓

### Test 2: Usage Tracking
```sql
SELECT track_usage(
  'your-org-id'::uuid,
  'items_scanned',
  1
);
```

### Test 3: BIN Code Generation
```sql
SELECT generate_next_bin_code('your-org-id'::uuid);
-- Should return: BIN-0001
```

### Test 4: Check Limits
```sql
SELECT check_usage_limit(
  'your-org-id'::uuid,
  'items_scanned'
);
-- Returns JSON with usage stats
```

## 🔧 Troubleshooting

### Function Already Exists
Normal! `CREATE OR REPLACE` will update it.

### Permission Denied
Functions use `SECURITY DEFINER` - they run with creator's privileges.
Make sure you're running as database owner.

### Syntax Error
Check you copied the entire file.
Each function is complete and tested.

## ✅ Success Indicators

After running all-database-functions.sql:

1. No errors in SQL output ✓
2. See "Database functions created: 11 out of 11 expected" ✓
3. Can sign up new users ✓
4. Organizations auto-create ✓
5. Can scan items without errors ✓

## 📚 Related Files

- `supabase/migrations/20251120111737_20251120_create_full_schema_from_old_db.sql` - Complete schema
- `migration-export/03-essential-data.sql` - Subscription plans
- `MANUAL_SQL_RESET.md` - If you need to reset everything

## 🆘 Still Having Issues?

1. Run `check-database-functions.sql` to see what's missing
2. Check Supabase logs for specific errors
3. Verify Edge Functions are deployed (they should be)
4. Test with a fresh user signup

---

**Time to Fix**: 3 minutes
**Files to Run**: 2 (check, then install)
**Result**: All database functions working
