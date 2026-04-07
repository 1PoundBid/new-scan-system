import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const APP_URL = Deno.env.get('APP_URL') || 'https://yourdomain.com';

interface ReportData {
  metrics: any[];
  summary: any;
}

function generateReportHTML(reportName: string, data: ReportData): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      margin: 0;
      padding: 0;
      background-color: #f4f4f4;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
    }
    .header {
      background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
      padding: 40px 20px;
      text-align: center;
    }
    .header h1 {
      color: #ffffff;
      margin: 0;
      font-size: 28px;
      font-weight: 600;
    }
    .content {
      padding: 40px 30px;
    }
    .metric-box {
      background-color: #f8f9fa;
      border-left: 4px solid #4f46e5;
      padding: 16px;
      margin: 16px 0;
    }
    .metric-label {
      font-size: 14px;
      color: #6b7280;
      font-weight: 600;
      margin-bottom: 4px;
    }
    .metric-value {
      font-size: 28px;
      font-weight: bold;
      color: #1a1a1a;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
    }
    th {
      background-color: #f3f4f6;
      padding: 12px;
      text-align: left;
      font-weight: 600;
      color: #1a1a1a;
      border-bottom: 2px solid #e5e7eb;
    }
    td {
      padding: 12px;
      border-bottom: 1px solid #e5e7eb;
    }
    .button {
      display: inline-block;
      padding: 14px 32px;
      background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
      color: #ffffff;
      text-decoration: none;
      border-radius: 8px;
      font-weight: 600;
      margin: 20px 0;
    }
    .footer {
      background-color: #f8f8f8;
      padding: 30px;
      text-align: center;
      font-size: 14px;
      color: #666;
      border-top: 1px solid #e0e0e0;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>📊 ${reportName}</h1>
    </div>
    <div class="content">
      <h2>Report Summary</h2>
      <p>Here's your scheduled report for ${new Date().toLocaleDateString()}.</p>
      
      ${data.summary ? `
        <div class="metric-box">
          <div class="metric-label">Key Highlights</div>
          ${Object.entries(data.summary).map(([key, value]) => `
            <div style="margin: 10px 0;">
              <strong>${key}:</strong> ${value}
            </div>
          `).join('')}
        </div>
      ` : ''}
      
      ${data.metrics && data.metrics.length > 0 ? `
        <h3>Detailed Metrics</h3>
        <table>
          <thead>
            <tr>
              ${Object.keys(data.metrics[0]).map(key => `<th>${key}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${data.metrics.slice(0, 10).map(row => `
              <tr>
                ${Object.values(row).map(value => `<td>${value}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : ''}
      
      <div style="text-align: center; margin-top: 30px;">
        <a href="${APP_URL}/analytics" class="button">View Full Dashboard</a>
      </div>
    </div>
    <div class="footer">
      <p>📦 Whatnot Scanner - Analytics Report</p>
      <p style="color: #999; font-size: 12px; margin-top: 10px;">
        © ${new Date().getFullYear()} Whatnot Scanner. All rights reserved.
      </p>
    </div>
  </div>
</body>
</html>`;
}

async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  if (!RESEND_API_KEY) {
    console.error('RESEND_API_KEY not configured');
    return false;
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Whatnot Scanner <noreply@yourdomain.com>',
        to: [to],
        subject: subject,
        html: html,
      }),
    });

    return response.ok;
  } catch (error) {
    console.error('Error sending email:', error);
    return false;
  }
}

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

    // Get all active scheduled reports
    const { data: reports, error: reportsError } = await supabase
      .from('custom_reports')
      .select('*')
      .eq('is_active', true)
      .not('schedule', 'is', null);

    if (reportsError) {
      throw reportsError;
    }

    if (!reports || reports.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: 'No scheduled reports to process' }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const results = [];
    const now = new Date();

    for (const report of reports) {
      try {
        // Check if report should run now
        // For simplicity, we'll run all scheduled reports
        // In production, you'd parse the cron schedule and check if it matches current time

        // Gather report data based on query_config
        const metrics: any[] = [];
        const summary: any = {};

        // Get usage data for requested metrics
        for (const metric of report.query_config.metrics) {
          const { data: usageData } = await supabase
            .from('usage_tracking')
            .select('*')
            .eq('org_id', report.org_id)
            .eq('metric_name', metric)
            .gte('created_at', new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString())
            .order('created_at', { ascending: false })
            .limit(30);

          if (usageData && usageData.length > 0) {
            const total = usageData.reduce((sum, d) => sum + d.metric_value, 0);
            summary[metric] = `${total} (last 30 days)`;
            metrics.push(...usageData.map(d => ({
              Date: new Date(d.created_at).toLocaleDateString(),
              Metric: d.metric_name,
              Value: d.metric_value,
            })));
          }
        }

        const reportHTML = generateReportHTML(report.name, { metrics, summary });

        // Send to all recipients
        let sentCount = 0;
        for (const recipient of report.recipients) {
          const sent = await sendEmail(
            recipient,
            `Scheduled Report: ${report.name}`,
            reportHTML
          );
          if (sent) sentCount++;
        }

        // Update last_run_at
        await supabase
          .from('custom_reports')
          .update({ last_run_at: now.toISOString() })
          .eq('id', report.id);

        results.push({
          report_id: report.id,
          report_name: report.name,
          recipients: report.recipients.length,
          sent: sentCount,
        });
      } catch (error) {
        console.error(`Error processing report ${report.id}:`, error);
        results.push({
          report_id: report.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed: results.length,
        results,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in send-scheduled-reports:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});