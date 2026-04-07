import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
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
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log('[Subscription Renewal] Starting renewal processing');

    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Find subscriptions that are about to expire or have expired
    const { data: expiringSubscriptions, error: fetchError } = await supabaseClient
      .from('organization_subscriptions')
      .select(`
        *,
        organizations (id, name, created_at),
        subscription_plans (name, slug, price_monthly, price_yearly)
      `)
      .eq('status', 'active')
      .lte('current_period_end', tomorrow.toISOString());

    if (fetchError) {
      console.error('[Subscription Renewal] Error fetching subscriptions:', fetchError);
      throw fetchError;
    }

    console.log(`[Subscription Renewal] Found ${expiringSubscriptions?.length || 0} subscriptions to process`);

    const results = {
      renewed: [] as string[],
      failed: [] as Array<{ org_id: string; reason: string }>,
      cancelled: [] as string[],
      notified: [] as string[],
    };

    for (const subscription of expiringSubscriptions || []) {
      const orgId = subscription.org_id;
      const orgName = subscription.organizations?.name || 'Unknown';

      try {
        // Check if subscription has Stripe subscription ID
        if (subscription.stripe_subscription_id) {
          // In a real implementation, this would call Stripe API to check payment status
          // For now, we'll simulate the renewal logic

          console.log(`[Subscription Renewal] Processing Stripe renewal for ${orgName}`);

          // Calculate new period
          const currentEnd = new Date(subscription.current_period_end);
          const newEnd = new Date(currentEnd);

          if (subscription.interval === 'yearly') {
            newEnd.setFullYear(newEnd.getFullYear() + 1);
          } else {
            newEnd.setMonth(newEnd.getMonth() + 1);
          }

          // Update subscription with new period
          const { error: updateError } = await supabaseClient
            .from('organization_subscriptions')
            .update({
              current_period_start: currentEnd.toISOString(),
              current_period_end: newEnd.toISOString(),
              updated_at: now.toISOString(),
            })
            .eq('id', subscription.id);

          if (updateError) {
            console.error(`[Subscription Renewal] Update error for ${orgName}:`, updateError);
            results.failed.push({ org_id: orgId, reason: updateError.message });
            continue;
          }

          // Log renewal event
          await supabaseClient.rpc('log_security_event', {
            p_org_id: orgId,
            p_user_id: null,
            p_event_type: 'subscription_renewed',
            p_event_data: {
              subscription_id: subscription.id,
              plan: subscription.subscription_plans?.slug,
              new_period_end: newEnd.toISOString(),
            },
            p_severity: 'info',
          });

          results.renewed.push(orgId);
          console.log(`[Subscription Renewal] Successfully renewed for ${orgName}`);
        } else {
          // No Stripe ID - handle manual/free subscriptions
          if (subscription.subscription_plans?.slug === 'free') {
            // Free plans don't expire, just update the period
            const currentEnd = new Date(subscription.current_period_end);
            const newEnd = new Date(currentEnd);
            newEnd.setMonth(newEnd.getMonth() + 1);

            await supabaseClient
              .from('organization_subscriptions')
              .update({
                current_period_start: currentEnd.toISOString(),
                current_period_end: newEnd.toISOString(),
              })
              .eq('id', subscription.id);

            results.renewed.push(orgId);
          } else {
            // Paid subscription without Stripe ID - flag for review
            console.warn(`[Subscription Renewal] Missing Stripe ID for paid subscription: ${orgName}`);
            results.failed.push({
              org_id: orgId,
              reason: 'Missing payment method',
            });
          }
        }
      } catch (err: any) {
        console.error(`[Subscription Renewal] Error processing ${orgName}:`, err);
        results.failed.push({ org_id: orgId, reason: err.message });
      }
    }

    // Send summary notification
    const summary = {
      total: expiringSubscriptions?.length || 0,
      renewed: results.renewed.length,
      failed: results.failed.length,
      cancelled: results.cancelled.length,
    };

    console.log('[Subscription Renewal] Processing complete:', summary);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Subscription renewal processing completed',
        summary,
        results,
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
    console.error("[Subscription Renewal] Fatal error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Failed to process subscription renewals",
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
