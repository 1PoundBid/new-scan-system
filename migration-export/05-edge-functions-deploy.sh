#!/bin/bash

# =====================================================
# SCAN2TRAY - EDGE FUNCTIONS DEPLOYMENT SCRIPT
# =====================================================
# This script deploys all Edge Functions to new Supabase project
# Run this after linking to new project
# =====================================================

set -e  # Exit on any error

echo "🚀 Scan2Tray Edge Functions Deployment"
echo "======================================="
echo ""

# Check if supabase CLI is available (via npx or global)
if ! command -v supabase &> /dev/null; then
    echo "⚠️  Global Supabase CLI not found, using npx..."
    SUPABASE_CMD="npx supabase"
else
    SUPABASE_CMD="supabase"
fi

echo "✅ Using Supabase CLI: $SUPABASE_CMD"

# Check if we're in the project root
if [ ! -d "supabase/functions" ]; then
    echo "❌ Error: supabase/functions directory not found"
    echo "   Please run this script from the project root"
    exit 1
fi

echo "📦 Checking Supabase project link..."
if ! $SUPABASE_CMD status &> /dev/null; then
    echo "⚠️  Not linked to a Supabase project"
    echo ""
    read -p "Enter your NEW Supabase project reference ID: " PROJECT_REF
    echo ""
    echo "🔗 Linking to project..."
    $SUPABASE_CMD link --project-ref "$PROJECT_REF"
fi

echo "✅ Project linked successfully"
echo ""

# List of Edge Functions to deploy
FUNCTIONS=(
    "backup-database"
    "clear-all-orders"
    "enforce-data-retention"
    "extract-whatnot-pdf"
    "generate-product-listing"
    "generate-report-export"
    "jobs-ack"
    "jobs-next"
    "manual-send"
    "outbound-send-reply"
    "process-email-queue"
    "process-message"
    "process-subscription-renewals"
    "reset-monthly-usage"
    "retry-failed-payments"
    "run-custom-report"
    "send-broadcast-email"
    "send-email"
    "send-scheduled-reports"
    "send-team-invitation"
    "send-trial-reminders"
    "send-welcome-email"
    "stripe-cancel-subscription"
    "stripe-checkout"
    "stripe-customer-portal"
    "stripe-reactivate-subscription"
    "stripe-update-subscription"
    "stripe-webhook"
    "system-health-check"
    "test-stripe-config"
    "webhooks-inbound"
    "whatnot-categorize-message"
    "whatnot-check-messages"
    "whatnot-notify"
    "whatnot-send-reply"
)

TOTAL=${#FUNCTIONS[@]}
CURRENT=0
FAILED=()

echo "📋 Found $TOTAL Edge Functions to deploy"
echo ""

read -p "Deploy all functions? (y/n): " CONFIRM
if [ "$CONFIRM" != "y" ] && [ "$CONFIRM" != "Y" ]; then
    echo "❌ Deployment cancelled"
    exit 0
fi

echo ""
echo "🚀 Starting deployment..."
echo ""

# Deploy each function
for FUNC in "${FUNCTIONS[@]}"; do
    CURRENT=$((CURRENT + 1))
    echo "[$CURRENT/$TOTAL] Deploying $FUNC..."

    if $SUPABASE_CMD functions deploy "$FUNC" --no-verify-jwt 2>&1 | grep -q "Error"; then
        echo "   ❌ Failed"
        FAILED+=("$FUNC")
    else
        echo "   ✅ Success"
    fi
    echo ""
done

# Summary
echo ""
echo "========================================="
echo "📊 Deployment Summary"
echo "========================================="
echo "Total functions: $TOTAL"
echo "Successful: $((TOTAL - ${#FAILED[@]}))"
echo "Failed: ${#FAILED[@]}"
echo ""

if [ ${#FAILED[@]} -gt 0 ]; then
    echo "❌ Failed functions:"
    for FUNC in "${FAILED[@]}"; do
        echo "   - $FUNC"
    done
    echo ""
    echo "To retry failed functions:"
    echo "   $SUPABASE_CMD functions deploy FUNCTION_NAME"
    exit 1
else
    echo "✅ All functions deployed successfully!"
fi

echo ""
echo "🎯 Next steps:"
echo "   1. Test Edge Functions in Supabase Dashboard"
echo "   2. Update Stripe webhook URL (if applicable)"
echo "   3. Verify function logs for any errors"
echo ""

# List deployed functions
echo "📋 Listing deployed functions..."
echo ""
$SUPABASE_CMD functions list

echo ""
echo "✅ Deployment complete!"
echo ""
