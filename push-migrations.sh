#!/bin/bash

# Read service role key from .env
SERVICE_ROLE_KEY=$(grep SUPABASE_ACCESS_TOKEN .env | cut -d '=' -f2)

# Construct database URL (percent-encoded)
DB_URL="postgresql://postgres.kavbqxtzynkzzpjpdnax:${SERVICE_ROLE_KEY}@aws-1-eu-west-1.pooler.supabase.com:5432/postgres"

# Push migrations
echo "Pushing migrations to kavbqxtzynkzzpjpdnax..."
npx supabase db push --db-url "$DB_URL" --include-all

echo "Done!"
