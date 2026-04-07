import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const DEFAULT_FROM_EMAIL = Deno.env.get('DEFAULT_FROM_EMAIL') || 'noreply@yourdomain.com';
const DEFAULT_FROM_NAME = Deno.env.get('DEFAULT_FROM_NAME') || 'Whatnot Scanner';
const APP_URL = Deno.env.get('APP_URL') || 'https://yourdomain.com';

interface EmailTemplate {
  subject: string;
  html: (data: any) => string;
}

const wrapTemplate = (content: string): string => `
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
    .footer a {
      color: #4f46e5;
      text-decoration: none;
    }
    h2 {
      color: #333;
      font-size: 24px;
      margin-top: 0;
    }
    p {
      margin: 16px 0;
      color: #555;
    }
    .highlight-box {
      background-color: #f8f9fa;
      border-left: 4px solid #4f46e5;
      padding: 16px;
      margin: 20px 0;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>📦 Whatnot Scanner</h1>
    </div>
    ${content}
    <div class="footer">
      <p>
        <a href="${APP_URL}/settings/preferences">Manage email preferences</a> |
        <a href="${APP_URL}">Visit our website</a>
      </p>
      <p style="color: #999; font-size: 12px; margin-top: 10px;">
        © ${new Date().getFullYear()} Whatnot Scanner. All rights reserved.
      </p>
    </div>
  </div>
</body>
</html>`;

const emailTemplates: Record<string, EmailTemplate> = {
  welcome: {
    subject: 'Welcome to Whatnot Scanner! 🎉',
    html: (data: any) => wrapTemplate(`
      <div class="content">
        <h2>Welcome, ${data.user_name || 'there'}! 👋</h2>
        <p>We're thrilled to have you on board! Whatnot Scanner helps you manage your inventory, track orders, and streamline your shipping process.</p>
        <div class="highlight-box">
          <h3 style="margin-top: 0;">🚀 Get Started in 3 Easy Steps:</h3>
          <ol style="padding-left: 20px;">
            <li>Set up your first box or storage location</li>
            <li>Scan your first item using barcode scanner</li>
            <li>Upload your orders and start tracking</li>
          </ol>
        </div>
        <div style="text-align: center;">
          <a href="${APP_URL}/dashboard" class="button">Go to Dashboard</a>
        </div>
        <p>If you have any questions, just reply to this email. We're here to help!</p>
        <p>Best regards,<br>The Whatnot Scanner Team</p>
      </div>
    `),
  },
  team_invitation: {
    subject: 'You\'ve been invited to join {{org_name}} on Whatnot Scanner',
    html: (data: any) => wrapTemplate(`
      <div class="content">
        <h2>You're Invited! 🎊</h2>
        <p><strong>${data.inviter_name}</strong> has invited you to join <strong>${data.org_name}</strong> on Whatnot Scanner.</p>
        <div class="highlight-box">
          <p><strong>Organization:</strong> ${data.org_name}</p>
          <p><strong>Role:</strong> ${data.role}</p>
          <p><strong>Invited by:</strong> ${data.inviter_name}</p>
        </div>
        <p>Accept this invitation to collaborate with your team on inventory management and order tracking.</p>
        <div style="text-align: center;">
          <a href="${data.invitation_url}" class="button">Accept Invitation</a>
        </div>
        <p style="color: #999; font-size: 14px; margin-top: 30px;">
          This invitation expires in 7 days. If you don't want to join this organization, you can safely ignore this email.
        </p>
      </div>
    `),
  },
  payment_receipt: {
    subject: 'Payment Receipt for {{plan_name}} - {{amount}}',
    html: (data: any) => wrapTemplate(`
      <div class="content">
        <h2>Payment Received ✅</h2>
        <p>Thank you for your payment! Here's your receipt:</p>
        <div class="highlight-box">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0;"><strong>Invoice Number:</strong></td>
              <td style="text-align: right;">${data.invoice_number}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0;"><strong>Date:</strong></td>
              <td style="text-align: right;">${data.payment_date}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0;"><strong>Plan:</strong></td>
              <td style="text-align: right;">${data.plan_name}</td>
            </tr>
            <tr style="border-top: 2px solid #4f46e5;">
              <td style="padding: 16px 0;"><strong>Total Amount:</strong></td>
              <td style="text-align: right; font-size: 20px; font-weight: bold; color: #4f46e5;">${data.amount}</td>
            </tr>
          </table>
        </div>
        <p>Your next billing date is <strong>${data.next_billing_date}</strong>.</p>
      </div>
    `),
  },
  trial_expiring: {
    subject: 'Your trial ends in {{days_left}} days - Choose your plan',
    html: (data: any) => wrapTemplate(`
      <div class="content">
        <h2>Your Trial is Ending Soon ⏰</h2>
        <p>Hi ${data.user_name},</p>
        <p>Your free trial of Whatnot Scanner ends in <strong>${data.days_left} days</strong> on <strong>${data.trial_end_date}</strong>.</p>
        <p>Don't lose access to your inventory data! Choose a plan that fits your needs:</p>
        <div style="text-align: center;">
          <a href="${APP_URL}/pricing" class="button">View Plans & Pricing</a>
        </div>
      </div>
    `),
  },
  usage_alert: {
    subject: 'You\'ve used {{usage_percent}}% of your monthly limit',
    html: (data: any) => wrapTemplate(`
      <div class="content">
        <h2>Usage Alert 📈</h2>
        <p>Hi ${data.user_name},</p>
        <p>You've used <strong>${data.usage_percent}%</strong> of your ${data.plan_name} plan's monthly limit.</p>
        <div class="highlight-box">
          <h3 style="margin-top: 0;">Current Usage:</h3>
          <p><strong>${data.current_usage} / ${data.plan_limit}</strong> ${data.metric_name}</p>
        </div>
        <div style="text-align: center;">
          <a href="${APP_URL}/subscription" class="button">Upgrade Plan</a>
        </div>
      </div>
    `),
  },
};

