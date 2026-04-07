#!/bin/bash
# Deploy extract-whatnot-pdf with JWT verification disabled

# The function files are already in the correct location
# We just need to redeploy with the --no-verify-jwt flag

echo "Deploying extract-whatnot-pdf function with JWT verification disabled..."
echo "Function files location: supabase/functions/extract-whatnot-pdf/"
echo ""
echo "Files to deploy:"
ls -lh supabase/functions/extract-whatnot-pdf/

echo ""
echo "This function will be accessible without JWT verification"
echo "for internal service-to-service calls."
