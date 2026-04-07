import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://yehwlmracvnxuovfbvgx.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaHdsbXJhY3ZueHVvdmZidmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzIwMTc4NzMsImV4cCI6MjA0NzU5Mzg3M30.rN63y9cYmXp81EW3wU5J7mZtEe6THPGiZpfVxbLCBHk'
);

async function executeSQLFile(filename) {
  console.log(`\n📄 Processing ${filename}...`);

  const sql = fs.readFileSync(filename, 'utf8');
  const statements = sql.trim().split(';\n').filter(s => s.trim());

  console.log(`   Found ${statements.length} SQL statements`);

  let success = 0;
  let failed = 0;

  // Process in batches of 10
  for (let i = 0; i < statements.length; i += 10) {
    const batch = statements.slice(i, i + 10).join(';\n') + ';';

    try {
      const { error } = await supabase.rpc('exec_sql', { sql_query: batch });

      if (error) {
        // Try one by one if batch fails
        for (let j = i; j < Math.min(i + 10, statements.length); j++) {
          try {
            await supabase.rpc('exec_sql', { sql_query: statements[j] + ';' });
            success++;
          } catch (e) {
            failed++;
            console.log(`   ❌ Failed statement ${j + 1}`);
          }
        }
      } else {
        success += Math.min(10, statements.length - i);
      }

      if ((i + 10) % 50 === 0) {
        console.log(`   Progress: ${Math.min(i + 10, statements.length)}/${statements.length}`);
      }
    } catch (error) {
      failed += Math.min(10, statements.length - i);
      console.log(`   ❌ Batch error at ${i}`);
    }
  }

  console.log(`   ✅ Success: ${success}, ❌ Failed: ${failed}`);
  return { success, failed };
}

async function main() {
  console.log('🚀 Starting batch SQL import...\n');

  const files = [
    'import-orders.sql',
    'import-items.sql',
    'import-scan_logs.sql',
    'import-item_history.sql',
    'import-usage_tracking.sql',
    'import-support_conversations.sql',
    'import-support_messages.sql',
    'import-chatbot_knowledge_base.sql',
  ];

  const results = {};

  for (const file of files) {
    if (fs.existsSync(file)) {
      results[file] = await executeSQLFile(file);
    } else {
      console.log(`⚠️  ${file} not found, skipping...`);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('📊 IMPORT SUMMARY');
  console.log('='.repeat(60));

  let totalSuccess = 0;
  let totalFailed = 0;

  for (const [file, result] of Object.entries(results)) {
    console.log(`${file.padEnd(40)} ✅ ${result.success} ❌ ${result.failed}`);
    totalSuccess += result.success;
    totalFailed += result.failed;
  }

  console.log('='.repeat(60));
  console.log(`Total: ✅ ${totalSuccess} rows imported, ❌ ${totalFailed} failed`);
  console.log('='.repeat(60));
}

main().catch(console.error);
