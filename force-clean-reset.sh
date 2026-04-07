#!/bin/bash

export SUPABASE_ACCESS_TOKEN="SUPABASE_ACCESS_TOKEN_REDACTED"

echo "Force cleaning database by using only the comprehensive migration..."
echo ""

# Move old migrations temporarily
echo "1. Backing up old migrations..."
mkdir -p supabase/migrations-backup
mv supabase/migrations/*.sql supabase/migrations-backup/ 2>/dev/null || true

# Copy only the comprehensive migration
echo "2. Using comprehensive migration only..."
cp supabase/migrations-backup/20251120111737_20251120_create_full_schema_from_old_db.sql supabase/migrations/

# Reset and push
echo "3. Resetting database..."
echo "y" | npx supabase db reset --linked

echo ""
echo "4. Restoring all migrations..."
mv supabase/migrations-backup/*.sql supabase/migrations/
rmdir supabase/migrations-backup

echo ""
echo "✅ Clean reset complete!"
echo ""
echo "To apply remaining migrations, run:"
echo "  npx supabase db push --linked"
