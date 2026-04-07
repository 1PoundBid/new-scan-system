# DATABASE STATUS - SCAN2TRAY

> **NOTE:** For AI assistants editing this project, see [AI_EDITING_RULES.md](./AI_EDITING_RULES.md) for mandatory rules about Supabase configuration.

## ✅ CURRENT PRODUCTION DATABASE (ACTIVE)

**Project Name:** scan2tray-production
**Project Reference:** `yehwlmracvnxuovfbvgx`
**URL:** `https://yehwlmracvnxuovfbvgx.supabase.co`

**Status:** ACTIVE - This is the ONLY database the application uses
**Date Switched:** 2025-11-20

### Environment Variables (Configured)
```
VITE_SUPABASE_URL=https://yehwlmracvnxuovfbvgx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaHdsbXJhY3ZueHVvdmZidmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM1NTYzMTYsImV4cCI6MjA3OTEzMjMxNn0.UULLQtJbFpkPHUr1bFmaZjMwx_rDSvm1pZ1fxbsiWI0
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaHdsbXJhY3ZueHVvdmZidmd4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzU1NjMxNiwiZXhwIjoyMDc5MTMyMzE2fQ.9IMWV8xkdH-B5c9fQWmthJz6WLSqvX8uY4x0UOF2pm4
```

### Application Configuration
- Location: `src/lib/supabase.ts`
- Configuration: Uses environment variables ONLY
- No hard-coded URLs or keys ✅

---

## ❌ LEGACY DATABASE (DO NOT USE)

**Project Name:** (Auto-created by Bolt/Anthropic)
**Project Reference:** `hpuierheanowsoqecryb`
**URL:** `https://hpuierheanowsoqecryb.supabase.co`

**Status:** LEGACY - NO LONGER IN USE
**Deprecated:** 2025-11-20

### Important Notes
- This database was automatically created by Bolt/Anthropic
- All data has been exported and migrated to the NEW database
- DO NOT point the application to this database
- DO NOT modify `.env` to use this database
- This project should be archived or deleted

### Migration Files (For Reference Only)
The following files in the project root contain references to the OLD database:
- `export-full-data.js` - Export script (one-time use)
- `migrate-data.js` - Migration script (one-time use)
- `migrate-data-sql.js` - SQL generation (one-time use)

These files are for historical reference and should NOT be run again.

---

## 🔒 SECURITY & ACCESS CONTROL

### Critical Rules
1. **NEVER** change `VITE_SUPABASE_URL` back to the old database
2. **NEVER** hard-code Supabase URLs or keys in source code
3. **ALWAYS** use environment variables for configuration
4. **NEVER** commit `.env` files to version control

### MCP Tool Configuration
The Supabase MCP tool is configured to connect to the NEW database automatically.

---

## 📊 DATABASE MIGRATION HISTORY

### 2025-11-20: Initial Migration
- **From:** `hpuierheanowsoqecryb` (auto-created)
- **To:** `yehwlmracvnxuovfbvgx` (scan2tray-production)
- **Method:** Full schema + data export/import
- **Data Exported:**
  - 9 organizations
  - 221 orders
  - 1,227 items
  - 122 scan logs
  - 119 item history records
  - 8 users
  - Total: 1,815 rows

### Export Files Created
1. `create-schema-from-old-db.sql` - Schema creation
2. `data-core.sql` - Core configuration
3. `data-rls-protected.sql` - User & member data
4. `data-transactional-full.sql` - Orders, items, logs

---

## ⚠️ IMPORTANT REMINDERS FOR FUTURE EDITS

### For Developers
- The application ONLY uses `yehwlmracvnxuovfbvgx`
- Check `.env` before making database changes
- Use MCP tools for database operations
- Test locally before deploying

### For AI Assistants / Bolt
- Do NOT auto-detect or override database settings
- Treat `yehwlmracvnxuovfbvgx` as the single source of truth
- If asked about Supabase config, always refer to this file first
- Never suggest reverting to the old database
- The old database `hpuierheanowsoqecryb` is LEGACY and must NOT be used

---

## 📝 CHANGE LOG

### 2025-11-20
- ✅ Switched application to NEW Supabase project
- ✅ Updated `.env` with new credentials
- ✅ Added `SUPABASE_SERVICE_ROLE_KEY` to `.env`
- ✅ Verified no hard-coded URLs in application code
- ✅ Updated this DATABASE_STATUS.md file
- ✅ Marked old database as LEGACY

---

**Last Updated:** 2025-11-20
**Maintained By:** Development Team
**Status:** Production Active
