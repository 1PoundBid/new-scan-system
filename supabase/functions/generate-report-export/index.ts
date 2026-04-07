import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Missing Supabase configuration");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    const payload = await req.json();
    const { export_id } = payload;

    if (!export_id) {
      return new Response(
        JSON.stringify({ error: "Missing export_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get export record
    const { data: exportRecord, error: exportError } = await supabase
      .from('report_exports')
      .select('*')
      .eq('id', export_id)
      .maybeSingle();

    if (exportError || !exportRecord) {
      throw new Error("Export record not found");
    }

    // Gather data based on report type
    let reportData: any = {};

    switch (exportRecord.report_type) {
      case 'analytics_summary':
        // Get revenue metrics
        const { data: revenue } = await supabase
          .from('revenue_metrics')
          .select('*')
          .eq('org_id', exportRecord.org_id)
          .order('period_start', { ascending: false })
          .limit(12);

        // Get churn metrics
        const { data: churn } = await supabase.rpc('get_churn_metrics', {
          p_start_date: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          p_end_date: new Date().toISOString().split('T')[0],
        });

        // Get usage trends
        const { data: usage } = await supabase.rpc('get_usage_trends', {
          p_org_id: exportRecord.org_id,
          p_days: 30,
        });

        reportData = { revenue, churn, usage };
        break;

      case 'operations_summary':
        // Get orders and items data
        const { data: orders } = await supabase
          .from('orders')
          .select('*')
          .eq('org_id', exportRecord.org_id);

        const { data: items } = await supabase
          .from('items')
          .select('*')
          .eq('org_id', exportRecord.org_id);

        reportData = {
          totalOrders: orders?.length || 0,
          totalItems: items?.length || 0,
          completedOrders: orders?.filter(o => o.status === 'complete').length || 0,
          packingEfficiency: orders && orders.length > 0 
            ? Math.round((orders.filter(o => o.status === 'complete').length / orders.length) * 100)
            : 0,
          orders,
          items,
        };
        break;

      default:
        reportData = { message: 'Report type not implemented' };
    }

    // Generate CSV content
    let csvContent = '';
    
    if (exportRecord.format === 'csv') {
      if (reportData.revenue) {
        csvContent += 'Revenue Metrics\n';
        csvContent += 'Period Start,Period End,MRR,ARR,Total Customers,New Customers,Churned Customers\n';
        reportData.revenue.forEach((row: any) => {
          csvContent += `${row.period_start},${row.period_end},${row.mrr},${row.arr},${row.total_customers},${row.new_customers},${row.churned_customers}\n`;
        });
        csvContent += '\n';
      }

      if (reportData.churn) {
        csvContent += 'Churn Analysis\n';
        csvContent += 'Month,Total Churned,Churn Rate,Avg Lifetime Days,Avg Revenue\n';
        reportData.churn.forEach((row: any) => {
          csvContent += `${row.month},${row.total_churned},${row.churn_rate},${row.avg_lifetime_days},${row.avg_revenue}\n`;
        });
      }
    }

    // For this example, we'll return the CSV content directly
    // In production, you'd upload to storage and update the file_url

    return new Response(
      JSON.stringify({
        success: true,
        export_id: export_id,
        content: csvContent || JSON.stringify(reportData, null, 2),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-report-export:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});