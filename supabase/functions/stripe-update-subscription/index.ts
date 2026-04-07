import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Stripe from "npm:stripe@14.14.0";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface UpdateRequest {
  orgId: string;
  newPlanSlug: string;
  billingCycle?: 'monthly' | 'yearly';
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2024-10-28.acacia",
    });

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);

    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    const requestData: UpdateRequest = await req.json();
    const { orgId, newPlanSlug, billingCycle } = requestData;

    // Verify user is owner of the organization
    const { data: membership, error: membershipError } = await supabaseClient
      .from("organization_members")
      .select("role")
      .eq("org_id", orgId)
      .eq("user_id", user.id)
      .single();

    if (membershipError || membership?.role !== "owner") {
      throw new Error("Only organization owners can update subscriptions");
    }

    // Get current subscription
    const { data: currentSub, error: subError } = await supabaseClient
      .from("organization_subscriptions")
      .select("*, plan:subscription_plans(*)")
      .eq("org_id", orgId)
      .single();

    if (subError || !currentSub) {
      throw new Error("No active subscription found");
    }

    // Get new plan details
    const { data: newPlan, error: planError } = await supabaseClient
      .from("subscription_plans")
      .select("*")
      .eq("slug", newPlanSlug)
      .single();

    if (planError || !newPlan) {
      throw new Error("Plan not found");
    }

    // Handle downgrade to free plan
    if (newPlanSlug === 'free') {
      if (currentSub.stripe_subscription_id) {
        // Cancel at period end
        await stripe.subscriptions.update(currentSub.stripe_subscription_id, {
          cancel_at_period_end: true,
        });

        await supabaseClient
          .from("organization_subscriptions")
          .update({
            cancel_at_period_end: true,
          })
          .eq("id", currentSub.id);

        return new Response(
          JSON.stringify({
            success: true,
            message: "Subscription will be cancelled at the end of the billing period",
          }),
          {
            status: 200,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }
    }

    // If no Stripe subscription exists, redirect to checkout
    if (!currentSub.stripe_subscription_id) {
      return new Response(
        JSON.stringify({
          requiresCheckout: true,
          message: "No active subscription, please complete checkout",
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    // Update existing subscription with proration
    const subscription = await stripe.subscriptions.retrieve(
      currentSub.stripe_subscription_id
    );

    const currentItemId = subscription.items.data[0].id;
    const cycle = billingCycle || currentSub.billing_cycle;
    const newPrice = cycle === 'monthly' ? newPlan.price_monthly : newPlan.price_yearly;

    // Update subscription with new price
    // Note: In production, you should use Price IDs from Stripe Dashboard
    const updatedSubscription = await stripe.subscriptions.update(
      currentSub.stripe_subscription_id,
      {
        items: [
          {
            id: currentItemId,
            price_data: {
              currency: "gbp",
              product_data: {
                name: newPlan.name,
                description: newPlan.description,
              },
              unit_amount: Math.round(newPrice * 100),
              recurring: {
                interval: cycle === 'monthly' ? 'month' : 'year',
              },
            },
          },
        ],
        proration_behavior: "create_prorations",
        metadata: {
          org_id: orgId,
          plan_id: newPlan.id,
          plan_slug: newPlanSlug,
          billing_cycle: cycle,
        },
      }
    );

    // Update subscription in database
    await supabaseClient
      .from("organization_subscriptions")
      .update({
        plan_id: newPlan.id,
        billing_cycle: cycle,
        cancel_at_period_end: false,
      })
      .eq("id", currentSub.id);

    return new Response(
      JSON.stringify({
        success: true,
        subscription: updatedSubscription,
        message: "Subscription updated successfully",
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
    console.error("Error updating subscription:", error);
    return new Response(
      JSON.stringify({
        error: error.message || "Failed to update subscription",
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
