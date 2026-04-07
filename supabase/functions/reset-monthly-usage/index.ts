import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface UsageResetResult {
  organization_id: string;
  organization_name: string;
  previous_usage: number;
  plan: string;
  reset_at: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log('[Usage Reset] Starting monthly usage reset');

    // Get all active organizations with their current usage
    const { data: orgs, error: orgsError } = await supabaseClient
      .from('organizations')
      .select(`
        id,
        name,
        organization_subscriptions!inner (
          id,
          plan_id,
          status,
          subscription_plans (
            name,
            slug
          )
        )
      `)
      .eq('organization_subscriptions.status', 'active');

    if (orgsError) {
      console.error('[Usage Reset] Error fetching organizations:', orgsError);
      throw orgsError;
    }

    console.log(`[Usage Reset] Found ${orgs?.length || 0} organizations to process`);

    const results: UsageResetResult[] = [];
    const errors: Array<{ org_id: string; error: string }> = [];

    for (const org of orgs || []) {
      try {
        const orgId = org.id;
        const orgName = org.name;
        const subscription = org.organization_subscriptions[0];
        const planName = subscription?.subscription_plans?.name || 'Unknown';

        // Get current month's usage
        const currentMonth = new Date();
        const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
        const monthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);

        const { count: orderCount, error: countError } = await supabaseClient
          .from('orders')
          .select('*', { count: 'exact', head: true })
          .eq('org_id', orgId)
          .gte('created_at', monthStart.toISOString())
          .lte('created_at', monthEnd.toISOString());

        if (countError) {
          console.error(`[Usage Reset] Error counting orders for ${orgName}:`, countError);
          errors.push({ org_id: orgId, error: countError.message });
          continue;
        }

        // Archive current month's usage for historical tracking
        const { error: archiveError } = await supabaseClient
          .from('usage_history')
          .insert({
            org_id: orgId,
            period_start: monthStart.toISOString(),
            period_end: monthEnd.toISOString(),
            orders_count: orderCount || 0,
            api_calls_count: 0, // Could be enhanced to track API calls
            plan_id: subscription.plan_id,
          });

        if (archiveError) {
          console.error(`[Usage Reset] Error archiving usage for ${orgName}:`, archiveError);
          // Continue even if archiving fails
        }

        // Log the reset event
        await supabaseClient.rpc('log_security_event', {
          p_org_id: orgId,
          p_user_id: null,
          p_event_type: 'usage_reset',
          p_event_data: {
            previous_usage: orderCount || 0,
            reset_date: new Date().toISOString(),
            plan: planName,
          },
          p_severity: 'info',
        });

        results.push({
          organization_id: orgId,
          organization_name: orgName,
          previous_usage: orderCount || 0,
          plan: planName,
          reset_at: new Date().toISOString(),
        });

        console.log(`[Usage Reset] Reset completed for ${orgName}: ${orderCount || 0} orders`);
      } catch (err: any) {
        console.error(`[Usage Reset] Error processing organization ${org.id}:`, err);
        errors.push({ org_id: org.id, error: err.message });
      }
    }

    // Send notification if there were errors
    if (errors.length > 0) {
      console.error('[Usage Reset] Completed with errors:', errors);
    }

    console.log(`[Usage Reset] Successfully reset usage for ${results.length} organizations`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Usage reset completed for ${results.length} organizations`,
        results,
        errors: errors.length > 0 ? errors : undefined,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error: any) {
    console.error("[Usage Reset] Fatal error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Failed to reset monthly usage",
        timestamp: new Date().toISOString(),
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
