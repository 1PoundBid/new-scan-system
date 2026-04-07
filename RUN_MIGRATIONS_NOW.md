# 🚀 Run Migrations on Database kavbqxtzynkzzpjpdnax

## Current Status
- **Database:** kavbqxtzynkzzpjpdnax (https://kavbqxtzynkzzpjpdnax.supabase.co)
- **Problem:** Database is empty (0 organizations, 0 users, 0 tables)
- **Stripe Error:** Foreign key constraint violation because no organizations exist

## ✅ SOLUTION: Run These 2 SQL Files

### Method 1: Using Supabase Dashboard (RECOMMENDED)

1. **Go to SQL Editor**
   - Open: https://supabase.com/dashboard/project/kavbqxtzynkzzpjpdnax/sql/new

2. **Run Migration 1: Complete Schema**
   - Open file: `supabase/migrations/20251120111737_20251120_create_full_schema_from_old_db.sql`
   - Copy ALL contents (23KB)
   - Paste into SQL Editor
   - Click "RUN"
   - ✅ This creates all 32 tables with RLS policies

3. **Run Migration 2: Essential Data**
   - Open file: `migration-export/03-essential-data.sql`
   - Copy ALL contents
   - Paste into SQL Editor
   - Click "RUN"
   - ✅ This inserts subscription plans and configuration

### Method 2: Using Supabase CLI

```bash
# Set your access token
export SUPABASE_ACCESS_TOKEN="your-access-token"

# Link to project
npx supabase link --project-ref kavbqxtzynkzzpjpdnax

# Push all migrations
npx supabase db push --linked
```

## 📋 What Gets Created

After running these migrations, your database will have:

### ✅ 32 Tables
- `organizations` - Multi-tenant organizations
- `organization_members` - User-org relationships
- `organization_subscriptions` - Subscription management
- `subscription_plans` - Plan definitions
- `orders` - Customer orders
- `items` - Order items
- `boxes` - Shipping boxes
- `scan_logs` - Audit trail
- `user_profiles` - User settings
- `whatnot_messages` - Whatnot integration
- `chatbot_knowledge_base` - AI chatbot data
- `broadcast_announcements` - System announcements
- `stripe_*` tables - Payment tracking
- And 19 more...

### ✅ Row Level Security (RLS)
- All tables have RLS enabled
- Multi-tenant isolation enforced
- Users can only see their organization's data

### ✅ Essential Data
- 2 subscription plans (Pro & Lifetime)
- Chatbot knowledge base (6 entries)
- Help tips (3 entries)
- Default settings

## 🔍 Verify Migration Success

Run this query in SQL Editor:

```sql
-- Check tables were created
SELECT schemaname, tablename
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Check subscription plans exist
SELECT id, name, slug, price_monthly FROM subscription_plans;

-- Check RLS is enabled
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = true;
```

Expected results:
- 32+ tables in public schema
- 2 subscription plans (pro & lifetime)
- All tables have `rowsecurity = true`

## 🎯 After Migration

Once migrations are complete:

1. **Create First Organization**
   - Sign up a user via your app
   - This will auto-create an organization
   - The signup trigger handles this automatically

2. **Update Stripe Subscription Metadata**
   - Go to Stripe Dashboard → Subscriptions
   - Find the failing subscription
   - Update metadata with correct `org_id` from database
   - OR delete the test subscription if it's invalid

3. **Redeploy Stripe Webhook**
   - The updated webhook function is ready in: `supabase/functions/stripe-webhook/index.ts`
   - It now gracefully handles missing organizations
   - Run: `npx supabase functions deploy stripe-webhook --project-ref kavbqxtzynkzzpjpdnax`

## ⚠️ Important Notes

### Multi-Tenant Architecture
- Every query MUST filter by `org_id`
- Never hardcode org IDs
- Test with multiple organizations

### Stripe Integration
- Subscriptions require valid `org_id` in metadata
- Update webhook URL: `https://kavbqxtzynkzzpjpdnax.supabase.co/functions/v1/stripe-webhook`
- Webhook secret stays the same

### Next Steps
1. Run migrations (2 SQL files)
2. Verify tables created
3. Create first user/org via signup
4. Fix Stripe subscription metadata
5. Test the application

## 📞 Need Help?

If migrations fail:
1. Check Supabase logs for errors
2. Ensure you're logged into correct project
3. Try running migrations one at a time
4. Contact support with specific error messages

---

**Last Updated:** November 22, 2025
**Project:** Scan2Tray (kavbqxtzynkzzpjpdnax)
**Status:** Ready to migrate
