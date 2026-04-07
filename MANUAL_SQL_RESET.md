# Manual SQL Reset - FASTEST SOLUTION

## Issue
CLI commands are timing out. Manual SQL execution via Supabase Dashboard is faster and more reliable.

## ⚡ Quick Solution (5 minutes)

### Step 1: Go to SQL Editor
https://supabase.com/dashboard/project/kavbqxtzynkzzpjpdnax/sql/new

### Step 2: Drop Everything (Copy & Run This)

```sql
-- Drop all public tables (this preserves auth.users)
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public')
    LOOP
        EXECUTE 'DROP TABLE IF EXISTS public.' || quote_ident(r.tablename) || ' CASCADE';
    END LOOP;
END $$;

-- Drop all functions
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT proname, oidvectortypes(proargtypes) as argtypes
              FROM pg_proc INNER JOIN pg_namespace ON pg_proc.pronamespace = pg_namespace.oid
              WHERE pg_namespace.nspname = 'public' AND prokind = 'f')
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS public.' || quote_ident(r.proname) || '(' || r.argtypes || ') CASCADE';
    END LOOP;
END $$;

-- Drop all triggers
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT trigger_name, event_object_table
              FROM information_schema.triggers
              WHERE trigger_schema = 'public')
    LOOP
        EXECUTE 'DROP TRIGGER IF EXISTS ' || quote_ident(r.trigger_name) || ' ON public.' || quote_ident(r.event_object_table) || ' CASCADE';
    END LOOP;
END $$;
```

### Step 3: Create Complete Schema

Now run the comprehensive migration file. Go to:
https://supabase.com/dashboard/project/kavbqxtzynkzzpjpdnax/sql/new

**File to copy:** `supabase/migrations/20251120111737_20251120_create_full_schema_from_old_db.sql`

This file contains:
- All 32 table definitions with `IF NOT EXISTS`
- All indexes
- All RLS policies
- All functions and triggers
- Complete schema ready to use

Just copy the entire file contents and click RUN.

### Step 4: Add Essential Data

Run this file: `migration-export/03-essential-data.sql`

This inserts:
- 2 subscription plans (Pro & Lifetime)
- Default configuration data

### Step 5: Verify

```sql
-- Check tables created
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = 'public';
-- Expected: 32+

-- Check subscription plans
SELECT name, price_monthly FROM subscription_plans;
-- Expected: 2 rows (Pro, Lifetime)

-- Check RLS enabled
SELECT tablename FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = true;
-- Expected: All 32 tables
```

## ✅ Done!

Your database is now ready. Test by:
1. Sign up a new user via your app
2. Should auto-create organization
3. Should create trial subscription
4. Can now create orders

## Why Manual SQL Is Better Here

- **Faster**: No CLI overhead, direct execution
- **Reliable**: No network timeouts
- **Clear**: See exactly what's happening
- **Complete**: One comprehensive file has everything

## Files You Need

1. **Drop script**: See Step 2 above
2. **Schema**: `supabase/migrations/20251120111737_20251120_create_full_schema_from_old_db.sql`
3. **Data**: `migration-export/03-essential-data.sql`

## Alternative: CLI (If it works later)

```bash
export SUPABASE_ACCESS_TOKEN="SUPABASE_ACCESS_TOKEN_REDACTED"

# Option 1: Reset and push (if CLI works)
npx supabase db reset --linked
npx supabase db push --linked

# Option 2: Just the comprehensive migration
npx supabase db execute --file supabase/migrations/20251120111737_20251120_create_full_schema_from_old_db.sql
```

But right now, manual SQL is your fastest path to success!

---

**Total Time**: 5 minutes
**Result**: Fully functional database with all tables, RLS, and data
