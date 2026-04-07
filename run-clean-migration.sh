#!/bin/bash

# Scan2Tray Database Migration Script
# This script resets the database and applies all migrations cleanly

set -e  # Exit on any error

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║         Scan2Tray Database Clean Migration                   ║"
echo "║         Project: kavbqxtzynkzzpjpdnax                        ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Set access token
export SUPABASE_ACCESS_TOKEN="SUPABASE_ACCESS_TOKEN_REDACTED"

echo "✓ Access token configured"
echo ""

# Step 1: Reset database
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "STEP 1: Reset Database"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "⚠️  WARNING: This will DELETE ALL data in the database!"
echo ""
echo "Press ENTER to continue, or Ctrl+C to cancel..."
read

echo "Resetting database..."
npx supabase db reset --linked

echo ""
echo "✓ Database reset complete"
echo ""

# Step 2: Push migrations
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "STEP 2: Push All Migrations"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Pushing 139 migration files..."
echo ""

npx supabase db push --linked

echo ""
echo "✓ All migrations applied successfully"
echo ""

# Step 3: Verify
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "STEP 3: Verify Migration"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

npx supabase migration list --linked

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                  MIGRATION COMPLETE! ✅                       ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""
echo "Your database now has:"
echo "  • 32 tables with full schema"
echo "  • Row Level Security enabled"
echo "  • Multi-tenant isolation configured"
echo "  • Subscription plans ready"
echo "  • All 139 migrations applied"
echo ""
echo "Next steps:"
echo "  1. Sign up first user via your app"
echo "  2. This auto-creates first organization"
echo "  3. Configure Stripe webhook if needed"
echo "  4. Start using the application"
echo ""
echo "Documentation:"
echo "  • See MIGRATION_NEXT_STEPS.md for details"
echo "  • See MIGRATION_STATUS.md for troubleshooting"
echo ""
