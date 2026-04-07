#!/usr/bin/env node
/**
 * FULL DATA EXPORT SCRIPT FOR SCAN2TRAY OLD DATABASE
 *
 * This script connects to the OLD Supabase database and exports ALL data
 * to properly formatted SQL files that can be imported into the new database.
 *
 * Usage:
 *   node export-full-data.js
 *
 * Requirements:
 *   - Node.js 16+
 *   - @supabase/supabase-js installed (npm install @supabase/supabase-js)
 *   - .env file with VITE_SUPABASE_ANON_KEY
 *
 * Output:
 *   - data-transactional-full.sql (all orders, items, scan logs, etc.)
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// OLD database connection
const SUPABASE_URL = 'https://yehwlmracvnxuovfbvgx.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaHdsbXJhY3ZueHVvdmZidmd4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MzU1NjMxNiwiZXhwIjoyMDc5MTMyMzE2fQ.9IMWV8xkdH-B5c9fQWmthJz6WLSqvX8uY4x0UOF2pm4';

if (!SUPABASE_KEY) {
  console.error('ERROR: VITE_SUPABASE_ANON_KEY not found in environment');
  console.error('Please ensure .env file exists with the anon key');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// SQL escape helper
function escapeSql(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') return val.toString();
  if (typeof val === 'object' && !Array.isArray(val)) {
    return "'" + JSON.stringify(val).replace(/'/g, "''") + "'::jsonb";
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return "ARRAY[]::text[]";
    return "ARRAY[" + val.map(v => "'" + String(v).replace(/'/g, "''") + "'").join(',') + "]::text[]";
  }
  return "'" + String(val).replace(/'/g, "''") + "'";
}

// Generate INSERT statements
function generateInserts(tableName, data) {
  if (!data || data.length === 0) {
    return `\n-- ${tableName.toUpperCase()}: 0 rows (skipped)\n`;
  }

  const columns = Object.keys(data[0]);
  let sql = `\n-- ============================================================================\n`;
  sql += `-- ${tableName.toUpperCase()} (${data.length} rows)\n`;
  sql += `-- ============================================================================\n\n`;
  sql += `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES\n`;

  const values = data.map((row, idx) => {
    const vals = columns.map(col => escapeSql(row[col]));
    const line = '(' + vals.join(', ') + ')';
    return line;
  });

  sql += values.join(',\n');
  sql += ';\n';

  return sql;
}

// Export a table with pagination to get ALL rows
async function exportTable(tableName, orderBy = 'created_at') {
  console.log(`Fetching ${tableName}...`);

  try {
    let allData = [];
    let from = 0;
    const limit = 1000;
    let hasMore = true;

    while (hasMore) {
      const { data, error, count } = await supabase
        .from(tableName)
        .select('*', { count: 'exact' })
        .order(orderBy)
        .range(from, from + limit - 1);

      if (error) {
        console.error(`Error fetching ${tableName}:`, error.message);
        return null;
      }

      if (data && data.length > 0) {
        allData = allData.concat(data);
        from += data.length;

        if (data.length < limit) {
          hasMore = false;
        }
      } else {
        hasMore = false;
      }
    }

    console.log(`  → ${allData.length} rows`);
    return allData;
  } catch (err) {
    console.error(`Exception fetching ${tableName}:`, err.message);
    return null;
  }
}

// Main export function
async function main() {
  console.log('================================================================================');
  console.log('SCAN2TRAY FULL DATA EXPORT');
  console.log('================================================================================');
  console.log(`Source: ${SUPABASE_URL}`);
  console.log(`Date: ${new Date().toISOString()}`);
  console.log('================================================================================\n');

  // Export all tables (in dependency order)
  const tables = {
    // User & org data
    organization_members: 'invited_at',
    user_profiles: 'created_at',
    user_preferences: 'created_at',
    bin_counters: 'created_at',

    // Help & support
    help_tips: 'created_at',
    chatbot_knowledge_base: 'created_at',
    support_conversations: 'started_at',
    support_messages: 'timestamp',

    // Transactional data (most important)
    orders: 'created_at',
    items: 'created_at',
    scan_logs: 'scanned_at',
    item_history: 'created_at',

    // Usage tracking
    usage_tracking: 'created_at'
  };

  const allData = {};
  let totalRows = 0;

  for (const [tableName, orderBy] of Object.entries(tables)) {
    const data = await exportTable(tableName, orderBy);
    allData[tableName] = data;
    if (data) totalRows += data.length;
  }

  console.log(`\nTotal rows to export: ${totalRows}`);
  console.log('\nGenerating SQL...');

  // Generate SQL file
  let sql = `-- ============================================================================
-- SCAN2TRAY FULL TRANSACTIONAL DATA EXPORT
-- Exported from OLD database (hpuierheanowsoqecryb)
-- Date: ${new Date().toISOString().split('T')[0]}
-- Total rows: ${totalRows}
-- ============================================================================
--
-- Table breakdown:
${Object.entries(allData).map(([name, data]) =>
  `--   ${name}: ${data ? data.length : 0} rows`
).join('\n')}
--
-- ============================================================================

SET session_replication_role = 'replica';
`;

  // Add all table data
  for (const [tableName, data] of Object.entries(allData)) {
    sql += generateInserts(tableName, data);
  }

  sql += `\nSET session_replication_role = 'origin';\n\n`;
  sql += `-- ============================================================================\n`;
  sql += `-- EXPORT COMPLETE\n`;
  sql += `-- ============================================================================\n`;

  // Write to file
  const outputFile = path.join(__dirname, 'data-transactional-full.sql');
  fs.writeFileSync(outputFile, sql);

  console.log('\n================================================================================');
  console.log('EXPORT COMPLETE');
  console.log('================================================================================');
  console.log(`File: ${outputFile}`);
  console.log(`Size: ${(fs.statSync(outputFile).size / 1024).toFixed(2)} KB`);
  console.log(`Total rows: ${totalRows}`);
  console.log('================================================================================\n');

  console.log('Next steps:');
  console.log('1. Review the generated SQL file');
  console.log('2. Run data-transactional-full.sql on the NEW database');
  console.log('3. Verify all data imported correctly');
  console.log('');
}

// Run export
main().catch(err => {
  console.error('\n❌ EXPORT FAILED');
  console.error(err);
  process.exit(1);
});
