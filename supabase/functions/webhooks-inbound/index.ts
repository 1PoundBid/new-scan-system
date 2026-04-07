import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { validateRequest } from '../_shared/security.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-Timestamp, X-Signature, X-Idempotency-Key",
};

interface InboundMessage {
  platform_id: string;
  from_name: string;
  from_id: string;
  text: string;
  received_at: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const secret = Deno.env.get('WEBHOOK_SHARED_SECRET');
    if (!secret) {
      throw new Error('WEBHOOK_SHARED_SECRET not configured');
    }

    const clonedReq = req.clone();
    const rawBody = await clonedReq.text();

    const timestamp = req.headers.get('X-Timestamp');
    const signature = req.headers.get('X-Signature');
    const idempotencyKey = req.headers.get('X-Idempotency-Key');

    if (!timestamp || !signature || !idempotencyKey) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Missing required headers' }),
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

    let messages: InboundMessage[] = [];
    try {
      messages = JSON.parse(rawBody);
      if (!Array.isArray(messages)) {
        messages = [messages];
      }
    } catch {
      return new Response(
        JSON.stringify({ ok: false, error: 'Invalid JSON body' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    let upserted = 0;

    for (const msg of messages) {
      const { platform_id, from_name, from_id, text, received_at } = msg;

      if (!platform_id) {
        continue;
      }

      const { error } = await supabaseClient
        .from('whatnot_messages')
        .upsert(
          {
            platform_id,
            from_name,
            from_id,
            text,
            received_at: new Date(received_at).toISOString(),
            status: 'pending',
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: 'platform_id',
            ignoreDuplicates: false,
          }
        );

      if (!error) {
        upserted++;
      }
    }

    return new Response(
      JSON.stringify({ ok: true, upserted }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Webhook error:', error);
    return new Response(
      JSON.stringify({ ok: false, error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});