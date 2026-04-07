import fs from 'fs';

const files = [
  'import-organization_subscriptions.sql',
  'import-orders.sql',
  'import-items.sql',
  'import-scan_logs.sql',
  'import-item_history.sql',
  'import-usage_tracking.sql',
  'import-support_conversations.sql',
  'import-support_messages.sql',
  'import-chatbot_knowledge_base.sql',
];

console.log('📋 SQL files to import:');
files.forEach(file => {
  if (fs.existsSync(file)) {
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.trim().split('\n').length;
    console.log(`  ✅ ${file} (${lines} statements)`);
  } else {
    console.log(`  ❌ ${file} (not found)`);
  }
});

console.log('\n🔧 To import these files, run each SQL file through the Supabase MCP tool');
console.log('   or use: psql connection_string < filename.sql');
