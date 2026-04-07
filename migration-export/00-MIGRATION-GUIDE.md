# Supabase Database Migration Guide
## Scan2Tray Complete Database Migration

**Date:** November 21, 2025
**Purpose:** Migrate entire Scan2Tray database to a new Supabase project
**Estimated Time:** 2-4 hours (depending on data size)

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Migration Overview](#migration-overview)
3. [Pre-Migration Checklist](#pre-migration-checklist)
4. [Step-by-Step Migration](#step-by-step-migration)
5. [Post-Migration Tasks](#post-migration-tasks)
6. [Rollback Plan](#rollback-plan)
7. [Testing Checklist](#testing-checklist)

---

## Prerequisites

### What You Need

**From Old Supabase Project:**
- Project URL
- Service Role Key (for data export)
- Anon Key
- Database password (if needed)

**From New Supabase Project:**
- Project URL
- Service Role Key
- Anon Key
- Database password

**Tools:**
- Access to Supabase Dashboard (both projects)
- SQL Editor in Supabase Dashboard
- Git (for version control)
- Node.js (for running migration scripts if needed)

---

## Migration Overview

### What Will Be Migrated

**✅ Included in This Migration:**
- Complete database schema (32 tables)
- All RLS policies
- Database functions and triggers
- Essential configuration data (subscription plans, chatbot settings)
- Edge Functions (via redeployment)

**⚠️ Requires Special Handling:**
- Auth users (passwords are hashed, requires special migration)
- Production data (organizations, orders, items)
- Storage buckets (if you have uploaded files)
- Stripe webhooks (need URL updates)

**❌ Not Migrated Automatically:**
- Environment variables (manual update required)
- DNS/domain settings
- Third-party API keys
- Deployed Edge Functions

---

## Pre-Migration Checklist

### Before You Start

- [ ] **Backup Current Database**
  ```bash
  # Export from old project using Supabase CLI or pg_dump
  # Store backup in safe location
  ```

- [ ] **Create New Supabase Project**
  - Organization: Same as old project or new
  - Region: Choose closest to your users
  - Plan: Match or upgrade from old project

- [ ] **Document Current State**
  - [ ] List all Edge Functions
  - [ ] Document environment variables
  - [ ] Note any custom configurations
  - [ ] Save Stripe webhook endpoints

- [ ] **Notify Team**
  - [ ] Schedule maintenance window
  - [ ] Inform users of potential downtime
  - [ ] Have rollback plan ready

---

## Step-by-Step Migration

### Phase 1: Schema Migration (30-60 minutes)

#### Step 1: Create Schema in New Database

1. Open new Supabase project dashboard
2. Go to **SQL Editor**
3. Run migration files in order:

```sql
-- File: 01-complete-schema.sql
-- This creates all tables, constraints, indexes, and RLS policies
-- Copy and paste entire file content
-- Click "Run"
-- Expected: ~554 lines executed successfully
```

**Verification:**
```sql
-- Check tables were created
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
-- Expected: 32 tables
```

#### Step 2: Insert Essential Data

```sql
-- File: 03-essential-data.sql
-- This inserts subscription plans, chatbot settings, help tips
-- Copy and paste entire file
-- Click "Run"
```

**Verification:**
```sql
-- Check subscription plans
SELECT name, slug, price_monthly FROM subscription_plans;
-- Expected: 2 rows (Pro and Lifetime)

-- Check chatbot knowledge base
SELECT COUNT(*) FROM chatbot_knowledge_base;
-- Expected: 6 rows
```

---

### Phase 2: User Migration (30-45 minutes)

**⚠️ IMPORTANT:** Auth users require special handling because passwords are hashed.

#### Option A: Manual User Re-registration (Recommended for Few Users)

1. Have users sign up again with same email
2. You manually migrate their data using their new user_id
3. Best for < 20 users

#### Option B: Database-Level User Migration (For Many Users)

**Note:** This requires direct database access and is complex. Contact Supabase support or use:

```bash
# Using Supabase CLI (requires both projects' connection strings)
supabase db dump --db-url OLD_DB_URL --data-only --schema auth > auth_users.sql
supabase db push --db-url NEW_DB_URL --file auth_users.sql
```

**After user migration:**
```sql
-- Verify users were migrated
SELECT COUNT(*) FROM auth.users;
-- Should match old database count
```

---

### Phase 3: Production Data Migration (1-2 hours)

#### Step 3: Export Production Data from Old Database

**Organizations Data:**
```sql
-- Run in OLD database
COPY (
  SELECT * FROM organizations
) TO STDOUT WITH CSV HEADER;
-- Save to organizations.csv
```

**Orders & Items Data:**
```sql
-- Run in OLD database
-- Export orders
COPY (
  SELECT * FROM orders
) TO STDOUT WITH CSV HEADER;

-- Export items
COPY (
  SELECT * FROM items
) TO STDOUT WITH CSV HEADER;
```

**Or use provided export script:**
```bash
cd /tmp/cc-agent/60134434/project
node export-full-data.js
# Creates SQL inserts in migration-export/ folder
```

#### Step 4: Import Production Data to New Database

```sql
-- Run in NEW database
-- Import organizations first (has dependencies)
\copy organizations FROM 'organizations.csv' WITH CSV HEADER;

-- Then orders
\copy orders FROM 'orders.csv' WITH CSV HEADER;

-- Then items
\copy items FROM 'items.csv' WITH CSV HEADER;

-- Verify counts match old database
SELECT COUNT(*) FROM organizations; -- Should match old DB
SELECT COUNT(*) FROM orders;        -- Should match old DB
SELECT COUNT(*) FROM items;         -- Should match old DB
```

---

### Phase 4: Edge Functions Migration (30-45 minutes)

#### Step 5: Redeploy All Edge Functions

**List of Edge Functions to Deploy:**
```
- stripe-checkout
- stripe-webhook
- stripe-customer-portal
- send-email
- send-welcome-email
- extract-whatnot-pdf
- generate-product-listing
- (... and ~30 more)
```

**Deployment Steps:**

1. Update Supabase project reference:
```bash
cd /tmp/cc-agent/60134434/project
# Link to new project
supabase link --project-ref NEW_PROJECT_REF
```

2. Deploy all functions:
```bash
# Deploy individual function
supabase functions deploy stripe-checkout

# Or deploy all at once
cd supabase/functions
for dir in */; do
  supabase functions deploy "${dir%/}"
done
```

**Verification:**
```bash
supabase functions list
# Should show all ~35 functions as deployed
```

---

### Phase 5: Update Application Configuration (15-30 minutes)

#### Step 6: Update Environment Variables

**File:** `.env` and `.env.production`

```bash
# OLD VALUES (keep for reference)
# VITE_SUPABASE_URL=https://OLD_PROJECT.supabase.co
# VITE_SUPABASE_ANON_KEY=OLD_ANON_KEY

# NEW VALUES
VITE_SUPABASE_URL=https://NEW_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=NEW_ANON_KEY
```

**Update in:**
- [ ] Local `.env` file
- [ ] Vercel environment variables (or your hosting platform)
- [ ] CI/CD pipelines
- [ ] Edge Function secrets (if any)

#### Step 7: Update Stripe Webhooks

1. Go to Stripe Dashboard → Developers → Webhooks
2. Update webhook endpoint URL:
   ```
   OLD: https://OLD_PROJECT.supabase.co/functions/v1/stripe-webhook
   NEW: https://NEW_PROJECT.supabase.co/functions/v1/stripe-webhook
   ```
3. Keep signing secret the same (stored in Supabase secrets)

**Or create new webhook:**
```bash
# Get webhook secret and add to Supabase
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
```

---

## Post-Migration Tasks

### Immediate Actions (Within 1 hour)

- [ ] **Test Critical Flows**
  - [ ] User login/signup
  - [ ] Order upload (CSV/PDF)
  - [ ] Scan to Tray
  - [ ] Scan to Box
  - [ ] Stripe payment (test mode)

- [ ] **Verify Data Integrity**
  ```sql
  -- Check all tables have correct row counts
  SELECT
    schemaname,
    tablename,
    n_tup_ins as inserts,
    n_tup_upd as updates,
    n_tup_del as deletes
  FROM pg_stat_user_tables
  WHERE schemaname = 'public'
  ORDER BY tablename;
  ```

- [ ] **Check RLS is Working**
  ```sql
  -- Verify RLS is enabled on all tables
  SELECT tablename, rowsecurity
  FROM pg_tables
  WHERE schemaname = 'public'
  AND rowsecurity = false;
  -- Should return 0 rows (all tables should have RLS enabled)
  ```

- [ ] **Monitor Error Logs**
  - Check Supabase logs for errors
  - Check application error tracking (Sentry, etc.)
  - Watch for failed API calls

### Within 24 Hours

- [ ] **Performance Optimization**
  - Review query performance
  - Check index usage
  - Monitor connection pool

- [ ] **User Communication**
  - [ ] Email users about any changes
  - [ ] Update documentation
  - [ ] Update support materials

- [ ] **Backup New Database**
  ```bash
  # Create first backup of new database
  supabase db dump > backup-after-migration-$(date +%Y%m%d).sql
  ```

### Within 1 Week

- [ ] **Decommission Old Database** (if all working)
  - Keep backup for 30 days
  - Cancel old Supabase subscription
  - Archive old project

- [ ] **Update Documentation**
  - Update internal wikis
  - Update setup guides
  - Update API documentation

---

## Rollback Plan

### If Migration Fails

**Option 1: Immediate Rollback (< 1 hour into migration)**

1. **Revert environment variables**:
   ```bash
   # In .env and Vercel
   VITE_SUPABASE_URL=https://OLD_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=OLD_ANON_KEY
   ```

2. **Redeploy application** with old config

3. **Revert Stripe webhooks** to old URL

4. **Notify users** of temporary issues

**Option 2: Partial Rollback (After data migration started)**

1. Keep new database but revert application
2. Sync any new data from old to new database
3. Debug issues in new database while old is live
4. Re-attempt cutover when ready

### Emergency Contacts

- **Supabase Support:** https://supabase.com/support
- **Team Lead:** [Your contact]
- **Database Admin:** [Your contact]

---

## Testing Checklist

### Pre-Production Testing

Run these tests in NEW database before going live:

- [ ] **Authentication**
  - [ ] Login with existing user
  - [ ] Sign up new user
  - [ ] Password reset
  - [ ] Logout

- [ ] **Core Workflows**
  - [ ] Upload CSV orders
  - [ ] Upload PDF postage
  - [ ] Scan item to tray
  - [ ] Scan item to box
  - [ ] Complete order

- [ ] **Multi-Tenancy**
  - [ ] User A cannot see User B's data
  - [ ] Organization isolation working
  - [ ] RLS policies enforced

- [ ] **Integrations**
  - [ ] Stripe checkout works
  - [ ] Stripe webhook received
  - [ ] Email sending works
  - [ ] Chatbot responds

- [ ] **Edge Functions**
  - [ ] All functions accessible
  - [ ] No 500 errors
  - [ ] Response times acceptable

### Production Smoke Tests (After Go-Live)

- [ ] **Critical Path (5 minutes)**
  - [ ] Login
  - [ ] Upload test order
  - [ ] Scan 1 item
  - [ ] Pack 1 item
  - [ ] Complete test order

- [ ] **Monitor for 1 Hour**
  - [ ] No error spikes
  - [ ] Response times normal
  - [ ] No user complaints

---

## Migration Files Reference

All migration files are in: `/tmp/cc-agent/60134434/project/migration-export/`

**Files Provided:**

1. **00-MIGRATION-GUIDE.md** - This guide
2. **01-complete-schema.sql** - Full database schema (554 lines)
3. **02-rls-policies.sql** - RLS policies reference
4. **03-essential-data.sql** - Config data (plans, chatbot, help tips)
5. **04-update-env.sh** - Script to update environment variables
6. **05-edge-functions-deploy.sh** - Script to redeploy all Edge Functions

---

## Support & Resources

### Documentation
- [Supabase Migrations Guide](https://supabase.com/docs/guides/cli/local-development)
- [Database Dump & Restore](https://supabase.com/docs/guides/database/postgres/pg-dump)
- [Edge Functions Deployment](https://supabase.com/docs/guides/functions)

### Common Issues

**Issue:** "relation already exists"
**Solution:** Drop and recreate, or use `IF NOT EXISTS` (already in migrations)

**Issue:** "RLS policy violated"
**Solution:** Check user has correct org_id and is in organization_members

**Issue:** "Foreign key constraint violation"
**Solution:** Import tables in correct order (organizations → orders → items)

**Issue:** "Function not found"
**Solution:** Re-run function creation scripts or check schema

---

## Success Criteria

Migration is complete when:

- ✅ All tables exist with correct row counts
- ✅ All RLS policies are active and enforced
- ✅ Users can login and access only their data
- ✅ All Edge Functions deployed and working
- ✅ Application connects to new database
- ✅ Critical workflows tested successfully
- ✅ No errors in logs for 1 hour
- ✅ Team confirms everything working

---

## Next Steps

After successful migration:

1. **Monitor for 24-48 hours** before decommissioning old database
2. **Gather feedback** from team and users
3. **Document any issues** encountered for future reference
4. **Update runbooks** with new database details
5. **Schedule post-mortem** meeting if needed

---

**Good luck with your migration!** 🚀

For questions or issues, contact: hello@scan2tray.com
