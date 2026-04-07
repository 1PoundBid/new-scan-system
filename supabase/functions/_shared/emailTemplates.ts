/*
 * Email Templates
 * HTML email templates for various notification types
 */

interface TemplateData {
  [key: string]: any;
}

const BASE_STYLES = `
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
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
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
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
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
    color: #667eea;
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
    border-left: 4px solid #667eea;
    padding: 16px;
    margin: 20px 0;
  }
  .divider {
    border: 0;
    height: 1px;
    background: #e0e0e0;
    margin: 30px 0;
  }
`;

function wrapTemplate(content: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${BASE_STYLES}</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>📦 Whatnot Scanner</h1>
    </div>
    ${content}
    <div class="footer">
      <p>
        <a href="{{unsubscribe_url}}">Manage email preferences</a> |
        <a href="{{company_url}}">Visit our website</a>
      </p>
      <p style="color: #999; font-size: 12px; margin-top: 10px;">
        © ${new Date().getFullYear()} Whatnot Scanner. All rights reserved.
      </p>
    </div>
  </div>
</body>
</html>`;
}

export const emailTemplates = {
  welcome: {
    subject: 'Welcome to Whatnot Scanner! 🎉',
    html: (data: TemplateData) => wrapTemplate(`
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
          <a href="${data.dashboard_url}" class="button">Go to Dashboard</a>
        </div>

        <hr class="divider">

        <h3>📚 Helpful Resources</h3>
        <ul>
          <li><a href="${data.docs_url}">Getting Started Guide</a></li>
          <li><a href="${data.video_url}">Watch Video Tutorial</a></li>
          <li><a href="${data.support_url}">Contact Support</a></li>
        </ul>

        <p>If you have any questions, just reply to this email. We're here to help!</p>
        <p>Best regards,<br>The Whatnot Scanner Team</p>
      </div>
    `),
  },

  teamInvitation: {
    subject: 'You\'ve been invited to join {{org_name}} on Whatnot Scanner',
    html: (data: TemplateData) => wrapTemplate(`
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

  paymentReceipt: {
    subject: 'Payment Receipt for {{plan_name}} - {{amount}}',
    html: (data: TemplateData) => wrapTemplate(`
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
            <tr>
              <td style="padding: 8px 0;"><strong>Billing Period:</strong></td>
              <td style="text-align: right;">${data.billing_period}</td>
            </tr>
            <tr style="border-top: 2px solid #667eea;">
              <td style="padding: 16px 0;"><strong>Total Amount:</strong></td>
              <td style="text-align: right; font-size: 20px; font-weight: bold; color: #667eea;">${data.amount}</td>
            </tr>
          </table>
        </div>

        <div style="text-align: center;">
          <a href="${data.invoice_url}" class="button">View Full Invoice</a>
        </div>

        <p>Your next billing date is <strong>${data.next_billing_date}</strong>.</p>
        <p>Questions about your bill? <a href="${data.billing_url}">Manage your billing settings</a> or contact our support team.</p>
      </div>
    `),
  },

  trialExpiring: {
    subject: 'Your trial ends in {{days_left}} days - Choose your plan',
    html: (data: TemplateData) => wrapTemplate(`
      <div class="content">
        <h2>Your Trial is Ending Soon ⏰</h2>
        <p>Hi ${data.user_name},</p>
        <p>Your free trial of Whatnot Scanner ends in <strong>${data.days_left} days</strong> on <strong>${data.trial_end_date}</strong>.</p>

        <div class="highlight-box">
          <h3 style="margin-top: 0;">📊 Your Usage During Trial:</h3>
          <ul style="padding-left: 20px;">
            <li><strong>${data.orders_scanned}</strong> orders scanned</li>
            <li><strong>${data.items_tracked}</strong> items tracked</li>
            <li><strong>${data.boxes_created}</strong> boxes created</li>
          </ul>
        </div>

        <p>Don't lose access to your inventory data! Choose a plan that fits your needs:</p>

        <div style="text-align: center;">
          <a href="${data.pricing_url}" class="button">View Plans & Pricing</a>
        </div>

        <p style="margin-top: 30px;">Need help choosing? <a href="${data.support_url}">Chat with our team</a> and we'll help you find the perfect plan.</p>
      </div>
    `),
  },

  usageAlert: {
    subject: 'You\'ve used {{usage_percent}}% of your monthly limit',
    html: (data: TemplateData) => wrapTemplate(`
      <div class="content">
        <h2>Usage Alert 📈</h2>
        <p>Hi ${data.user_name},</p>
        <p>You've used <strong>${data.usage_percent}%</strong> of your ${data.plan_name} plan's monthly limit.</p>

        <div class="highlight-box">
          <h3 style="margin-top: 0;">Current Usage:</h3>
          <p><strong>${data.current_usage} / ${data.plan_limit}</strong> ${data.metric_name}</p>
          <div style="background-color: #e0e0e0; border-radius: 10px; height: 20px; margin: 10px 0;">
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); width: ${data.usage_percent}%; height: 100%; border-radius: 10px;"></div>
          </div>
        </div>

        ${data.usage_percent >= 90 ? `
          <p style="color: #d32f2f; font-weight: 600;">⚠️ You're approaching your limit! Once you reach 100%, some features may be restricted.</p>
        ` : ''}

        <p>Need more capacity? Upgrade your plan to continue tracking without interruption.</p>

        <div style="text-align: center;">
          <a href="${data.upgrade_url}" class="button">Upgrade Plan</a>
        </div>

        <p style="margin-top: 20px;">Your usage resets on <strong>${data.reset_date}</strong>.</p>
      </div>
    `),
  },

  weeklyDigest: {
    subject: 'Your Weekly Summary - {{week_dates}}',
    html: (data: TemplateData) => wrapTemplate(`
      <div class="content">
        <h2>📊 Your Weekly Summary</h2>
        <p>Hi ${data.user_name},</p>
        <p>Here's what happened in your account from ${data.week_start} to ${data.week_end}:</p>

        <div class="highlight-box">
          <h3 style="margin-top: 0;">Activity Overview</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 12px 0; border-bottom: 1px solid #e0e0e0;">
                <strong>📦 Orders Scanned</strong>
              </td>
              <td style="text-align: right; padding: 12px 0; border-bottom: 1px solid #e0e0e0;">
                <span style="font-size: 24px; font-weight: bold; color: #667eea;">${data.orders_scanned}</span>
              </td>
            </tr>
            <tr>
              <td style="padding: 12px 0; border-bottom: 1px solid #e0e0e0;">
                <strong>📋 Items Tracked</strong>
              </td>
              <td style="text-align: right; padding: 12px 0; border-bottom: 1px solid #e0e0e0;">
                <span style="font-size: 24px; font-weight: bold; color: #667eea;">${data.items_tracked}</span>
              </td>
            </tr>
            <tr>
              <td style="padding: 12px 0;">
                <strong>🚚 Boxes Shipped</strong>
              </td>
              <td style="text-align: right; padding: 12px 0;">
                <span style="font-size: 24px; font-weight: bold; color: #667eea;">${data.boxes_shipped}</span>
              </td>
            </tr>
          </table>
        </div>

        ${data.top_items ? `
          <h3>🔥 Most Active Items</h3>
          <ul>
            ${data.top_items.map((item: any) => `<li>${item.name} - ${item.count} scans</li>`).join('')}
          </ul>
        ` : ''}

        <div style="text-align: center; margin-top: 30px;">
          <a href="${data.dashboard_url}" class="button">View Full Report</a>
        </div>

        <p style="margin-top: 30px; color: #999;">Don't want weekly emails? <a href="{{unsubscribe_url}}">Update your preferences</a></p>
      </div>
    `),
  },

  broadcastAnnouncement: {
    subject: '{{subject}}',
    html: (data: TemplateData) => wrapTemplate(`
      <div class="content">
        ${data.body_html}
      </div>
    `),
  },

  passwordReset: {
    subject: 'Reset Your Password',
    html: (data: TemplateData) => wrapTemplate(`
      <div class="content">
        <h2>Password Reset Request 🔐</h2>
        <p>Hi ${data.user_name},</p>
        <p>We received a request to reset your password. Click the button below to create a new password:</p>

        <div style="text-align: center;">
          <a href="${data.reset_url}" class="button">Reset Password</a>
        </div>

        <p style="color: #999; font-size: 14px; margin-top: 30px;">
          This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email.
        </p>
      </div>
    `),
  },

  securityAlert: {
    subject: 'Security Alert: {{event_type}}',
    html: (data: TemplateData) => wrapTemplate(`
      <div class="content">
        <h2>🔒 Security Alert</h2>
        <p>Hi ${data.user_name},</p>
        <p>We detected the following security event on your account:</p>

        <div class="highlight-box" style="border-left-color: #d32f2f;">
          <p><strong>Event:</strong> ${data.event_type}</p>
          <p><strong>Date:</strong> ${data.event_date}</p>
          <p><strong>IP Address:</strong> ${data.ip_address}</p>
          <p><strong>Location:</strong> ${data.location}</p>
          <p><strong>Device:</strong> ${data.device}</p>
        </div>

        <p>If this was you, no action is needed. If you don't recognize this activity:</p>

        <div style="text-align: center;">
          <a href="${data.security_url}" class="button" style="background: #d32f2f;">Secure My Account</a>
        </div>

        <p style="margin-top: 30px;">For your security, consider:</p>
        <ul>
          <li>Changing your password</li>
          <li>Enabling two-factor authentication</li>
          <li>Reviewing recent account activity</li>
        </ul>
      </div>
    `),
  },
};
