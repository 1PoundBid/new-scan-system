import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface NotificationRequest {
  type: "email" | "sms";
  subject?: string;
  message: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { type, subject, message }: NotificationRequest = await req.json();

    if (!type || !message) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Get notification settings
    const { data: settings } = await supabase
      .from("whatnot_settings")
      .select("*");

    if (!settings) {
      throw new Error("Settings not found");
    }

    const settingsMap = new Map(settings.map(s => [s.key, s.value]));
    const notificationEmail = settingsMap.get("notification_email");
    const notificationPhone = settingsMap.get("notification_phone");

    if (type === "email") {
      if (!notificationEmail) {
        return new Response(
          JSON.stringify({ error: "Notification email not configured" }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 400,
          }
        );
      }

      // NOTE: Email sending would be implemented here
      // Options:
      // 1. Use a service like SendGrid, Resend, or AWS SES
      // 2. Use Supabase's built-in email service
      // This is a placeholder

      console.log(`Email notification to ${notificationEmail}:`, subject, message);

      return new Response(
        JSON.stringify({
          success: true,
          message: "Email notification sent (placeholder)",
          note: "Configure email service (SendGrid/Resend) for actual delivery",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (type === "sms") {
      if (!notificationPhone) {
        return new Response(
          JSON.stringify({ error: "Notification phone not configured" }),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 400,
          }
        );
      }

      // NOTE: SMS sending via Twilio would be implemented here
      // You would need to:
      // 1. Add Twilio credentials to settings
      // 2. Use Twilio's API to send SMS
      // This is a placeholder

      console.log(`SMS notification to ${notificationPhone}:`, message);

      return new Response(
        JSON.stringify({
          success: true,
          message: "SMS notification sent (placeholder)",
          note: "Configure Twilio for actual SMS delivery",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid notification type" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  } catch (error) {
    console.error("Error sending notification:", error);

    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});