import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const APP_URL = Deno.env.get('APP_URL') || 'https://yourdomain.com';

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
    const { report_id } = payload;

    if (!report_id) {
      return new Response(
        JSON.stringify({ error: "Missing report_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get report
    const { data: report, error: reportError } = await supabase
      .from('custom_reports')
      .select('*')
      .eq('id', report_id)
      .maybeSingle();

    if (reportError || !report) {
      throw new Error("Report not found");
    }

    // Verify user has access
    const { data: member } = await supabase
      .from('organization_members')
      .select('role')
      .eq('org_id', report.org_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle();

    if (!member || !['owner', 'admin'].includes(member.role)) {
      throw new Error("Insufficient permissions");
    }

    // Generate report data
    const reportData: any = {
      name: report.name,
      generated_at: new Date().toISOString(),
      metrics: [],
    };

    // Gather data for each metric
    for (const metric of report.query_config.metrics) {
      const { data } = await supabase
        .from('usage_tracking')
        .select('*')
        .eq('org_id', report.org_id)
        .eq('metric_name', metric)
        .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false });

      if (data) {
        reportData.metrics.push({
          name: metric,
          data: data,
          total: data.reduce((sum, d) => sum + d.metric_value, 0),
          average: data.length > 0 ? data.reduce((sum, d) => sum + d.metric_value, 0) / data.length : 0,
        });
      }
    }

    // Send email if recipients specified
    if (RESEND_API_KEY && report.recipients.length > 0) {
      const emailHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; }
    h1 { color: #4f46e5; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th { background-color: #4f46e5; color: white; padding: 12px; text-align: left; }
    td { padding: 10px; border-bottom: 1px solid #e5e7eb; }
  </style>
</head>
<body>
  <h1>${report.name}</h1>
  <p>Generated: ${new Date().toLocaleString()}</p>
  <p>${report.description}</p>
  
  ${reportData.metrics.map((m: any) => `
    <h2>${m.name}</h2>
    <p>Total: ${m.total} | Average: ${m.average.toFixed(2)}</p>
  `).join('')}
  
  <p><a href="${APP_URL}/analytics">View Full Dashboard</a></p>
</body>
</html>`;

      for (const recipient of report.recipients) {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Whatnot Scanner <noreply@yourdomain.com>',
            to: [recipient],
            subject: `Report: ${report.name}`,
            html: emailHTML,
          }),
        });
      }
    }

    // Update last_run_at
    await supabase
      .from('custom_reports')
      .update({ last_run_at: new Date().toISOString() })
      .eq('id', report_id);

    return new Response(
      JSON.stringify({
        success: true,
        report: reportData,
        recipients_notified: report.recipients.length,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in run-custom-report:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});