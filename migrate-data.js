import { createClient } from '@supabase/supabase-js';

// Old database credentials
const oldSupabase = createClient(
  'https://hpuierheanowsoqecryb.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhwdWllcmhlYW5vd3NvcWVjcnliIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMwNDgxODQsImV4cCI6MjA3ODYyNDE4NH0.yMxXK_zEDba3WBynLawFgSAg32wx3IkWNah09boLZfg'
);

// New database credentials
const newSupabase = createClient(
  'https://yehwlmracvnxuovfbvgx.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaHdsbXJhY3ZueHVvdmZidmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzIwMTc4NzMsImV4cCI6MjA0NzU5Mzg3M30.rN63y9cYmXp81EW3wU5J7mZtEe6THPGiZpfVxbLCBHk'
);

async function migrateTable(tableName, options = {}) {
  console.log(`\n📊 Migrating ${tableName}...`);

  try {
    // Export from old database
    let query = oldSupabase.from(tableName).select('*');

    if (options.orderBy) {
      query = query.order(options.orderBy);
    }

    const { data: oldData, error: exportError } = await query;

    if (exportError) {
      console.error(`❌ Error exporting ${tableName}:`, exportError);
      return { success: false, count: 0 };
    }

    if (!oldData || oldData.length === 0) {
      console.log(`⚠️  No data found in ${tableName}`);
      return { success: true, count: 0 };
    }

    console.log(`📤 Exported ${oldData.length} rows from ${tableName}`);

    // Import to new database in batches
    const batchSize = 100;
    let imported = 0;

    for (let i = 0; i < oldData.length; i += batchSize) {
      const batch = oldData.slice(i, i + batchSize);

      const { error: importError } = await newSupabase
        .from(tableName)
        .upsert(batch, { onConflict: 'id' });

      if (importError) {
        console.error(`❌ Error importing batch to ${tableName}:`, importError);
        return { success: false, count: imported };
      }

      imported += batch.length;
      console.log(`📥 Imported ${imported}/${oldData.length} rows to ${tableName}`);
    }

    console.log(`✅ Successfully migrated ${tableName}: ${imported} rows`);
    return { success: true, count: imported };

  } catch (error) {
    console.error(`❌ Unexpected error migrating ${tableName}:`, error);
    return { success: false, count: 0 };
  }
}

async function migrateAllData() {
  console.log('🚀 Starting data migration from old to new Supabase...\n');

  const results = {};

  // Order matters - migrate parent tables before child tables
  const migrationOrder = [
    // Core organization and user data first
    { name: 'organizations', options: { orderBy: 'created_at' } },
    { name: 'user_profiles', options: { orderBy: 'created_at' } },
    { name: 'organization_members', options: { orderBy: 'invited_at' } },
    { name: 'subscription_plans', options: { orderBy: 'sort_order' } },
    { name: 'organization_subscriptions', options: { orderBy: 'created_at' } },

    // Orders and items (core business data)
    { name: 'orders', options: { orderBy: 'created_at' } },
    { name: 'items', options: { orderBy: 'created_at' } },
    { name: 'scan_logs', options: { orderBy: 'scanned_at' } },
    { name: 'item_history', options: { orderBy: 'created_at' } },

    // Warehouse and box data
    { name: 'warehouse_locations', options: { orderBy: 'created_at' } },
    { name: 'boxes', options: { orderBy: 'created_at' } },

    // Billing and usage
    { name: 'usage_tracking', options: { orderBy: 'created_at' } },
    { name: 'stripe_invoices', options: { orderBy: 'created_at' } },
    { name: 'stripe_payment_methods', options: { orderBy: 'created_at' } },
    { name: 'subscription_events', options: { orderBy: 'created_at' } },
    { name: 'subscription_cancellation_feedback', options: { orderBy: 'created_at' } },

    // Support and features
    { name: 'help_tips', options: { orderBy: 'created_at' } },
    { name: 'help_tip_analytics', options: { orderBy: 'shown_at' } },
    { name: 'user_preferences', options: { orderBy: 'created_at' } },
    { name: 'support_conversations', options: { orderBy: 'started_at' } },
    { name: 'support_messages', options: { orderBy: 'timestamp' } },

    // Broadcast and labels
    { name: 'broadcast_announcements', options: { orderBy: 'created_at' } },
    { name: 'pending_barcode_labels', options: { orderBy: 'created_at' } },
    { name: 'bin_counters', options: { orderBy: 'created_at' } },
    { name: 'buy_it_now_counters', options: { orderBy: 'created_at' } },

    // Chatbot data
    { name: 'chatbot_settings', options: { orderBy: 'updated_at' } },
    { name: 'chatbot_knowledge_base', options: { orderBy: 'created_at' } },
    { name: 'chatbot_analytics', options: { orderBy: 'date' } },

    // Admin and audit
    { name: 'organization_invitations', options: { orderBy: 'created_at' } },
    { name: 'admin_audit_log', options: { orderBy: 'created_at' } },
  ];

  for (const { name, options } of migrationOrder) {
    results[name] = await migrateTable(name, options);
  }

  // Print summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 MIGRATION SUMMARY');
  console.log('='.repeat(60));

  let totalSuccess = 0;
  let totalFailed = 0;
  let totalRows = 0;

  for (const [tableName, result] of Object.entries(results)) {
    const status = result.success ? '✅' : '❌';
    console.log(`${status} ${tableName.padEnd(40)} ${result.count} rows`);

    if (result.success) {
      totalSuccess++;
      totalRows += result.count;
    } else {
      totalFailed++;
    }
  }

  console.log('='.repeat(60));
  console.log(`Total tables migrated: ${totalSuccess}/${totalSuccess + totalFailed}`);
  console.log(`Total rows migrated: ${totalRows}`);
  console.log('='.repeat(60));

  if (totalFailed === 0) {
    console.log('\n🎉 Migration completed successfully!');
  } else {
    console.log(`\n⚠️  Migration completed with ${totalFailed} failures`);
  }
}

// Run migration
migrateAllData().catch(console.error);
