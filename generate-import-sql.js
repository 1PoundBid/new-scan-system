import fs from 'fs';
const data = JSON.parse(fs.readFileSync('migration-data.json', 'utf8'));

function escapeString(str) {
  if (str === null || str === undefined) return 'NULL';
  return "'" + String(str).replace(/'/g, "''") + "'";
}

function generateInsert(tableName, rows) {
  if (!rows || rows.length === 0) return '';

  const columns = Object.keys(rows[0]);
  let sql = '';

  for (const row of rows) {
    const values = columns.map(col => {
      const val = row[col];
      if (val === null || val === undefined) return 'NULL';
      if (typeof val === 'boolean') return val ? 'true' : 'false';
      if (typeof val === 'number') return val;
      if (typeof val === 'object') return escapeString(JSON.stringify(val));
      return escapeString(val);
    }).join(', ');

    sql += `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${values}) ON CONFLICT (id) DO NOTHING;\n`;
  }

  return sql;
}

// Generate all import SQLs
const tables = {
  'organizations': data.organizations,
  'subscription_plans': data.subscription_plans,
  'organization_subscriptions': data.organization_subscriptions,
  'orders': data.orders,
  'items': data.items,
  'scan_logs': data.scan_logs,
  'item_history': data.item_history,
  'usage_tracking': data.usage_tracking,
  'support_conversations': data.support_conversations,
  'support_messages': data.support_messages,
  'chatbot_knowledge_base': data.chatbot_knowledge_base,
};

for (const [tableName, rows] of Object.entries(tables)) {
  if (rows) {
    const sql = generateInsert(tableName, rows);
    fs.writeFileSync(`import-${tableName}.sql`, sql);
    console.log(`✅ Generated import-${tableName}.sql (${rows.length} rows)`);
  }
}

console.log('\n✅ All SQL files generated!');
