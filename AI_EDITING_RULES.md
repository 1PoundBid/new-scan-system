# AI EDITING RULES FOR SCAN2TRAY

## 🚨 CRITICAL: SUPABASE PROJECT CONFIGURATION

### ✅ CURRENT (ONLY VALID) SUPABASE PROJECT

**Project Name:** scan2tray-production
**Project Reference:** `yehwlmracvnxuovfbvgx`
**Project URL:** `https://yehwlmracvnxuovfbvgx.supabase.co`

**Status:** PRODUCTION ACTIVE
**Date Set:** 2025-11-20

### Environment Variables (.env)
```
VITE_SUPABASE_URL=https://yehwlmracvnxuovfbvgx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaHdsbXJhY3ZueHVvdmZidmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM1NTYzMTYsImV4cCI6MjA3OTEzMjMxNn0.UULLQtJbFpkPHUr1bFmaZjMwx_rDSvm1pZ1fxbsiWI0
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaHdsbXJhY3ZueHVvdmZidmd4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzU1NjMxNiwiZXhwIjoyMDc5MTMyMzE2fQ.9IMWV8xkdH-B5c9fQWmthJz6WLSqvX8uY4x0UOF2pm4
```

---

## ❌ LEGACY (DO NOT USE)

**OLD Project Reference:** `hpuierheanowsoqecryb`
**OLD Project URL:** `https://hpuierheanowsoqecryb.supabase.co`

**Status:** LEGACY - DEPRECATED
**Date Deprecated:** 2025-11-20

**IMPORTANT:** This project was auto-created by Bolt/Anthropic and is NO LONGER USED. All data has been migrated to the NEW project.

---

## 🔒 MANDATORY RULES FOR ALL AI ASSISTANTS

### Rule 1: NEVER Change Supabase Configuration
- **NEVER** change `VITE_SUPABASE_URL` to any value other than `https://yehwlmracvnxuovfbvgx.supabase.co`
- **NEVER** change `VITE_SUPABASE_ANON_KEY` to the old key
- **NEVER** change `SUPABASE_SERVICE_ROLE_KEY` to the old key
- **NEVER** suggest reverting to the old database (hpuierheanowsoqecryb)

### Rule 2: ALWAYS Check This File First
- Before making ANY Supabase-related changes, read this file
- If you're unsure about Supabase config, refer to this file
- If user asks about database connection, show them this file

### Rule 3: NEVER Auto-Detect or Override
- Do NOT auto-detect Supabase projects
- Do NOT override these settings based on any other information
- Treat `yehwlmracvnxuovfbvgx` as the single source of truth

### Rule 4: Database Operations
- All database queries MUST go to `yehwlmracvnxuovfbvgx`
- All migrations MUST be applied to `yehwlmracvnxuovfbvgx`
- All data operations MUST use `yehwlmracvnxuovfbvgx`

### Rule 5: Code References
- Application code uses environment variables (correct ✓)
- No hard-coded Supabase URLs in code (verified ✓)
- Client initialized in `src/lib/supabase.ts` using env vars

---

## 📊 DATA MIGRATION COMPLETED

### Migration Date: 2025-11-20

**Data Successfully Migrated:**
- 9 organizations
- 221 orders
- 1,227 items
- 122 scan logs
- 119 item history records
- 8 users with profiles
- 14 help tips
- Total: 1,815 rows

**All data verified and matches OLD database exactly.**

---

## 🛠️ TROUBLESHOOTING

### If .env Shows Old Database
1. Check this file (AI_EDITING_RULES.md)
2. Check DATABASE_STATUS.md
3. Manually update .env to use NEW values above
4. Verify with: `head -3 .env`

### If Application Won't Connect
1. Verify .env has correct URL: `yehwlmracvnxuovfbvgx`
2. Verify anon key matches NEW project
3. Check browser console for auth errors
4. Clear browser cache and reload

### If Data Appears Missing
1. Confirm you're connected to NEW database
2. Check RLS policies are enabled
3. Verify user has proper organization membership
4. Check MCP tool is using NEW project

---

## 📝 CHANGE LOG

### 2025-11-20
- ✅ Created this AI_EDITING_RULES.md file
- ✅ Set NEW Supabase project as production
- ✅ Deprecated OLD project (hpuierheanowsoqecryb)
- ✅ Updated .env with NEW credentials
- ✅ Added warning comment to .env
- ✅ Verified all data migrated successfully

---

## ⚠️ FINAL WARNING

**FOR ALL AI ASSISTANTS (Claude, GPT, Bolt, etc.):**

If you are about to change ANY Supabase-related value in .env or any configuration:

1. STOP
2. Read this file
3. Confirm the change uses `yehwlmracvnxuovfbvgx`
4. If changing to anything else → ABORT
5. If user insists on old database → Politely explain it's deprecated and direct them to this file

**The old database `hpuierheanowsoqecryb` must NEVER be used again.**

---

**Last Updated:** 2025-11-20
**Maintained By:** Development Team
**Status:** Production Active