function renderTemplate(template: string, data: Record<string, any>): string {
  let rendered = template;
  for (const [key, value] of Object.entries(data)) {
    const placeholder = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
    rendered = rendered.replace(placeholder, String(value));
  }
  return rendered;
}

async function sendEmail(to: string, subject: string, html: string): Promise<{success: boolean; messageId?: string; error?: string}> {
  if (!RESEND_API_KEY) {
    return { success: false, error: 'Email service not configured' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${DEFAULT_FROM_NAME} <${DEFAULT_FROM_EMAIL}>`,
        to: [to],
        subject: subject,
        html: html,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return { success: false, error: data.message || 'Failed to send email' };
    }

    return { success: true, messageId: data.id };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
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

    const { data: emailBatch, error: batchError } = await supabase
      .rpc('get_next_email_batch', { p_batch_size: 50 });

    if (batchError) {
      throw batchError;
    }

    if (!emailBatch || emailBatch.length === 0) {
      return new Response(
        JSON.stringify({ success: true, processed: 0, message: 'No emails to process' }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const results = [];

    for (const email of emailBatch) {
      try {
        const template = emailTemplates[email.template_name];
        
        if (!template) {
          await supabase.rpc('mark_email_failed', {
            p_queue_id: email.id,
            p_error_message: `Template '${email.template_name}' not found`,
          });
          continue;
        }

        const subject = renderTemplate(template.subject, email.template_data || {});
        const html = template.html(email.template_data || {});

        const result = await sendEmail(email.to_email, subject, html);

        if (result.success && result.messageId) {
          await supabase.rpc('mark_email_sent', {
            p_queue_id: email.id,
            p_provider_message_id: result.messageId,
          });
          results.push({ email_id: email.id, status: 'sent', messageId: result.messageId });
        } else {
          await supabase.rpc('mark_email_failed', {
            p_queue_id: email.id,
            p_error_message: result.error || 'Unknown error',
          });
          results.push({ email_id: email.id, status: 'failed', error: result.error });
        }
      } catch (error) {
        await supabase.rpc('mark_email_failed', {
          p_queue_id: email.id,
          p_error_message: error instanceof Error ? error.message : 'Unknown error',
        });
        results.push({ email_id: email.id, status: 'failed', error: error instanceof Error ? error.message : 'Unknown error' });
      }
    }

    return new Response(
      JSON.stringify({ success: true, processed: results.length, results }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in process-email-queue:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});