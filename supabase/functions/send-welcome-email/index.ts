import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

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
    const payload = await req.json();

    const { user_id, email, name } = payload;

    if (!user_id || !email) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: user_id, email" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: userOrg } = await supabase
      .from("organization_members")
      .select("org_id")
      .eq("user_id", user_id)
      .eq("status", "active")
      .maybeSingle();

    const templateData = {
      user_name: name || email.split('@')[0],
      dashboard_url: `${Deno.env.get('APP_URL') || 'https://yourdomain.com'}/dashboard`,
      docs_url: `${Deno.env.get('APP_URL') || 'https://yourdomain.com'}/docs`,
      video_url: `${Deno.env.get('APP_URL') || 'https://yourdomain.com'}/tutorials`,
      support_url: `${Deno.env.get('APP_URL') || 'https://yourdomain.com'}/support`,
    };

    const { data: queueResult, error: queueError } = await supabase.rpc(
      "queue_email",
      {
        p_user_id: user_id,
        p_org_id: userOrg?.org_id || null,
        p_template_name: 'welcome',
        p_to_email: email,
        p_template_data: templateData,
        p_scheduled_for: new Date().toISOString(),
        p_priority: 1,
      }
    );

    if (queueError) {
      throw queueError;
    }

    return new Response(
      JSON.stringify({ success: true, queue_id: queueResult }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in send-welcome-email:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});