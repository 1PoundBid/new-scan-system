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

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    const payload = await req.json();
    const { invitation_id } = payload;

    if (!invitation_id) {
      return new Response(
        JSON.stringify({ error: "Missing required field: invitation_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: invitation, error: invError } = await supabase
      .from('organization_invitations')
      .select(`
        *,
        organization:organizations!inner(name),
        inviter:auth.users!organization_invitations_invited_by_fkey(raw_user_meta_data)
      `)
      .eq('id', invitation_id)
      .maybeSingle();

    if (invError || !invitation) {
      throw new Error("Invitation not found");
    }

    const inviterName = invitation.inviter?.raw_user_meta_data?.name || 
                       invitation.inviter?.raw_user_meta_data?.email?.split('@')[0] || 
                       'A team member';

    const templateData = {
      org_name: invitation.organization.name,
      role: invitation.role,
      inviter_name: inviterName,
      invitation_url: `${Deno.env.get('APP_URL') || 'https://yourdomain.com'}/invite/${invitation.token}`,
    };

    const { data: queueResult, error: queueError } = await supabase.rpc(
      "queue_email",
      {
        p_user_id: null,
        p_org_id: invitation.org_id,
        p_template_name: 'team_invitation',
        p_to_email: invitation.email,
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
    console.error("Error in send-team-invitation:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});