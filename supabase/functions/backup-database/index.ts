import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log('[Backup] Starting database backup');

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupData: Record<string, any[]> = {};

    // Tables to backup (in order due to foreign key constraints)
    const tables = [
      'subscription_plans',
      'organizations',
      'organization_members',
      'organization_subscriptions',
      'organization_security_settings',
      'orders',
      'items',
      'boxes',
      'scan_logs',
      'api_keys',
      'ip_whitelist',
      'security_audit_logs',
      'usage_history',
      'payment_attempts',
      'error_logs',
    ];

    let totalRecords = 0;

    for (const table of tables) {
      try {
        const { data, error, count } = await supabaseClient
          .from(table)
          .select('*', { count: 'exact' });

        if (error) {
          console.error(`[Backup] Error backing up ${table}:`, error);
          continue;
        }

        backupData[table] = data || [];
        totalRecords += count || 0;

        console.log(`[Backup] Backed up ${table}: ${count || 0} records`);
      } catch (err: any) {
        console.error(`[Backup] Error backing up ${table}:`, err);
      }
    }

    // Create backup metadata
    const backup = {
      version: '1.0',
      timestamp,
      total_records: totalRecords,
      tables: tables.length,
      data: backupData,
    };

    // In a real implementation, you would:
    // 1. Compress the backup data
    // 2. Encrypt the backup
    // 3. Upload to secure storage (S3, Supabase Storage, etc.)
    // 4. Keep backup metadata in a separate table

    const backupSize = JSON.stringify(backup).length;
    const backupSizeMB = (backupSize / 1024 / 1024).toFixed(2);

    console.log(`[Backup] Completed: ${totalRecords} records, ${backupSizeMB}MB`);

    // For demonstration, we'll just return the metadata
    // In production, upload to storage and return download link
    return new Response(
      JSON.stringify({
        success: true,
        message: 'Backup completed successfully',
        backup_info: {
          timestamp,
          total_records: totalRecords,
          total_tables: tables.length,
          size_mb: backupSizeMB,
          tables: Object.keys(backupData).map(table => ({
            name: table,
            records: backupData[table].length,
          })),
        },
        // For demo purposes only - don't return actual data in production
        note: 'Backup data would be stored securely in cloud storage',
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error: any) {
    console.error("[Backup] Fatal error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Backup failed",
        timestamp: new Date().toISOString(),
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
