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
    const { broadcast_id } = payload;

    if (!broadcast_id) {
      return new Response(
        JSON.stringify({ error: "Missing required field: broadcast_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: broadcast, error: broadcastError } = await supabase
      .from('broadcast_emails')
      .select('*')
      .eq('id', broadcast_id)
      .maybeSingle();

    if (broadcastError || !broadcast) {
      throw new Error("Broadcast not found");
    }

    // Verify user has permission
    if (broadcast.org_id) {
      const { data: member } = await supabase
        .from('organization_members')
        .select('role')
        .eq('org_id', broadcast.org_id)
        .eq('user_id', user.id)
        .eq('status', 'active')
        .maybeSingle();

      if (!member || !['owner', 'admin'].includes(member.role)) {
        throw new Error("Insufficient permissions");
      }
    }

    // Update broadcast status to sending
    await supabase
      .from('broadcast_emails')
      .update({ status: 'sending', started_at: new Date().toISOString() })
      .eq('id', broadcast_id);

    // Get target audience
    let query = supabase
      .from('organization_members')
      .select(`
        user_id,
        organization:organizations!inner(id, name),
        user:auth.users!inner(email, raw_user_meta_data)
      `)
      .eq('status', 'active');

    if (broadcast.org_id) {
      query = query.eq('org_id', broadcast.org_id);
    }

    // Apply audience filters if any
    const targetAudience = broadcast.target_audience || {};
    if (targetAudience.roles && Array.isArray(targetAudience.roles)) {
      query = query.in('role', targetAudience.roles);
    }

    const { data: recipients, error: recipientsError } = await query;

    if (recipientsError) {
      throw recipientsError;
    }

    if (!recipients || recipients.length === 0) {
      await supabase
        .from('broadcast_emails')
        .update({ 
          status: 'sent', 
          completed_at: new Date().toISOString(),
          total_recipients: 0 
        })
        .eq('id', broadcast_id);

      return new Response(
        JSON.stringify({ success: true, recipients_queued: 0, message: 'No recipients found' }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update total recipients
    await supabase
      .from('broadcast_emails')
      .update({ total_recipients: recipients.length })
      .eq('id', broadcast_id);

    let queued = 0;

    // Queue emails for each recipient
    for (const recipient of recipients) {
      const templateData = {
        user_name: recipient.user.raw_user_meta_data?.name || recipient.user.email.split('@')[0],
        org_name: recipient.organization.name,
        body_html: broadcast.body_html,
      };

      const { error: queueError } = await supabase.rpc("queue_email", {
        p_user_id: recipient.user_id,
        p_org_id: broadcast.org_id || recipient.organization.id,
        p_template_name: 'broadcast_announcement',
        p_to_email: recipient.user.email,
        p_template_data: templateData,
        p_scheduled_for: new Date().toISOString(),
        p_priority: 3,
      });

      if (!queueError) {
        queued++;
      }
    }

    // Update broadcast with sent count
    await supabase
      .from('broadcast_emails')
      .update({ 
        status: 'sent',
        sent_count: queued,
        completed_at: new Date().toISOString()
      })
      .eq('id', broadcast_id);

    return new Response(
      JSON.stringify({
        success: true,
        recipients_queued: queued,
        total_recipients: recipients.length,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in send-broadcast-email:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});