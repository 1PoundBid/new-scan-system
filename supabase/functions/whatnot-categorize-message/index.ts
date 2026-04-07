import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface MessageRequest {
  messageId: string;
  messageText: string;
  customerName: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { messageId, messageText, customerName }: MessageRequest = await req.json();

    if (!messageId || !messageText) {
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

    // Get OpenAI API key from settings
    const { data: settings } = await supabase
      .from("whatnot_settings")
      .select("value")
      .eq("key", "openai_api_key")
      .single();

    const openaiApiKey = settings?.value;

    if (!openaiApiKey) {
      // Fallback to simple categorization without OpenAI
      const lowerText = messageText.toLowerCase();
      let category: "simple" | "complex" | "unclear" = "unclear";
      let autoReply = "";
      let status = "manual_review";

      // Simple pattern matching
      if (
        lowerText.includes("thanks") ||
        lowerText.includes("thank you") ||
        lowerText.includes("awesome") ||
        lowerText.includes("great")
      ) {
        category = "simple";
        autoReply = `You're welcome, ${customerName}! I'm glad I could help. Let me know if you need anything else!`;
        status = "auto_replied";
      } else if (
        lowerText.includes("tracking") ||
        lowerText.includes("ship") ||
        lowerText.includes("when will")
      ) {
        category = "simple";
        autoReply = `Hi ${customerName}! I'll check on your order and get back to you with tracking information shortly. Thanks for your patience!`;
        status = "auto_replied";
      } else if (lowerText.length < 10) {
        category = "simple";
        autoReply = `Hi ${customerName}! Thanks for reaching out. How can I help you today?`;
        status = "auto_replied";
      } else {
        category = "complex";
        status = "manual_review";
      }

      // Update message in database
      await supabase
        .from("whatnot_messages")
        .update({
          category,
          status,
          auto_reply: autoReply || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", messageId);

      // If auto-replied, create reply record
      if (status === "auto_replied" && autoReply) {
        await supabase.from("whatnot_replies").insert({
          message_id: messageId,
          reply_text: autoReply,
          sent_by: "AI",
        });
      }

      return new Response(
        JSON.stringify({ success: true, category, status, autoReply }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Use OpenAI for categorization
    const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4",
        messages: [
          {
            role: "system",
            content: `You are an AI assistant that categorizes customer messages and generates friendly replies. 
            
            Categorize the message as:
            - "simple": Easy to answer questions, thank you messages, or short queries
            - "complex": Detailed questions, complaints, or emotional messages that need personal attention
            - "unclear": Messages that are confusing or need clarification
            
            For "simple" messages, generate a friendly, helpful reply. For "complex" or "unclear" messages, don't generate a reply.
            
            Respond with JSON:
            {
              "category": "simple" | "complex" | "unclear",
              "autoReply": "your reply text" or null,
              "reasoning": "brief explanation"
            }`,
          },
          {
            role: "user",
            content: `Customer: ${customerName}\nMessage: ${messageText}`,
          },
        ],
        temperature: 0.7,
      }),
    });

    if (!openaiResponse.ok) {
      throw new Error("OpenAI API request failed");
    }

    const openaiData = await openaiResponse.json();
    const aiResponse = JSON.parse(openaiData.choices[0].message.content);

    const category = aiResponse.category;
    const autoReply = aiResponse.autoReply;
    const status = autoReply ? "auto_replied" : "manual_review";

    // Update message in database
    await supabase
      .from("whatnot_messages")
      .update({
        category,
        status,
        auto_reply: autoReply || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", messageId);

    // If auto-replied, create reply record
    if (status === "auto_replied" && autoReply) {
      await supabase.from("whatnot_replies").insert({
        message_id: messageId,
        reply_text: autoReply,
        sent_by: "AI",
      });

      // Log the reply
      await supabase.from("whatnot_logs").insert({
        job_type: "auto_reply",
        messages_found: 0,
        replies_sent: 1,
      });
    }

    return new Response(
      JSON.stringify({ success: true, category, status, autoReply }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error categorizing message:", error);

    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});