import { createClient } from '@supabase/supabase-js';

// Old database - read data
const oldSupabase = createClient(
  'https://hpuierheanowsoqecryb.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhwdWllcmhlYW5vd3NvcWVjcnliIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMwNDgxODQsImV4cCI6MjA3ODYyNDE4NH0.yMxXK_zEDba3WBynLawFgSAg32wx3IkWNah09boLZfg'
);

// New database - use execute_sql
const newSupabase = createClient(
  'https://yehwlmracvnxuovfbvgx.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaHdsbXJhY3ZueHVvdmZidmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzIwMTc4NzMsImV4cCI6MjA0NzU5Mzg3M30.rN63y9cYmXp81EW3wU5J7mZtEe6THPGiZpfVxbLCBHk'
);

async function exportTableData(tableName) {
  console.log(`📤 Exporting ${tableName}...`);

  const { data, error } = await oldSupabase
    .from(tableName)
    .select('*');

  if (error) {
    console.error(`❌ Error exporting ${tableName}:`, error.message);
    return null;
  }

  if (!data || data.length === 0) {
    console.log(`⚠️  No data in ${tableName}`);
    return null;
  }

  console.log(`✅ Exported ${data.length} rows from ${tableName}`);
  return data;
}

async function main() {
  console.log('🚀 Starting data export from old database...\n');

  const tables = [
    'organizations',
    'user_profiles',
    'organization_members',
    'subscription_plans',
    'organization_subscriptions',
    'orders',
    'items',
    'scan_logs',
    'item_history',
    'warehouse_locations',
    'boxes',
    'usage_tracking',
    'support_conversations',
    'support_messages',
    'chatbot_knowledge_base',
    'bin_counters',
    'buy_it_now_counters',
  ];

  const allData = {};

  for (const table of tables) {
    const data = await exportTableData(table);
    if (data) {
      allData[table] = data;
    }
  }

  // Save to JSON file
  const fs = await import('fs');
  fs.writeFileSync(
    'migration-data.json',
    JSON.stringify(allData, null, 2)
  );

  console.log('\n✅ Data exported to migration-data.json');
  console.log('\nSummary:');
  for (const [table, data] of Object.entries(allData)) {
    console.log(`  ${table}: ${data.length} rows`);
  }
}

main().catch(console.error);
