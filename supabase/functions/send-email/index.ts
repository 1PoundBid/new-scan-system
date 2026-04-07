import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { sendEmail, renderTemplate } from "../_shared/emailService.ts";
import { emailTemplates } from "../_shared/emailTemplates.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface SendEmailRequest {
  template_name: string;
  to_email: string;
  template_data?: Record<string, any>;
  scheduled_for?: string;
  priority?: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Missing Supabase configuration");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    const requestData: SendEmailRequest = await req.json();
    const { template_name, to_email, template_data = {}, scheduled_for, priority = 3 } = requestData;

    if (!template_name || !to_email) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: template_name, to_email" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { data: userOrg } = await supabase
      .from("organization_members")
      .select("org_id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    const scheduledDate = scheduled_for ? new Date(scheduled_for) : new Date();

    const { data: queueResult, error: queueError } = await supabase.rpc(
      "queue_email",
      {
        p_user_id: user.id,
        p_org_id: userOrg?.org_id || null,
        p_template_name: template_name,
        p_to_email: to_email,
        p_template_data: template_data,
        p_scheduled_for: scheduledDate.toISOString(),
        p_priority: priority,
      }
    );

    if (queueError) {
      throw queueError;
    }

    if (queueResult === null) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "Email not queued due to user preferences",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        queue_id: queueResult,
        message: "Email queued successfully",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in send-email function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});