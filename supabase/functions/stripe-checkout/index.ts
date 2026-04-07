import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Stripe from "npm:stripe@14.14.0";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface CheckoutRequest {
  org_id: string;
  plan_slug: string;
  billing_cycle?: 'monthly' | 'yearly';
  trial_days?: number;
  success_url?: string;
  cancel_url?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    console.log('Stripe checkout function called');

    // Validate environment variables first
    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    console.log('Environment check:', {
      stripe_key_set: !!stripeSecretKey,
      stripe_key_length: stripeSecretKey?.length || 0,
      stripe_key_prefix: stripeSecretKey?.substring(0, 7) || 'MISSING',
      supabase_url_set: !!supabaseUrl,
      service_key_set: !!supabaseServiceKey,
    });

    if (!stripeSecretKey) {
      throw new Error("STRIPE_SECRET_KEY is not set in Supabase Edge Functions. Please set this secret in Supabase Dashboard -> Settings -> Edge Functions -> Manage secrets");
    }

    if (!stripeSecretKey.startsWith('sk_')) {
      throw new Error("STRIPE_SECRET_KEY appears to be invalid. It should start with 'sk_test_' or 'sk_live_'");
    }

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Supabase credentials are not configured properly");
    }

    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2024-10-28.acacia",
    });

    const supabaseClient = createClient(
      supabaseUrl,
      supabaseServiceKey
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      console.error('Missing authorization header');
      throw new Error("Missing authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);

    if (userError || !user) {
      console.error('User authentication failed:', userError);
      throw new Error("Unauthorized");
    }

    console.log('User authenticated:', user.email);

    const requestData: CheckoutRequest = await req.json();
    const {
      org_id,
      plan_slug = 'pro',
      billing_cycle = 'monthly',
      trial_days = 14, // Default: 14 days (matches TRIAL_DAYS constant in frontend)
      success_url,
      cancel_url
    } = requestData;

    console.log('Checkout request:', { org_id, plan_slug, billing_cycle, trial_days });

    // Get the base URL - use APP_URL if set, otherwise derive from request
    const appUrl = Deno.env.get("APP_URL") || new URL(req.url).origin;
    const defaultSuccessUrl = success_url || `${appUrl}/dashboard?checkout=success`;
    const defaultCancelUrl = cancel_url || `${appUrl}/signup?checkout=cancelled`;

    // Verify user is owner of the organization
    const { data: membership, error: membershipError } = await supabaseClient
      .from("organization_members")
      .select("role")
      .eq("org_id", org_id)
      .eq("user_id", user.id)
      .single();

    if (membershipError || membership?.role !== "owner") {
      throw new Error("Only organization owners can manage subscriptions");
    }

    // Get organization details
    const { data: org, error: orgError } = await supabaseClient
      .from("organizations")
      .select("*")
      .eq("id", org_id)
      .single();

    if (orgError || !org) {
      throw new Error("Organization not found");
    }

    // Get plan details
    const { data: plan, error: planError } = await supabaseClient
      .from("subscription_plans")
      .select("*")
      .eq("slug", plan_slug)
      .single();

    if (planError || !plan) {
      throw new Error("Plan not found");
    }

    // Get or create Stripe customer
    const { data: existingSubscription } = await supabaseClient
      .from("organization_subscriptions")
      .select("stripe_customer_id")
      .eq("org_id", org_id)
      .single();

    let customerId = existingSubscription?.stripe_customer_id;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: {
          org_id: org_id,
          org_name: org.name,
        },
      });
      customerId = customer.id;
    }

    // Always use monthly pricing (£39.99/month)
    const priceAmount = 39.99;
    const priceInterval = 'month';

    // Always use 14-day trial for Pro plan (the only plan)
    const trialDays = 14;

    console.log('Creating Stripe checkout session with params:', {
      customer: customerId,
      trial_days: trialDays,
      price: priceAmount,
      org_id: org_id
    });

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "gbp",
            product_data: {
              name: plan.name,
              description: plan.description,
            },
            unit_amount: Math.round(priceAmount * 100), // Convert to pence
            recurring: {
              interval: priceInterval,
            },
          },
          quantity: 1,
        },
      ],
      subscription_data: {
        trial_period_days: trialDays,
        metadata: {
          org_id: org_id,
          plan_id: plan.id,
          plan_slug: plan_slug,
        },
      },
      payment_method_collection: "always",
      metadata: {
        org_id: org_id,
        plan_id: plan.id,
        plan_slug: plan_slug,
        billing_cycle: billing_cycle,
        trial_days: trialDays.toString(),
      },
      success_url: defaultSuccessUrl,
      cancel_url: defaultCancelUrl,
      allow_promotion_codes: true,
    });

    console.log('Stripe checkout session created:', session.id);

    // Validate that we got a valid URL
    if (!session.url) {
      console.error('Stripe session created but no URL returned:', {
        session_id: session.id,
        status: session.status,
        payment_status: session.payment_status
      });
      throw new Error('Stripe did not return a checkout URL. Please try again or contact support.');
    }

    console.log('Stripe checkout URL:', session.url);

    return new Response(
      JSON.stringify({
        checkout_url: session.url,
        session_id: session.id,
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
    console.error("Error creating checkout session:", error);

    // Return detailed error information
    const errorDetails = {
      error: error.message || "Failed to create checkout session",
      error_type: error.name || 'UnknownError',
      error_details: error.stack ? error.stack.split('\n').slice(0, 3).join('\n') : undefined,
      timestamp: new Date().toISOString(),
    };

    console.error("Full error details:", errorDetails);

    return new Response(
      JSON.stringify(errorDetails),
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
