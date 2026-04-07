/*
 * Email Service Module
 * Handles all email sending operations using Resend API
 */

interface EmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
  tags?: Array<{ name: string; value: string }>;
}

interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const DEFAULT_FROM_EMAIL = Deno.env.get('DEFAULT_FROM_EMAIL') || 'noreply@yourdomain.com';
const DEFAULT_FROM_NAME = Deno.env.get('DEFAULT_FROM_NAME') || 'Whatnot Scanner';

export async function sendEmail(options: EmailOptions): Promise<SendEmailResult> {
  if (!RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not configured');
    return {
      success: false,
      error: 'Email service not configured',
    };
  }

  try {
    const fromAddress = options.from || `${DEFAULT_FROM_NAME} <${DEFAULT_FROM_EMAIL}>`;

    const payload = {
      from: fromAddress,
      to: Array.isArray(options.to) ? options.to : [options.to],
      subject: options.subject,
      html: options.html,
      text: options.text || stripHtml(options.html),
      reply_to: options.replyTo,
      tags: options.tags,
    };

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Resend API error:', data);
      return {
        success: false,
        error: data.message || 'Failed to send email',
      };
    }

    return {
      success: true,
      messageId: data.id,
    };
  } catch (error) {
    console.error('Email send error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export async function sendBulkEmails(emails: EmailOptions[]): Promise<SendEmailResult[]> {
  const results = await Promise.all(emails.map(email => sendEmail(email)));
  return results;
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>.*?<\/style>/gi, '')
    .replace(/<script[^>]*>.*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function renderTemplate(template: string, data: Record<string, any>): string {
  let rendered = template;

  for (const [key, value] of Object.entries(data)) {
    const placeholder = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
    rendered = rendered.replace(placeholder, String(value));
  }

  return rendered;
}
