#!/bin/bash

export SUPABASE_ACCESS_TOKEN="SUPABASE_ACCESS_TOKEN_REDACTED"

echo "=========================================="
echo "Applying Complete Schema Migration"
echo "=========================================="
echo ""
echo "This will run the comprehensive schema file that:"
echo "  - Creates all 32 tables with IF NOT EXISTS"
echo "  - Sets up RLS policies"
echo "  - Creates functions and triggers"
echo ""

# Use the comprehensive migration file
MIGRATION_FILE="supabase/migrations/20251120111737_20251120_create_full_schema_from_old_db.sql"

echo "Applying: $MIGRATION_FILE"
echo ""

# Apply using supabase CLI db execute
npx supabase db execute --linked --file "$MIGRATION_FILE"

echo ""
echo "=========================================="
echo "Schema Applied!"
echo "=========================================="
echo ""
echo "Next: Apply essential data"
echo "  File: migration-export/03-essential-data.sql"
