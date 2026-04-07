import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  console.log("[PDF Background] Request received");

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Missing Supabase configuration");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const { uploadId, storagePath, orgId } = await req.json();

    if (!uploadId || !storagePath || !orgId) {
      return new Response(
        JSON.stringify({ error: "Missing required parameters" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("[PDF Background] Processing upload:", uploadId);
    console.log("[PDF Background] Storage path:", storagePath);
    console.log("[PDF Background] Organization:", orgId);

    await supabase
      .from('pdf_uploads')
      .update({
        status: 'processing',
        processing_stage: 'downloading',
        processing_started_at: new Date().toISOString()
      })
      .eq('id', uploadId);

    const { data: pdfBlob, error: downloadError } = await supabase.storage
      .from('pdf-uploads')
      .download(storagePath);

    if (downloadError || !pdfBlob) {
      console.error("[PDF Background] Download error:", downloadError);
      await supabase
        .from('pdf_uploads')
        .update({
          status: 'failed',
          processing_stage: 'failed',
          error_details: { message: `Failed to download PDF: ${downloadError?.message}` }
        })
        .eq('id', uploadId);
      return new Response(
        JSON.stringify({ error: "Failed to download PDF from storage" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("[PDF Background] PDF downloaded, converting to file for extraction...");

    await supabase
      .from('pdf_uploads')
      .update({
        processing_stage: 'extracting',
        progress_percentage: 30
      })
      .eq('id', uploadId);

    const file = new File([pdfBlob], 'document.pdf', { type: 'application/pdf' });
    const formData = new FormData();
    formData.append('pdf', file);

    const extractResponse = await fetch(
      `${supabaseUrl}/functions/v1/extract-whatnot-pdf`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseKey}`,
        },
        body: formData,
      }
    );

    if (!extractResponse.ok) {
      const extractError = await extractResponse.text();
      console.error("[PDF Background] Extract failed:", extractError);
      await supabase
        .from('pdf_uploads')
        .update({
          status: 'failed',
          processing_stage: 'failed',
          error_details: { message: `Extraction failed: ${extractError}` }
        })
        .eq('id', uploadId);
      return new Response(
        JSON.stringify({ error: `Failed to extract PDF data: ${extractError}` }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const extractResult = await extractResponse.json();
    console.log("[PDF Background] Extraction complete:", {
      totalOrders: extractResult.result?.totalOrders,
      totalItems: extractResult.result?.totalItems,
    });

    await supabase
      .from('pdf_uploads')
      .update({
        status: 'completed',
        processing_stage: 'completed',
        progress_percentage: 100,
        total_orders: extractResult.result?.totalOrders || 0,
        total_items: extractResult.result?.totalItems || 0,
        raw_data: {
          items: extractResult.result?.items || [],
          errors: extractResult.result?.errors || [],
          warnings: extractResult.result?.warnings || [],
        },
        completed_at: new Date().toISOString(),
        processing_completed_at: new Date().toISOString()
      })
      .eq('id', uploadId);

    console.log("[PDF Background] Processing complete!");

    return new Response(
      JSON.stringify({
        success: true,
        uploadId,
        result: extractResult,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("[PDF Background] Error:", error);

    try {
      const body = await req.clone().json();
      if (body.uploadId) {
        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        if (supabaseUrl && supabaseKey) {
          const supabase = createClient(supabaseUrl, supabaseKey);
          await supabase
            .from('pdf_uploads')
            .update({
              status: 'failed',
              processing_stage: 'failed',
              error_details: {
                message: error instanceof Error ? error.message : "Unknown error",
                stack: error instanceof Error ? error.stack : undefined
              }
            })
            .eq('id', body.uploadId);
        }
      }
    } catch (cleanupError) {
      console.error("[PDF Background] Error during error cleanup:", cleanupError);
    }

    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});