import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Stripe from "npm:stripe@14.14.0";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, Stripe-Signature",
};

// Helper function to safely convert Stripe timestamps to ISO strings
function safeTimestampToISO(timestamp: number | null | undefined): string | null {
  if (!timestamp || typeof timestamp !== 'number' || timestamp <= 0) {
    return null;
  }

  try {
    const date = new Date(timestamp * 1000);
    // Check if date is valid
    if (isNaN(date.getTime())) {
      console.warn(`Invalid timestamp: ${timestamp}`);
      return null;
    }
    return date.toISOString();
  } catch (error) {
    console.error(`Error converting timestamp ${timestamp}:`, error);
    return null;
  }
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

    const signature = req.headers.get("stripe-signature");
    if (!signature) {
      throw new Error("Missing Stripe signature");
    }

    const body = await req.text();
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") || "";

    const event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);

    console.log(`Processing Stripe webhook: ${event.type}`);

    // Log the event
    await supabaseClient.from("subscription_events").insert({
      event_type: event.type,
      stripe_event_id: event.id,
      event_data: event.data,
      processed: false,
    });

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(session, supabaseClient);
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionUpdated(subscription, supabaseClient);
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(subscription, supabaseClient);
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        await handleInvoicePaid(invoice, supabaseClient);
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        await handleInvoicePaymentFailed(invoice, supabaseClient);
        break;
      }

      case "payment_method.attached": {
        const paymentMethod = event.data.object as Stripe.PaymentMethod;
        await handlePaymentMethodAttached(paymentMethod, supabaseClient);
        break;
      }

      case "payment_method.detached": {
        const paymentMethod = event.data.object as Stripe.PaymentMethod;
        await handlePaymentMethodDetached(paymentMethod, supabaseClient);
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    // Mark event as processed
    await supabaseClient
      .from("subscription_events")
      .update({ processed: true })
      .eq("stripe_event_id", event.id);

    return new Response(
      JSON.stringify({ received: true }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(
      JSON.stringify({
        error: error.message || "Webhook processing failed",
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

async function handleCheckoutCompleted(
  session: Stripe.Checkout.Session,
  supabase: any
) {
  const orgId = session.metadata?.org_id;
  const planId = session.metadata?.plan_id;

  if (!orgId || !planId) {
    console.error("Missing metadata in checkout session", {
      session_id: session.id,
      metadata: session.metadata,
    });
    return;
  }

  // Validate that organization exists before creating subscription
  const { data: orgExists, error: orgCheckError } = await supabase
    .from("organizations")
    .select("id")
    .eq("id", orgId)
    .maybeSingle();

  if (orgCheckError) {
    console.error("Error checking organization existence:", orgCheckError);
    throw orgCheckError;
  }

  if (!orgExists) {
    console.error("Organization not found for checkout session", {
      org_id: orgId,
      session_id: session.id,
      customer_id: session.customer,
    });
    throw new Error(`Organization ${orgId} not found`);
  }

  // Validate that subscription plan exists
  const { data: planExists, error: planCheckError } = await supabase
    .from("subscription_plans")
    .select("id")
    .eq("id", planId)
    .maybeSingle();

  if (planCheckError) {
    console.error("Error checking plan existence:", planCheckError);
    throw planCheckError;
  }

  if (!planExists) {
    console.error("Subscription plan not found", {
      plan_id: planId,
      org_id: orgId,
      session_id: session.id,
    });
    throw new Error(`Subscription plan ${planId} not found`);
  }

  console.log("Validated organization and plan exist", { org_id: orgId, plan_id: planId });

  const subscriptionId = session.subscription as string;
  const customerId = session.customer as string;

  // Get the full subscription object to access trial dates
  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2024-10-28.acacia",
  });

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);

  // Keep trialing status separate so users know they're on trial
  const status = subscription.status;

  // For trialing subscriptions, if current_period_end is invalid, use trial_end
  const currentPeriodEnd = safeTimestampToISO(subscription.current_period_end);
  const trialEnd = safeTimestampToISO(subscription.trial_end);

  let effectivePeriodEnd = currentPeriodEnd;
  if (status === 'trialing' && !currentPeriodEnd && trialEnd) {
    console.log(`[handleCheckoutCompleted] Using trial_end as current_period_end for trialing subscription org=${orgId}`);
    effectivePeriodEnd = trialEnd;
  }

  // Update or create subscription record
  try {
    await supabase.from("organization_subscriptions").upsert({
      org_id: orgId,
      plan_id: planId,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId,
      status: status,
      billing_cycle: session.metadata?.billing_cycle || "monthly",
      current_period_start: safeTimestampToISO(subscription.current_period_start),
      current_period_end: effectivePeriodEnd,
      trial_start: safeTimestampToISO(subscription.trial_start),
      trial_end: trialEnd,
    }, {
      onConflict: "org_id",
    });
  } catch (error) {
    console.error("Error upserting subscription:", error);
    console.error("Subscription data:", {
      current_period_start: subscription.current_period_start,
      current_period_end: subscription.current_period_end,
      trial_start: subscription.trial_start,
      trial_end: subscription.trial_end,
    });
    throw error;
  }

  console.log(`Subscription created for org ${orgId} with status ${status}`);
}

async function handleSubscriptionUpdated(
  subscription: Stripe.Subscription,
  supabase: any
) {
  const orgId = subscription.metadata?.org_id;
  const planId = subscription.metadata?.plan_id;

  if (!orgId) {
    console.warn("Missing org_id in subscription metadata, cannot associate with organization", {
      subscription_id: subscription.id,
      customer_id: subscription.customer,
      metadata: subscription.metadata,
      status: subscription.status,
    });
    return;
  }

  // CRITICAL: Validate that organization exists before attempting any database operations
  // This prevents foreign key constraint violations
  const { data: orgExists, error: orgCheckError } = await supabase
    .from("organizations")
    .select("id")
    .eq("id", orgId)
    .maybeSingle();

  if (orgCheckError) {
    console.error("Error checking organization existence:", {
      error: orgCheckError,
      org_id: orgId,
      subscription_id: subscription.id,
    });
    // Don't throw - return success to Stripe but log the failure
    await supabase.from("subscription_events").insert({
      event_type: "subscription.validation_failed",
      stripe_event_id: `${subscription.id}_org_check_error`,
      event_data: {
        subscription_id: subscription.id,
        org_id: orgId,
        error: orgCheckError,
        reason: "organization_lookup_failed",
      },
      processed: false,
    });
    return;
  }

  if (!orgExists) {
    console.warn("Organization does not exist, cannot create/update subscription", {
      org_id: orgId,
      subscription_id: subscription.id,
      customer_id: subscription.customer,
      status: subscription.status,
      metadata: subscription.metadata,
    });

    // Log this validation failure for manual review
    await supabase.from("subscription_events").insert({
      event_type: "subscription.validation_failed",
      stripe_event_id: `${subscription.id}_org_not_found`,
      event_data: {
        subscription_id: subscription.id,
        org_id: orgId,
        customer_id: subscription.customer,
        reason: "organization_not_found",
        message: "Organization must be created before subscription webhooks can be processed",
      },
      processed: false,
    });

    // Return success to Stripe to prevent retries - this is likely a data inconsistency issue
    // that needs manual intervention
    return;
  }

  console.log("Validated organization exists for subscription update", { org_id: orgId });

  // Keep actual Stripe status (trialing, active, etc.)
  const status = subscription.status;

  try {
    // If we have plan_id in metadata, we can safely upsert (create or update)
    // This handles cases where subscription.created fires before checkout.session.completed
    if (planId) {
      console.log(`Subscription ${subscription.id} has plan_id in metadata, validating plan exists`);

      // Validate that subscription plan exists
      const { data: planExists, error: planCheckError } = await supabase
        .from("subscription_plans")
        .select("id")
        .eq("id", planId)
        .maybeSingle();

      if (planCheckError || !planExists) {
        console.error("Subscription plan not found, cannot process subscription", {
          plan_id: planId,
          org_id: orgId,
          subscription_id: subscription.id,
          error: planCheckError,
        });

        await supabase.from("subscription_events").insert({
          event_type: "subscription.validation_failed",
          stripe_event_id: `${subscription.id}_plan_not_found`,
          event_data: {
            subscription_id: subscription.id,
            org_id: orgId,
            plan_id: planId,
            reason: "plan_not_found",
          },
          processed: false,
        });

        return;
      }

      console.log(`Validated plan exists, proceeding with upsert`, { plan_id: planId });

      // For trialing subscriptions, if current_period_end is invalid, use trial_end
      const currentPeriodEnd = safeTimestampToISO(subscription.current_period_end);
      const trialEnd = safeTimestampToISO(subscription.trial_end);

      let effectivePeriodEnd = currentPeriodEnd;
      if (status === 'trialing' && !currentPeriodEnd && trialEnd) {
        console.log(`[handleSubscriptionUpdated] Using trial_end as current_period_end for trialing subscription org=${orgId}`);
        effectivePeriodEnd = trialEnd;
      }

      const subscriptionData = {
        org_id: orgId,
        plan_id: planId,
        stripe_subscription_id: subscription.id,
        stripe_customer_id: subscription.customer as string,
        status,
        current_period_start: safeTimestampToISO(subscription.current_period_start),
        current_period_end: effectivePeriodEnd,
        cancel_at_period_end: subscription.cancel_at_period_end,
        trial_start: safeTimestampToISO(subscription.trial_start),
        trial_end: trialEnd,
      };

      const { error } = await supabase
        .from("organization_subscriptions")
        .upsert(subscriptionData, {
          onConflict: "org_id",
        });

      if (error) {
        console.error("Error upserting subscription:", {
          error,
          org_id: orgId,
          plan_id: planId,
          subscription_id: subscription.id,
          subscription_data: subscriptionData,
          timestamps: {
            current_period_start: subscription.current_period_start,
            current_period_end: subscription.current_period_end,
            trial_start: subscription.trial_start,
            trial_end: subscription.trial_end,
          },
        });

        // Log to subscription_events for troubleshooting
        await supabase.from("subscription_events").insert({
          event_type: "subscription.upsert_failed",
          stripe_event_id: `${subscription.id}_upsert_error`,
          event_data: {
            subscription_id: subscription.id,
            org_id: orgId,
            error: error.message,
            error_details: error.details,
            error_hint: error.hint,
            error_code: error.code,
          },
          processed: false,
        });

        // Don't throw - return success to Stripe to prevent retries
        // This is a data inconsistency that needs manual review
        console.error("Returning success to Stripe despite upsert failure to prevent retries");
        return;
      }

      console.log(`Subscription upserted for ${subscription.id} with status ${status}`);
    } else {
      // No plan_id in metadata - only update if subscription exists
      console.log(`Subscription ${subscription.id} missing plan_id, attempting update only`);

      const { data: existingSubscription } = await supabase
        .from("organization_subscriptions")
        .select("id")
        .eq("stripe_subscription_id", subscription.id)
        .single();

      if (!existingSubscription) {
        console.log("Subscription not found in database, skipping (waiting for checkout event)");
        return;
      }

      // For trialing subscriptions, if current_period_end is invalid, use trial_end
      const currentPeriodEnd = safeTimestampToISO(subscription.current_period_end);
      const trialEnd = safeTimestampToISO(subscription.trial_end);

      let effectivePeriodEnd = currentPeriodEnd;
      if (status === 'trialing' && !currentPeriodEnd && trialEnd) {
        console.log(`[handleSubscriptionUpdated-update] Using trial_end as current_period_end for trialing subscription`);
        effectivePeriodEnd = trialEnd;
      }

      const subscriptionData = {
        status,
        current_period_start: safeTimestampToISO(subscription.current_period_start),
        current_period_end: effectivePeriodEnd,
        cancel_at_period_end: subscription.cancel_at_period_end,
        trial_start: safeTimestampToISO(subscription.trial_start),
        trial_end: trialEnd,
      };

      const { error } = await supabase
        .from("organization_subscriptions")
        .update(subscriptionData)
        .eq("stripe_subscription_id", subscription.id);

      if (error) {
        console.error("Error updating subscription:", error);
        throw error;
      }

      console.log(`Subscription updated for ${subscription.id} with status ${status}`);
    }
  } catch (error) {
    console.error("Failed to handle subscription update:", error);
    throw error;
  }
}

async function handleSubscriptionDeleted(
  subscription: Stripe.Subscription,
  supabase: any
) {
  await supabase
    .from("organization_subscriptions")
    .update({
      status: "canceled",
      canceled_at: new Date().toISOString(),
    })
    .eq("stripe_subscription_id", subscription.id);

  console.log(`Subscription deleted: ${subscription.id}`);
}

async function handleInvoicePaid(invoice: Stripe.Invoice, supabase: any) {
  const customerId = invoice.customer as string;
  const subscriptionId = invoice.subscription as string;

  // Get org_id from subscription
  const { data: subscription } = await supabase
    .from("organization_subscriptions")
    .select("org_id, id, plan:subscription_plans(name)")
    .eq("stripe_subscription_id", subscriptionId)
    .single();

  if (!subscription) {
    console.error("Subscription not found for invoice");
    return;
  }

  // Create or update invoice record
  await supabase.from("stripe_invoices").upsert({
    org_id: subscription.org_id,
    subscription_id: subscription.id,
    stripe_invoice_id: invoice.id,
    stripe_customer_id: customerId,
    amount_due: invoice.amount_due / 100,
    amount_paid: invoice.amount_paid / 100,
    currency: invoice.currency,
    status: "paid",
    invoice_pdf: invoice.invoice_pdf,
    hosted_invoice_url: invoice.hosted_invoice_url,
    period_start: safeTimestampToISO(invoice.period_start),
    period_end: safeTimestampToISO(invoice.period_end),
    paid_at: new Date().toISOString(),
  });

  // Get organization owner email
  const { data: org } = await supabase
    .from("organizations")
    .select("owner_id, auth.users!inner(email, raw_user_meta_data)")
    .eq("id", subscription.org_id)
    .single();

  if (org && org.users) {
    const userEmail = org.users.email;
    const userName = org.users.raw_user_meta_data?.name || userEmail.split('@')[0];

    // Queue payment receipt email
    const templateData = {
      user_name: userName,
      invoice_number: invoice.number || invoice.id,
      payment_date: new Date(invoice.created * 1000).toLocaleDateString(),
      plan_name: subscription.plan?.name || 'Subscription',
      billing_period: `${new Date(invoice.period_start * 1000).toLocaleDateString()} - ${new Date(invoice.period_end * 1000).toLocaleDateString()}`,
      amount: `$${(invoice.amount_paid / 100).toFixed(2)}`,
      next_billing_date: new Date(invoice.period_end * 1000).toLocaleDateString(),
      invoice_url: invoice.hosted_invoice_url || '',
      billing_url: `${Deno.env.get('APP_URL') || 'https://yourdomain.com'}/subscription`,
    };

    await supabase.rpc("queue_email", {
      p_user_id: org.owner_id,
      p_org_id: subscription.org_id,
      p_template_name: 'payment_receipt',
      p_to_email: userEmail,
      p_template_data: templateData,
      p_scheduled_for: new Date().toISOString(),
      p_priority: 1,
    });
  }

  console.log(`Invoice paid: ${invoice.id}`);
}

async function handleInvoicePaymentFailed(
  invoice: Stripe.Invoice,
  supabase: any
) {
  const customerId = invoice.customer as string;
  const subscriptionId = invoice.subscription as string;

  const { data: subscription } = await supabase
    .from("organization_subscriptions")
    .select("org_id, id")
    .eq("stripe_subscription_id", subscriptionId)
    .single();

  if (!subscription) {
    console.error("Subscription not found for failed invoice");
    return;
  }

  // Update subscription status
  await supabase
    .from("organization_subscriptions")
    .update({ status: "past_due" })
    .eq("id", subscription.id);

  // Create invoice record
  await supabase.from("stripe_invoices").upsert({
    org_id: subscription.org_id,
    subscription_id: subscription.id,
    stripe_invoice_id: invoice.id,
    stripe_customer_id: customerId,
    amount_due: invoice.amount_due / 100,
    amount_paid: invoice.amount_paid / 100,
    currency: invoice.currency,
    status: "open",
    invoice_pdf: invoice.invoice_pdf,
    hosted_invoice_url: invoice.hosted_invoice_url,
    period_start: safeTimestampToISO(invoice.period_start),
    period_end: safeTimestampToISO(invoice.period_end),
  });

  console.log(`Invoice payment failed: ${invoice.id}`);
}

async function handlePaymentMethodAttached(
  paymentMethod: Stripe.PaymentMethod,
  supabase: any
) {
  if (paymentMethod.type !== "card") {
    return;
  }

  const customerId = paymentMethod.customer as string;

  // Get org_id from customer
  const { data: subscription } = await supabase
    .from("organization_subscriptions")
    .select("org_id")
    .eq("stripe_customer_id", customerId)
    .single();

  if (!subscription) {
    console.error("Organization not found for payment method");
    return;
  }

  // Create payment method record
  await supabase.from("stripe_payment_methods").upsert({
    org_id: subscription.org_id,
    stripe_payment_method_id: paymentMethod.id,
    stripe_customer_id: customerId,
    type: paymentMethod.type,
    card_brand: paymentMethod.card?.brand,
    card_last4: paymentMethod.card?.last4,
    card_exp_month: paymentMethod.card?.exp_month,
    card_exp_year: paymentMethod.card?.exp_year,
    is_default: true,
  });

  console.log(`Payment method attached: ${paymentMethod.id}`);
}

async function handlePaymentMethodDetached(
  paymentMethod: Stripe.PaymentMethod,
  supabase: any
) {
  await supabase
    .from("stripe_payment_methods")
    .delete()
    .eq("stripe_payment_method_id", paymentMethod.id);

  console.log(`Payment method detached: ${paymentMethod.id}`);
}
