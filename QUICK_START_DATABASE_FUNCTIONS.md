# ⚡ Quick Start: Install Database Functions (3 minutes)

## Your Issue
Database missing PostgreSQL functions needed for:
- User signup auto-organization creation
- Multi-tenant data isolation
- Usage tracking and limits
- BIN code generation
- Admin operations

## 🎯 Solution

### Go Here:
https://supabase.com/dashboard/project/kavbqxtzynkzzpjpdnax/sql/new

### Run This File:
**`all-database-functions.sql`**

Click "Run" button.

### Expected Output:
```
NOTICE: Database functions created: 11 out of 11 expected
```

## ✅ That's It!

Your database now has all required functions.

## 🧪 Test It

### Option 1: Sign up a new user
- Go to your app
- Sign up with email/password
- Should auto-create organization
- Should create trial subscription

### Option 2: Run verification
```sql
-- In SQL Editor
SELECT COUNT(*) FROM pg_proc
WHERE pronamespace = 'public'::regnamespace;
-- Should show at least 11 functions
```

## 📋 Functions Installed

1. **handle_new_user()** + trigger - Auto-setup on signup
2. **is_org_member()** - Membership check
3. **track_usage()** - Usage tracking
4. **check_usage_limit()** - Limit enforcement
5. **generate_next_bin_code()** - BIN code generator
6. **reset_bin_counter()** - Counter reset
7. **is_super_admin()** - Admin check
8. **admin_delete_customer()** - Admin delete
9. **update_updated_at_column()** - Auto-timestamps
10. **get_user_org_id()** - User org lookup
11. **is_org_owner()** - Owner check

Plus: All `updated_at` triggers on relevant tables

## 🔧 Files Reference

- **Install**: `all-database-functions.sql` (run this!)
- **Check**: `check-database-functions.sql` (optional diagnostic)
- **Guide**: `DATABASE_FUNCTIONS_FIX.md` (detailed docs)

## 🚀 Next Steps

After installing functions:
1. ✅ Functions installed
2. Sign up a test user
3. Verify organization auto-created
4. Start using the app!

---

**Time**: 3 minutes
**Complexity**: Copy, paste, click Run
**Result**: Fully functional database
