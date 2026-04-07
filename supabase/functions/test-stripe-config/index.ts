import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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
    const diagnostics = {
      stripe_secret_key_set: !!Deno.env.get("STRIPE_SECRET_KEY"),
      stripe_secret_key_length: Deno.env.get("STRIPE_SECRET_KEY")?.length || 0,
      stripe_secret_key_starts_with: Deno.env.get("STRIPE_SECRET_KEY")?.substring(0, 7) || "NOT_SET",
      stripe_webhook_secret_set: !!Deno.env.get("STRIPE_WEBHOOK_SECRET"),
      app_url_set: !!Deno.env.get("APP_URL"),
      app_url_value: Deno.env.get("APP_URL") || "NOT_SET",
      supabase_url_set: !!Deno.env.get("SUPABASE_URL"),
      supabase_service_key_set: !!Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
      all_env_vars: Object.keys(Deno.env.toObject()).filter(key =>
        !key.includes('SECRET') && !key.includes('KEY') && !key.includes('PASSWORD')
      ),
    };

    return new Response(
      JSON.stringify(diagnostics, null, 2),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error.message,
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});