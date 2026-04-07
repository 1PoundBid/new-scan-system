# 🚀 Next Steps - Database Migration

## ✅ What Was Accomplished

1. **Supabase CLI Setup**
   - Project successfully linked using personal access token
   - CLI can now connect to `kavbqxtzynkzzpjpdnax`

2. **Migration Attempt**
   - Attempted to push all 139 migration files
   - Discovered database already has partial data

3. **Issue Identified**
   - Database has duplicate `item_number` values
   - Migration failing at: `20251007180242_restore_item_number_unique_constraint.sql`
   - Cause: Trying to add UNIQUE constraint on column with duplicates

## 🎯 Recommended Solution (Choose One)

### Option A: Clean Reset (RECOMMENDED)

**Best for:** Fresh start, no production data to preserve

```bash
# Run these commands:
export SUPABASE_ACCESS_TOKEN="SUPABASE_ACCESS_TOKEN_REDACTED"
npx supabase db reset --linked
npx supabase db push --linked
```

**Time:** 5-10 minutes
**Result:** Clean database with all 139 migrations applied

### Option B: Manual SQL Editor (If data matters)

**Best for:** Preserving existing data

1. Go to: https://supabase.com/dashboard/project/kavbqxtzynkzzpjpdnax/sql/new
2. Run comprehensive migration: `supabase/migrations/20251120111737_20251120_create_full_schema_from_old_db.sql`
3. Run essential data: `migration-export/03-essential-data.sql`

**Time:** 10 minutes
**Result:** Schema completed, data preserved

## 📋 Step-by-Step for Option A (Clean Reset)

### 1. Reset Database

```bash
export SUPABASE_ACCESS_TOKEN="SUPABASE_ACCESS_TOKEN_REDACTED"
npx supabase db reset --linked
```

Type `y` when prompted. This will:
- Drop all tables
- Clear all data
- Reset migration history

### 2. Push All Migrations

```bash
npx supabase db push --linked
```

Type `y` when prompted. This will:
- Apply all 139 migrations in order
- Create 32 tables
- Set up RLS policies
- Configure functions and triggers

### 3. Verify Success

```bash
# Check migration status
npx supabase migration list --linked
```

Expected: All 139 migrations showing as "Remote ✓"

### 4. Test the Application

1. Go to your app URL
2. Sign up a new user
3. This will auto-create:
   - First organization
   - User profile
   - Trial subscription
   - Default settings

### 5. Verify Database

Run in SQL Editor:

```sql
-- Check tables exist
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = 'public';
-- Expected: 32+ tables

-- Check subscription plans
SELECT name, price_monthly FROM subscription_plans;
-- Expected: 2 plans (Pro & Lifetime)

-- Check RLS enabled
SELECT tablename FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = true;
-- Expected: All 32 tables
```

## ⚠️ Important Notes

### Multi-Tenant Architecture
After migration, remember:
- Every query MUST filter by `org_id`
- Users can only see their organization's data
- Test with multiple organizations

### Stripe Integration
- Update webhook URL in Stripe Dashboard
- URL: `https://kavbqxtzynkzzpjpdnax.supabase.co/functions/v1/stripe-webhook`
- Ensure metadata includes correct `org_id`

### First User/Organization
The signup trigger automatically:
- Creates user profile
- Creates organization
- Creates trial subscription (7 days)
- Sets user as organization owner

## 🔍 Troubleshooting

### "Permission denied" error
- Ensure `SUPABASE_ACCESS_TOKEN` is set
- Token format: `sbp_...` (starts with sbp_)

### Migrations still failing
- Check for remaining duplicate data
- Try manual SQL Editor approach (Option B)
- Contact support with error details

### RLS blocking queries
- Verify user has organization membership
- Check `organization_members` table
- Ensure queries include `org_id` filter

## 📊 What You'll Have After Migration

### Tables (32)
- Core: organizations, subscription_plans, users
- Workflow: orders, items, boxes, scan_logs
- Support: chatbot, help_tips, announcements
- Integrations: Whatnot, Stripe
- Admin: audit logs, analytics

### Security
- Row Level Security enabled
- Multi-tenant isolation
- Organization-scoped data access
- Service role for admin operations

### Features Ready
- Order management
- Barcode scanning
- Box packing
- Whatnot integration
- Stripe payments
- AI chatbot
- Help system
- Analytics

## ✅ Success Checklist

After running migrations, verify:
- [ ] All 139 migrations applied
- [ ] 32+ tables created
- [ ] RLS enabled on all tables
- [ ] Subscription plans inserted (2 plans)
- [ ] Can sign up new user
- [ ] Organization auto-created
- [ ] Can create orders
- [ ] Can scan items
- [ ] No errors in Supabase logs

## 🆘 Need Help?

If you encounter issues:
1. Check `MIGRATION_STATUS.md` for detailed diagnostics
2. Review Supabase logs for specific errors
3. Verify access token is correct
4. Try manual SQL Editor approach

## 🎉 Ready to Go!

Once migrations complete, your database is production-ready. Just:
1. Sign up first user
2. Configure Stripe webhook
3. Start using the application

---

**Last Updated:** November 22, 2025
**Build Status:** ✅ Passing
**Database:** kavbqxtzynkzzpjpdnax
**Next Action:** Run database reset and push migrations
