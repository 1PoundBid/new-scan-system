import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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
    const body = await req.json();
    const { message_id, reply_text } = body;

    if (!message_id || !reply_text) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Missing message_id or reply_text' }),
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

    const { data: reply, error: replyError } = await supabaseClient
      .from('whatnot_replies')
      .insert({
        message_id,
        reply_text,
        sent_by: 'Dan',
        transport: 'manual',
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
        status: 'replied',
        auto_reply: reply_text,
        updated_at: new Date().toISOString(),
      })
      .eq('id', message_id);

    if (updateError) {
      throw updateError;
    }

    const platformId = message.platform_id || message.message_id;
    if (platformId) {
      await supabaseClient
        .from('jobs')
        .insert({
          type: 'manual_send_request',
          status: 'queued',
          payload: {
            platform_id: platformId,
            reply_text,
          },
          scheduled_for: new Date().toISOString(),
        });
    }

    return new Response(
      JSON.stringify({ ok: true, reply_id: reply.id }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Manual send error:', error);
    return new Response(
      JSON.stringify({ ok: false, error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
