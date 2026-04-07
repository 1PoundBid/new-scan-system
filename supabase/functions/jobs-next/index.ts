import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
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
    const url = new URL(req.url);
    const jobType = url.searchParams.get('type');

    if (!jobType) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Missing type parameter' }),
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

    const { data: jobs, error } = await supabaseClient
      .from('jobs')
      .select('*')
      .eq('type', jobType)
      .eq('status', 'queued')
      .lte('scheduled_for', new Date().toISOString())
      .order('scheduled_for', { ascending: true })
      .limit(1);

    if (error) {
      throw error;
    }

    if (!jobs || jobs.length === 0) {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    const job = jobs[0];

    const { error: updateError } = await supabaseClient
      .from('jobs')
      .update({
        status: 'running',
        runs: job.runs + 1,
        updated_at: new Date().toISOString(),
      })
      .eq('id', job.id);

    if (updateError) {
      throw updateError;
    }

    return new Response(
      JSON.stringify({
        job_id: job.id,
        payload: job.payload,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Jobs next error:', error);
    return new Response(
      JSON.stringify({ ok: false, error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
