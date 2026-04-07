# Scan2Tray Database Migration Package

**Generated:** November 21, 2025
**Purpose:** Complete database migration to new Supabase project

---

## 📦 Package Contents

This folder contains everything you need to migrate your Scan2Tray database to a new Supabase project:

### Documentation
- **00-MIGRATION-GUIDE.md** - Comprehensive step-by-step migration guide (13KB)

### SQL Migration Files
- **01-complete-schema.sql** - Complete database schema with all tables, constraints, indexes, RLS policies (23KB)
- **02-rls-policies.sql** - RLS policies reference (1.3KB)
- **03-essential-data.sql** - Essential configuration data (subscription plans, chatbot settings, help tips) (7.9KB)

### Helper Scripts
- **04-update-env.sh** - Script to update environment variables (2.9KB)
- **05-edge-functions-deploy.sh** - Script to deploy all Edge Functions (3.7KB)

---

## 🚀 Quick Start

### Step 1: Read the Migration Guide
```bash
cat 00-MIGRATION-GUIDE.md
```

### Step 2: Run Schema Migration
1. Open new Supabase project SQL Editor
2. Copy content of `01-complete-schema.sql`
3. Paste and run

### Step 3: Insert Essential Data
1. Copy content of `03-essential-data.sql`
2. Paste and run in SQL Editor

### Step 4: Update Environment Variables
```bash
./04-update-env.sh
```

### Step 5: Deploy Edge Functions
```bash
./05-edge-functions-deploy.sh
```

---

## 📊 What Gets Migrated

### ✅ Automatically Migrated
- **32 database tables** with full schema
- **All RLS policies** (multi-tenant security)
- **Database functions** and triggers
- **Essential configuration**:
  - 2 subscription plans (Pro & Lifetime)
  - 6 chatbot knowledge base entries
  - 3 help tips
  - Chatbot settings

### ⚠️ Requires Manual Steps
- **Auth users** (follow guide for user migration)
- **Production data** (organizations, orders, items)
- **Edge Functions** (use deployment script)
- **Environment variables** (use update script)
- **Stripe webhooks** (update URL)

### ❌ Not Included
- Storage buckets (if you have file uploads)
- Third-party API keys
- Custom DNS settings
- Vercel/deployment configurations

---

## 📋 File Execution Order

**CRITICAL:** Run files in this exact order:

1. **01-complete-schema.sql** → Creates all tables
2. **03-essential-data.sql** → Inserts config data
3. **04-update-env.sh** → Updates environment variables
4. **05-edge-functions-deploy.sh** → Deploys Edge Functions

---

## 🛠️ System Requirements

### Required Tools
- **Supabase CLI** (for Edge Functions)
  ```bash
  npm install -g supabase
  ```
- **SQL Editor** access (Supabase Dashboard)
- **Bash shell** (for scripts - Linux/Mac/WSL)

### Access Needed
- **Old Project:** Service role key (for data export)
- **New Project:** Admin access + service role key
- **Stripe:** Dashboard access (for webhook updates)

---

## 📈 Database Statistics

### Schema Size
- **Tables:** 32
- **RLS Policies:** 90+
- **Functions:** 9
- **Triggers:** 1 (auth.users signup handler)
- **Indexes:** Multiple per table
- **Foreign Keys:** 30+ relationships

### Estimated Migration Time
- **Schema Setup:** 5-10 minutes
- **Data Migration:** 30-120 minutes (depends on data size)
- **Edge Functions:** 15-30 minutes
- **Testing:** 60+ minutes
- **Total:** 2-4 hours

---

## 🔒 Security Checklist

Before migration:
- [ ] Backup old database
- [ ] Secure service role keys
- [ ] Schedule maintenance window
- [ ] Notify team and users

After migration:
- [ ] Verify RLS is enabled on all tables
- [ ] Test multi-tenant isolation
- [ ] Rotate keys if needed
- [ ] Update webhook signing secrets
- [ ] Monitor for unauthorized access attempts

---

## ⚠️ Important Notes

### Multi-Tenant Isolation
- **CRITICAL:** Every table with `org_id` must filter by organization
- All RLS policies enforce organization boundaries
- Test with multiple organizations before go-live

### Data Integrity
- Foreign key constraints are enforced
- Import order matters: organizations → orders → items
- Verify row counts match old database

### Stripe Integration
- **Webhook URL** must be updated in Stripe Dashboard
- **Signing secret** stays the same (stored in Supabase secrets)
- Test webhook delivery after migration

### Edge Functions
- All ~35 functions need redeployment
- Use provided script for batch deployment
- Verify JWT settings match old project

---

## 🆘 Troubleshooting

### Common Issues

**"relation already exists"**
- Solution: Drop table and re-run, or use `IF NOT EXISTS` (already in SQL)

**"foreign key constraint violated"**
- Solution: Import tables in correct order (see guide)

**"permission denied for table"**
- Solution: Check RLS policies and user organization membership

**"function not found"**
- Solution: Re-run schema creation or check function definitions

**Edge Function deployment fails**
- Solution: Check Supabase CLI is logged in: `supabase login`

---

## 📞 Support

### Need Help?
- **Email:** hello@scan2tray.com
- **Supabase Support:** https://supabase.com/support
- **Documentation:** See 00-MIGRATION-GUIDE.md

### Report Issues
If you encounter problems:
1. Check the detailed migration guide
2. Verify all prerequisites are met
3. Review Supabase logs for errors
4. Contact support with error details

---

## ✅ Migration Success Checklist

Migration is complete when:
- [ ] All tables created (32 tables)
- [ ] Row counts match old database
- [ ] RLS policies active and enforced
- [ ] Users can login
- [ ] Multi-tenant isolation working
- [ ] Edge Functions deployed (~35 functions)
- [ ] Application connects successfully
- [ ] Critical workflows tested
- [ ] No errors in logs for 1 hour
- [ ] Team confirms everything working

---

## 📝 Changelog

**Version 1.0 - November 21, 2025**
- Initial migration package
- Complete schema export
- Essential data included
- Helper scripts provided
- Comprehensive documentation

---

## 🎯 Next Steps After Migration

1. **Monitor for 24-48 hours** before decommissioning old database
2. **Gather feedback** from team and users
3. **Document lessons learned**
4. **Update runbooks** with new details
5. **Create backup schedule** for new database
6. **Archive old project** after 30 days

---

**Good luck with your migration!** 🚀

Generated by Scan2Tray Migration Tool v1.0
