import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const MAX_FILE_SIZE = 100 * 1024 * 1024;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  console.log("[Upload Large PDF] Request received");

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Missing Supabase configuration");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authorization header required" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      console.error("[Upload Large PDF] Auth error:", userError);
      return new Response(
        JSON.stringify({ error: "Authentication failed. Please log in again." }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("[Upload Large PDF] User authenticated:", user.id);

    const { data: membership, error: membershipError } = await supabase
      .from('organization_members')
      .select('org_id')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();

    if (membershipError || !membership) {
      console.error("[Upload Large PDF] Organization lookup error:", membershipError);
      return new Response(
        JSON.stringify({
          error: "Your account is not associated with any organization. Please contact support."
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const orgId = membership.org_id;
    console.log("[Upload Large PDF] User belongs to organization:", orgId);

    const formData = await req.formData();
    const pdfFile = formData.get("pdf") as File;
    const batchId = formData.get("batchId") as string | null;
    const batchSequence = formData.get("batchSequence") ? parseInt(formData.get("batchSequence") as string, 10) : 1;
    const batchName = formData.get("batchName") as string | null;

    console.log("[Upload Large PDF] Batch info:", {
      batchId,
      batchSequence,
      batchName
    });

    if (!pdfFile) {
      return new Response(
        JSON.stringify({ error: "No PDF file provided" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("[Upload Large PDF] File info:", {
      name: pdfFile.name,
      size: pdfFile.size,
      type: pdfFile.type,
      sizeMB: (pdfFile.size / 1024 / 1024).toFixed(2) + " MB"
    });

    if (pdfFile.size > MAX_FILE_SIZE) {
      return new Response(
        JSON.stringify({
          error: `PDF file too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB. Your file is ${(pdfFile.size / 1024 / 1024).toFixed(2)}MB.`
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const uploadId = crypto.randomUUID();
    const timestamp = Date.now();
    const sanitizedFilename = pdfFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${orgId}/${timestamp}_${uploadId}_${sanitizedFilename}`;

    console.log("[Upload Large PDF] Uploading to storage:", storagePath);

    const { data: storageData, error: storageError } = await supabase.storage
      .from('pdf-uploads')
      .upload(storagePath, await pdfFile.arrayBuffer(), {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (storageError) {
      console.error("[Upload Large PDF] Storage error:", storageError);
      return new Response(
        JSON.stringify({
          error: `Failed to upload PDF to storage: ${storageError.message}`
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("[Upload Large PDF] File uploaded to storage successfully");

    const uploadData: any = {
      id: uploadId,
      user_id: user.id,
      org_id: orgId,
      filename: pdfFile.name,
      file_size: pdfFile.size,
      storage_path: storagePath,
      status: 'queued',
      processing_stage: 'queued',
    };

    if (batchId) {
      uploadData.batch_id = batchId;
      uploadData.batch_sequence = batchSequence;
      uploadData.batch_name = batchName;
      uploadData.is_batch_complete = false;
      console.log("[Upload Large PDF] Adding to batch:", batchId, "sequence:", batchSequence);
    }

    const { data: uploadRecord, error: insertError } = await supabase
      .from('pdf_uploads')
      .insert(uploadData)
      .select('id')
      .single();

    if (insertError) {
      console.error("[Upload Large PDF] Failed to insert upload record:", insertError);

      await supabase.storage
        .from('pdf-uploads')
        .remove([storagePath]);

      return new Response(
        JSON.stringify({
          error: `Failed to save upload record: ${insertError.message}`
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("[Upload Large PDF] Upload record created:", uploadId);
    console.log("[Upload Large PDF] File queued for background processing");

    const responseData: any = {
      success: true,
      uploadId: uploadId,
      message: "PDF uploaded successfully. Processing will begin shortly.",
      storagePath: storagePath,
      status: 'queued',
    };

    if (batchId) {
      responseData.batchId = batchId;
      responseData.batchSequence = batchSequence;
    }

    return new Response(
      JSON.stringify(responseData),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("[Upload Large PDF] Error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error occurred",
        stack: error instanceof Error ? error.stack : undefined,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});