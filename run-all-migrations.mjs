#!/usr/bin/env node

import { createClient } from '@supabase/supabase-js';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

// Read .env file
const envContent = readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const match = line.match(/^([^=]+)=(.+)$/);
  if (match) {
    env[match[1].trim()] = match[2].trim();
  }
});

const supabaseUrl = env.VITE_SUPABASE_URL;
const serviceRoleKey = env.SUPABASE_ACCESS_TOKEN;

console.log('Connecting to:', supabaseUrl);
console.log('Using service role key for admin access\n');

// Create admin client with service role key
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function runMigrations() {
  const migrationsDir = 'supabase/migrations';
  const files = readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  console.log(`Found ${files.length} migration files\n`);

  let successCount = 0;
  let failCount = 0;
  let skipCount = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const filePath = join(migrationsDir, file);

    console.log(`[${i + 1}/${files.length}] ${file}`);

    try {
      const sql = readFileSync(filePath, 'utf-8');

      // Execute SQL using the REST API's rpc endpoint
      // Note: This requires a custom function or we use the query API
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${serviceRoleKey}`,
          'apikey': serviceRoleKey
        },
        body: JSON.stringify({ sql_query: sql })
      });

      if (response.ok) {
        console.log('  ✓ Success\n');
        successCount++;
      } else if (response.status === 404) {
        // exec_sql function doesn't exist, skip
        console.log('  ⊘ Skipped (exec_sql function not available)\n');
        skipCount++;
      } else {
        const error = await response.text();
        console.error(`  ✗ Failed: ${error}\n`);
        failCount++;
      }
    } catch (err) {
      console.error(`  ✗ Error: ${err.message}\n`);
      failCount++;
    }
  }

  console.log('═══════════════════════════════════════');
  console.log('Migration Summary:');
  console.log(`  Total:   ${files.length}`);
  console.log(`  Success: ${successCount}`);
  console.log(`  Failed:  ${failCount}`);
  console.log(`  Skipped: ${skipCount}`);
  console.log('═══════════════════════════════════════\n');

  if (skipCount === files.length) {
    console.log('⚠️  All migrations were skipped because the exec_sql function is not available.');
    console.log('   This is expected - Supabase does not allow arbitrary SQL execution via API.\n');
    console.log('📝 SOLUTION: Use one of these methods instead:\n');
    console.log('   1. Supabase Dashboard SQL Editor (RECOMMENDED)');
    console.log('      → https://supabase.com/dashboard/project/kavbqxtzynkzzpjpdnax/sql/new\n');
    console.log('   2. Direct PostgreSQL connection with database password');
    console.log('      → You need the actual database password, not the service role key\n');
    console.log('   3. Use the migration files provided:');
    console.log('      → supabase/migrations/20251120111737_20251120_create_full_schema_from_old_db.sql');
    console.log('      → migration-export/03-essential-data.sql\n');
  }
}

runMigrations().catch(console.error);
