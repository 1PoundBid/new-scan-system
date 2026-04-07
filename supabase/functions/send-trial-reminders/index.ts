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

    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Find subscriptions expiring in 3 days
    const { data: expiring3Days } = await supabase
      .from('organization_subscriptions')
      .select(`
        *,
        organization:organizations!inner(
          id,
          name,
          owner_id
        )
      `)
      .eq('status', 'trialing')
      .gte('trial_end', now.toISOString())
      .lte('trial_end', threeDaysFromNow.toISOString());

    // Find subscriptions expiring in 7 days
    const { data: expiring7Days } = await supabase
      .from('organization_subscriptions')
      .select(`
        *,
        organization:organizations!inner(
          id,
          name,
          owner_id
        )
      `)
      .eq('status', 'trialing')
      .gte('trial_end', threeDaysFromNow.toISOString())
      .lte('trial_end', sevenDaysFromNow.toISOString());

    const reminders = [];

    // Process 3-day reminders
    if (expiring3Days) {
      for (const subscription of expiring3Days) {
        const { data: user } = await supabase.auth.admin.getUserById(subscription.organization.owner_id);
        
        if (!user) continue;

        // Get usage stats
        const { data: usage } = await supabase
          .from('usage_tracking')
          .select('metric_name, metric_value')
          .eq('org_id', subscription.organization.id)
          .gte('period_start', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

        const ordersScanned = usage?.find(u => u.metric_name === 'orders_scanned')?.metric_value || 0;
        const itemsTracked = usage?.find(u => u.metric_name === 'items_tracked')?.metric_value || 0;
        
        const { data: boxes } = await supabase
          .from('boxes')
          .select('id', { count: 'exact' })
          .eq('org_id', subscription.organization.id);

        const templateData = {
          user_name: user.user?.user_metadata?.name || user.user?.email?.split('@')[0] || 'there',
          days_left: '3',
          trial_end_date: new Date(subscription.trial_end).toLocaleDateString(),
          orders_scanned: ordersScanned,
          items_tracked: itemsTracked,
          boxes_created: boxes?.length || 0,
        };

        await supabase.rpc("queue_email", {
          p_user_id: subscription.organization.owner_id,
          p_org_id: subscription.organization.id,
          p_template_name: 'trial_expiring',
          p_to_email: user.user!.email,
          p_template_data: templateData,
          p_scheduled_for: now.toISOString(),
          p_priority: 2,
        });

        reminders.push({ org_id: subscription.organization.id, days_left: 3 });
      }
    }

    // Process 7-day reminders
    if (expiring7Days) {
      for (const subscription of expiring7Days) {
        const { data: user } = await supabase.auth.admin.getUserById(subscription.organization.owner_id);
        
        if (!user) continue;

        const { data: usage } = await supabase
          .from('usage_tracking')
          .select('metric_name, metric_value')
          .eq('org_id', subscription.organization.id)
          .gte('period_start', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

        const ordersScanned = usage?.find(u => u.metric_name === 'orders_scanned')?.metric_value || 0;
        const itemsTracked = usage?.find(u => u.metric_name === 'items_tracked')?.metric_value || 0;
        
        const { data: boxes } = await supabase
          .from('boxes')
          .select('id', { count: 'exact' })
          .eq('org_id', subscription.organization.id);

        const templateData = {
          user_name: user.user?.user_metadata?.name || user.user?.email?.split('@')[0] || 'there',
          days_left: '7',
          trial_end_date: new Date(subscription.trial_end).toLocaleDateString(),
          orders_scanned: ordersScanned,
          items_tracked: itemsTracked,
          boxes_created: boxes?.length || 0,
        };

        await supabase.rpc("queue_email", {
          p_user_id: subscription.organization.owner_id,
          p_org_id: subscription.organization.id,
          p_template_name: 'trial_expiring',
          p_to_email: user.user!.email,
          p_template_data: templateData,
          p_scheduled_for: now.toISOString(),
          p_priority: 2,
        });

        reminders.push({ org_id: subscription.organization.id, days_left: 7 });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        reminders_sent: reminders.length,
        reminders,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in send-trial-reminders:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});