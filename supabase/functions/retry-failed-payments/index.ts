import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface PaymentRetryConfig {
  maxRetries: number;
  retryIntervals: number[]; // Days between retries
}

const RETRY_CONFIG: PaymentRetryConfig = {
  maxRetries: 3,
  retryIntervals: [1, 3, 7], // Retry after 1 day, 3 days, 7 days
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

    console.log('[Payment Retry] Starting failed payment retry processing');

    const now = new Date();

    // Get failed payment attempts that are eligible for retry
    const { data: failedPayments, error: fetchError } = await supabaseClient
      .from('payment_attempts')
      .select(`
        *,
        organization_subscriptions!inner (
          id,
          org_id,
          stripe_subscription_id,
          stripe_customer_id,
          status,
          organizations (id, name)
        )
      `)
      .eq('status', 'failed')
      .lt('retry_count', RETRY_CONFIG.maxRetries)
      .or('next_retry_at.is.null,next_retry_at.lte.' + now.toISOString());

    if (fetchError) {
      console.error('[Payment Retry] Error fetching failed payments:', fetchError);
      throw fetchError;
    }

    console.log(`[Payment Retry] Found ${failedPayments?.length || 0} payments to retry`);

    const results = {
      succeeded: [] as string[],
      failed: [] as Array<{ payment_id: string; reason: string }>,
      maxRetriesReached: [] as string[],
    };

    for (const payment of failedPayments || []) {
      const subscription = payment.organization_subscriptions;
      const orgId = subscription.org_id;
      const orgName = subscription.organizations?.name || 'Unknown';

      try {
        console.log(`[Payment Retry] Attempting retry ${payment.retry_count + 1} for ${orgName}`);

        // In a real implementation, this would call Stripe API to retry the payment
        // For demonstration, we'll simulate the retry logic

        const retrySuccessful = Math.random() > 0.5; // Simulate 50% success rate

        if (retrySuccessful) {
          // Payment succeeded - update payment attempt
          await supabaseClient
            .from('payment_attempts')
            .update({
              status: 'succeeded',
              retry_count: payment.retry_count + 1,
              succeeded_at: now.toISOString(),
              updated_at: now.toISOString(),
            })
            .eq('id', payment.id);

          // Reactivate subscription if it was on hold
          if (subscription.status === 'past_due') {
            await supabaseClient
              .from('organization_subscriptions')
              .update({
                status: 'active',
                updated_at: now.toISOString(),
              })
              .eq('id', subscription.id);
          }

          // Log success
          await supabaseClient.rpc('log_security_event', {
            p_org_id: orgId,
            p_user_id: null,
            p_event_type: 'payment_retry_success',
            p_event_data: {
              payment_id: payment.id,
              retry_count: payment.retry_count + 1,
            },
            p_severity: 'info',
          });

          results.succeeded.push(payment.id);
          console.log(`[Payment Retry] Payment succeeded for ${orgName}`);
        } else {
          // Payment failed again
          const newRetryCount = payment.retry_count + 1;

          if (newRetryCount >= RETRY_CONFIG.maxRetries) {
            // Max retries reached - suspend subscription
            await supabaseClient
              .from('payment_attempts')
              .update({
                status: 'failed',
                retry_count: newRetryCount,
                updated_at: now.toISOString(),
                next_retry_at: null,
              })
              .eq('id', payment.id);

            await supabaseClient
              .from('organization_subscriptions')
              .update({
                status: 'cancelled',
                cancelled_at: now.toISOString(),
                cancellation_reason: 'Payment failed after maximum retries',
              })
              .eq('id', subscription.id);

            // Log cancellation
            await supabaseClient.rpc('log_security_event', {
              p_org_id: orgId,
              p_user_id: null,
              p_event_type: 'subscription_cancelled_payment_failure',
              p_event_data: {
                payment_id: payment.id,
                retry_count: newRetryCount,
              },
              p_severity: 'warning',
            });

            results.maxRetriesReached.push(payment.id);
            console.log(`[Payment Retry] Max retries reached for ${orgName}, subscription cancelled`);
          } else {
            // Schedule next retry
            const daysUntilNextRetry = RETRY_CONFIG.retryIntervals[newRetryCount] || 7;
            const nextRetryDate = new Date(now);
            nextRetryDate.setDate(nextRetryDate.getDate() + daysUntilNextRetry);

            await supabaseClient
              .from('payment_attempts')
              .update({
                retry_count: newRetryCount,
                next_retry_at: nextRetryDate.toISOString(),
                updated_at: now.toISOString(),
              })
              .eq('id', payment.id);

            // Mark subscription as past_due if not already
            if (subscription.status === 'active') {
              await supabaseClient
                .from('organization_subscriptions')
                .update({
                  status: 'past_due',
                  updated_at: now.toISOString(),
                })
                .eq('id', subscription.id);
            }

            results.failed.push({
              payment_id: payment.id,
              reason: `Retry ${newRetryCount} failed, next retry scheduled for ${nextRetryDate.toISOString()}`,
            });

            console.log(`[Payment Retry] Retry failed for ${orgName}, scheduling next attempt`);
          }
        }
      } catch (err: any) {
        console.error(`[Payment Retry] Error processing ${orgName}:`, err);
        results.failed.push({
          payment_id: payment.id,
          reason: err.message,
        });
      }
    }

    const summary = {
      total: failedPayments?.length || 0,
      succeeded: results.succeeded.length,
      failed: results.failed.length,
      maxRetriesReached: results.maxRetriesReached.length,
    };

    console.log('[Payment Retry] Processing complete:', summary);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Payment retry processing completed',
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
    console.error("[Payment Retry] Fatal error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Failed to process payment retries",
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
