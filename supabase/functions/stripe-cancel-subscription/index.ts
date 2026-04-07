import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Stripe from "npm:stripe@14.14.0";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface CancelRequest {
  orgId: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    console.log("[stripe-cancel-subscription] Request received");

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2024-10-28.acacia",
    });

    console.log("[stripe-cancel-subscription] Stripe client initialized");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      console.error("[stripe-cancel-subscription] Missing authorization header");
      throw new Error("Missing authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);

    if (userError || !user) {
      console.error("[stripe-cancel-subscription] Unauthorized:", userError);
      throw new Error("Unauthorized");
    }

    console.log("[stripe-cancel-subscription] User authenticated:", user.id);

    const requestData: CancelRequest = await req.json();
    const { orgId } = requestData;

    if (!orgId) {
      console.error("[stripe-cancel-subscription] Missing orgId in request");
      throw new Error("Organization ID is required");
    }

    console.log("[stripe-cancel-subscription] Processing cancellation for org:", orgId);

    // Verify user is owner of the organization
    const { data: membership, error: membershipError } = await supabaseClient
      .from("organization_members")
      .select("role")
      .eq("org_id", orgId)
      .eq("user_id", user.id)
      .single();

    console.log("[stripe-cancel-subscription] Membership check:", { membership, membershipError });

    if (membershipError || membership?.role !== "owner") {
      console.error("[stripe-cancel-subscription] User is not owner or membership not found");
      throw new Error("Only organization owners can cancel subscriptions");
    }

    // Get current subscription
    const { data: subscription, error: subError } = await supabaseClient
      .from("organization_subscriptions")
      .select("id, stripe_subscription_id, current_period_end")
      .eq("org_id", orgId)
      .single();

    console.log("[stripe-cancel-subscription] Subscription lookup:", {
      found: !!subscription,
      stripe_subscription_id: subscription?.stripe_subscription_id,
      error: subError
    });

    if (subError || !subscription) {
      console.error("[stripe-cancel-subscription] No subscription found:", subError);
      throw new Error("No active subscription found");
    }

    if (!subscription.stripe_subscription_id) {
      console.error("[stripe-cancel-subscription] Missing stripe_subscription_id for org:", orgId);
      throw new Error("No Stripe subscription found for this organization");
    }

    console.log("[stripe-cancel-subscription] Calling Stripe API to cancel subscription:", subscription.stripe_subscription_id);

    // Cancel subscription in Stripe at period end
    const updatedStripeSubscription = await stripe.subscriptions.update(
      subscription.stripe_subscription_id,
      {
        cancel_at_period_end: true,
      }
    );

    console.log("[stripe-cancel-subscription] Stripe API success - cancel_at_period_end:", updatedStripeSubscription.cancel_at_period_end);

    // Update local database to match
    const { error: updateError } = await supabaseClient
      .from("organization_subscriptions")
      .update({
        cancel_at_period_end: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", subscription.id);

    if (updateError) {
      console.error("[stripe-cancel-subscription] Error updating local subscription:", updateError);
      // Don't throw - Stripe cancellation succeeded, webhook will sync
    } else {
      console.log("[stripe-cancel-subscription] Local database updated successfully");
    }

    console.log("[stripe-cancel-subscription] Cancellation complete, sending success response");

    return new Response(
      JSON.stringify({
        success: true,
        message: "Subscription will be canceled at the end of the billing period",
        cancel_at: updatedStripeSubscription.cancel_at || subscription.current_period_end,
        current_period_end: subscription.current_period_end,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("[stripe-cancel-subscription] ERROR:", error);
    console.error("[stripe-cancel-subscription] Error stack:", error.stack);
    return new Response(
      JSON.stringify({
        error: error.message || "Failed to cancel subscription",
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
