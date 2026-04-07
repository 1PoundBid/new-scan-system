import { createClient } from '@supabase/supabase-js';
import { readFileSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve, join } from 'path';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const envContent = readFileSync(resolve(__dirname, '.env'), 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const match = line.match(/^([^=]+)=(.+)$/);
  if (match) {
    env[match[1].trim()] = match[2].trim();
  }
});

// Connect using direct database URL
const connectionString = `postgresql://postgres.kavbqxtzynkzzpjpdnax:[PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres`;

console.log('Note: This script requires the database password.');
console.log('You need to use Supabase CLI or Management Console to run migrations.\n');
console.log('Listing migration files to run:\n');

const migrationsDir = resolve(__dirname, 'supabase/migrations');
const files = readdirSync(migrationsDir)
  .filter(f => f.endsWith('.sql'))
  .sort();

console.log(`Found ${files.length} migration files:\n`);
files.forEach((file, idx) => {
  console.log(`${idx + 1}. ${file}`);
});

console.log('\n=== How to run migrations ===');
console.log('Option 1: Use Supabase Dashboard');
console.log('  - Go to: https://supabase.com/dashboard/project/kavbqxtzynkzzpjpdnax/editor');
console.log('  - Open SQL Editor');
console.log('  - Copy and paste each migration file content');
console.log('  - Run them in order\n');

console.log('Option 2: Use Supabase CLI with access token');
console.log('  - Set SUPABASE_ACCESS_TOKEN environment variable');
console.log('  - Run: npx supabase db push --linked\n');
