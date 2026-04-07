import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { processMessage } from '../_shared/aiRouter.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

async function sendTwilioSMS(message: string): Promise<void> {
  const twilioSid = Deno.env.get('TWILIO_SID');
  const twilioToken = Deno.env.get('TWILIO_TOKEN');
  const fromNumber = Deno.env.get('NOTIFY_SMS_FROM');
  const toNumber = Deno.env.get('NOTIFY_SMS_TO');

  if (!twilioSid || !twilioToken || !fromNumber || !toNumber) {
    console.warn('Twilio not configured, skipping SMS');
    return;
  }

  const auth = btoa(`${twilioSid}:${twilioToken}`);

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        From: fromNumber,
        To: toNumber,
        Body: message,
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    console.error('Twilio error:', error);
    throw new Error(`Failed to send SMS: ${response.statusText}`);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const body = await req.json();
    const { message_id } = body;

    if (!message_id) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Missing message_id' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: message, error: msgError } = await supabaseClient
      .from('whatnot_messages')
      .select('*')
      .eq('id', message_id)
      .maybeSingle();

    if (msgError) {
      throw msgError;
    }

    if (!message) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Message not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const messageText = message.text || message.message_text || '';
    const result = await processMessage(messageText);

    if (result.canAutoReply && result.reply) {
      await supabaseClient
        .from('whatnot_messages')
        .update({
          category: result.category,
          status: 'pending',
          auto_reply: result.reply,
          updated_at: new Date().toISOString(),
        })
        .eq('id', message.id);

      await supabaseClient
        .from('jobs')
        .insert({
          type: 'send_ai_reply',
          status: 'queued',
          payload: {
            platform_id: message.platform_id || message.message_id,
            reply_text: result.reply,
          },
          scheduled_for: new Date().toISOString(),
        });

      return new Response(
        JSON.stringify({
          ok: true,
          category: result.category,
          action: 'queued_for_auto_reply',
          reply: result.reply,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    } else {
      await supabaseClient
        .from('whatnot_messages')
        .update({
          category: result.category || 'complex',
          status: 'manual_review',
          updated_at: new Date().toISOString(),
        })
        .eq('id', message.id);

      try {
        const smsText = `Manual review: ${message.from_name || message.customer_name} — ${messageText.slice(0, 120)}`;
        await sendTwilioSMS(smsText);
      } catch (smsError) {
        console.error('SMS send failed:', smsError);
      }

      return new Response(
        JSON.stringify({
          ok: true,
          category: result.category,
          action: 'flagged_for_manual_review',
          sms_sent: true,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
  } catch (error) {
    console.error('Process message error:', error);
    return new Response(
      JSON.stringify({ ok: false, error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
