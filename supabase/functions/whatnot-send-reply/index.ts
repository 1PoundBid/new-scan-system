import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ReplyRequest {
  messageId: string;
  replyText: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { messageId, replyText }: ReplyRequest = await req.json();

    if (!messageId || !replyText) {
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

    // Get the message details
    const { data: message } = await supabase
      .from("whatnot_messages")
      .select("*")
      .eq("id", messageId)
      .single();

    if (!message) {
      return new Response(
        JSON.stringify({ error: "Message not found" }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 404,
        }
      );
    }

    // Get Whatnot credentials
    const { data: settings } = await supabase
      .from("whatnot_settings")
      .select("*");

    if (!settings) {
      throw new Error("Settings not found");
    }

    const settingsMap = new Map(settings.map(s => [s.key, s.value]));
    const whatnotUrl = settingsMap.get("whatnot_url");
    const username = settingsMap.get("whatnot_username");
    const password = settingsMap.get("whatnot_password");

    if (!whatnotUrl || !username || !password) {
      throw new Error("Whatnot credentials not configured");
    }

    // NOTE: Playwright browser automation would be implemented here
    // This is a placeholder implementation
    // In production, you would:
    // 1. Launch a headless browser
    // 2. Navigate to whatnotUrl
    // 3. Log in with username/password
    // 4. Navigate to the specific message thread
    // 5. Send the reply

    // Simulate successful send (placeholder)
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Log the manual reply
    await supabase.from("whatnot_logs").insert({
      job_type: "manual_reply",
      messages_found: 0,
      replies_sent: 1,
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: "Reply sent successfully (placeholder)",
        note: "Full Playwright implementation requires additional setup",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error sending reply:", error);

    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});