import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-Timestamp, X-Signature, X-Idempotency-Key",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const body = await req.json();
    const { message_platform_id, reply_text } = body;

    if (!message_platform_id || !reply_text) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Missing message_platform_id or reply_text' }),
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
      .select('id')
      .eq('platform_id', message_platform_id)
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

    const { data: reply, error: replyError } = await supabaseClient
      .from('whatnot_replies')
      .insert({
        message_id: message.id,
        reply_text,
        sent_by: 'AI',
        transport: 'api',
        sent_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (replyError) {
      throw replyError;
    }

    const { error: updateError } = await supabaseClient
      .from('whatnot_messages')
      .update({
        status: 'auto_replied',
        auto_reply: reply_text,
        updated_at: new Date().toISOString(),
      })
      .eq('id', message.id);

    if (updateError) {
      throw updateError;
    }

    return new Response(
      JSON.stringify({ ok: true, reply_id: reply.id }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Outbound send-reply error:', error);
    return new Response(
      JSON.stringify({ ok: false, error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
