#!/bin/bash

# =====================================================
# SCAN2TRAY - ENVIRONMENT VARIABLE UPDATE SCRIPT
# =====================================================
# This script helps update environment variables for new database
# Run this after creating new Supabase project
# =====================================================

echo "🔧 Scan2Tray Environment Variable Updater"
echo "=========================================="
echo ""

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found. Creating from .env.example..."
    cp .env.example .env
fi

echo "Please provide your NEW Supabase project details:"
echo ""

# Get new values
read -p "New Supabase URL (e.g., https://xxx.supabase.co): " NEW_URL
read -p "New Supabase Anon Key: " NEW_ANON_KEY

# Validate inputs
if [ -z "$NEW_URL" ] || [ -z "$NEW_ANON_KEY" ]; then
    echo "❌ Error: URL and Anon Key are required"
    exit 1
fi

# Backup current .env
echo ""
echo "📦 Creating backup of current .env..."
cp .env .env.backup.$(date +%Y%m%d_%H%M%S)
echo "✅ Backup created: .env.backup.$(date +%Y%m%d_%H%M%S)"

# Update .env file
echo ""
echo "📝 Updating .env file..."
sed -i.tmp "s|VITE_SUPABASE_URL=.*|VITE_SUPABASE_URL=$NEW_URL|" .env
sed -i.tmp "s|VITE_SUPABASE_ANON_KEY=.*|VITE_SUPABASE_ANON_KEY=$NEW_ANON_KEY|" .env
rm .env.tmp

echo "✅ .env file updated successfully!"
echo ""

# Show what was changed
echo "📋 New configuration:"
echo "   VITE_SUPABASE_URL=$NEW_URL"
echo "   VITE_SUPABASE_ANON_KEY=$NEW_ANON_KEY"
echo ""

# Reminder for other locations
echo "⚠️  IMPORTANT: Also update environment variables in:"
echo "   1. Vercel (or your hosting platform)"
echo "   2. CI/CD pipelines"
echo "   3. Edge Function secrets (if any custom ones)"
echo "   4. Team member local .env files"
echo ""

# Ask about Vercel
read -p "Would you like help updating Vercel? (y/n): " UPDATE_VERCEL

if [ "$UPDATE_VERCEL" = "y" ] || [ "$UPDATE_VERCEL" = "Y" ]; then
    echo ""
    echo "📦 To update Vercel environment variables:"
    echo "   1. Go to: https://vercel.com/your-team/scan2tray/settings/environment-variables"
    echo "   2. Update VITE_SUPABASE_URL to: $NEW_URL"
    echo "   3. Update VITE_SUPABASE_ANON_KEY to: $NEW_ANON_KEY"
    echo "   4. Redeploy your application"
    echo ""
    echo "Or use Vercel CLI:"
    echo "   vercel env rm VITE_SUPABASE_URL production"
    echo "   vercel env add VITE_SUPABASE_URL production"
    echo "   # Paste: $NEW_URL"
    echo ""
    echo "   vercel env rm VITE_SUPABASE_ANON_KEY production"
    echo "   vercel env add VITE_SUPABASE_ANON_KEY production"
    echo "   # Paste: $NEW_ANON_KEY"
fi

echo ""
echo "✅ Environment configuration complete!"
echo ""
echo "🎯 Next steps:"
echo "   1. Test locally: npm run dev"
echo "   2. Verify connection to new database"
echo "   3. Deploy to production when ready"
echo ""
