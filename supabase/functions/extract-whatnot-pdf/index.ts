import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { extractWhatnotDataFromPDF } from "./pdfExtractor.ts";
import { getDocument } from "npm:pdfjs-dist@4.0.379/legacy/build/pdf.mjs";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const MAX_FILE_SIZE = 50 * 1024 * 1024;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  console.log("[PDF Extract] Request received");

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Missing Supabase configuration");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const formData = await req.formData();
    const pdfFile = formData.get("pdf") as File;
    const previewOnly = formData.get("previewOnly") === "true";

    if (!pdfFile) {
      return new Response(
        JSON.stringify({ error: "No PDF file provided" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("[PDF Extract] File info:", {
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

    const arrayBuffer = await pdfFile.arrayBuffer();
    const pdfData = new Uint8Array(arrayBuffer);

    console.log("[PDF Extract] Loading PDF document...");
    const loadingTask = getDocument({ data: pdfData });
    const pdfDoc = await loadingTask.promise;
    const totalPages = pdfDoc.numPages;
    console.log("[PDF Extract] PDF loaded. Number of pages:", totalPages);

    const textArray: string[] = [];
    const textArrayNoSpaces: string[] = [];
    let consecutiveEmptyPages = 0;
    const MAX_CONSECUTIVE_EMPTY = 10;

    console.log("[PDF Extract] Beginning text extraction...");

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      if (pageNum % 50 === 0) {
        console.log(`[PDF Extract] Processing page ${pageNum} of ${totalPages}...`);
      }

      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(" ");

      if (!pageText.trim()) {
        consecutiveEmptyPages++;
        if (consecutiveEmptyPages >= MAX_CONSECUTIVE_EMPTY) {
          console.log(`[PDF Extract] Stopped at page ${pageNum}: ${MAX_CONSECUTIVE_EMPTY} consecutive empty pages`);
          break;
        }
      } else {
        consecutiveEmptyPages = 0;
      }

      textArray.push(pageText);
      textArrayNoSpaces.push(pageText.replace(/\s+/g, ""));
    }

    const fullText = textArray.join("\n");
    const fullTextNoSpaces = textArrayNoSpaces.join("");

    console.log("[PDF Extract] Total text extracted:", fullText.length, "characters");

    const allText = fullText + fullTextNoSpaces;

    console.log("[PDF Extract] Starting Whatnot extraction...");
    const extractionResult = await extractWhatnotDataFromPDF(allText);

    if (extractionResult.errors.length > 0) {
      console.warn("[PDF Extract] Extraction completed with errors:", extractionResult.errors);
    }

    if (extractionResult.warnings.length > 0) {
      console.warn("[PDF Extract] Extraction completed with warnings:", extractionResult.warnings);
    }

    console.log("[PDF Extract] Extraction complete:", {
      totalOrders: extractionResult.totalOrders,
      totalItems: extractionResult.totalItems,
      itemCount: extractionResult.items.length,
      errorCount: extractionResult.errors.length,
      warningCount: extractionResult.warnings.length,
    });

    const authHeader = req.headers.get("Authorization");
    let uploadId = null;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const isServiceRoleRequest = authHeader && authHeader.includes(serviceRoleKey || '');

    if (isServiceRoleRequest) {
      console.log("[PDF Extract] Service role request detected - skipping user auth");
    }

    if (authHeader && !isServiceRoleRequest) {
      const token = authHeader.replace("Bearer ", "");
      const { data: { user }, error: userError } = await supabase.auth.getUser(token);

      if (userError) {
        console.error("[PDF Extract] Auth error:", userError);
        return new Response(
          JSON.stringify({ error: "Authentication failed. Please log in again." }),
          {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      if (user) {
        console.log("[PDF Extract] User authenticated:", user.id);

        const { data: membership, error: membershipError } = await supabase
          .from('organization_members')
          .select('org_id')
          .eq('user_id', user.id)
          .limit(1)
          .single();

        if (membershipError || !membership) {
          console.error("[PDF Extract] Organization lookup error:", membershipError);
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
        console.log("[PDF Extract] Organization ID:", orgId);

        if (!previewOnly) {
          const { data: upload, error: uploadError } = await supabase
            .from('pdf_uploads')
            .insert({
              org_id: orgId,
              filename: pdfFile.name,
              file_size: pdfFile.size,
              total_orders: extractionResult.totalOrders,
              total_items: extractionResult.totalItems,
              status: 'completed',
              raw_data: {
                items: extractionResult.items,
                errors: extractionResult.errors,
                warnings: extractionResult.warnings,
              },
            })
            .select()
            .single();

          if (uploadError) {
            console.error("[PDF Extract] Upload record error:", uploadError);
          } else if (upload) {
            uploadId = upload.id;
            console.log("[PDF Extract] Upload record created:", uploadId);
          }
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        uploadId: uploadId,
        result: {
          success: extractionResult.success,
          items: extractionResult.items,
          errors: extractionResult.errors,
          warnings: extractionResult.warnings,
          totalOrders: extractionResult.totalOrders,
          totalItems: extractionResult.totalItems,
        }
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("[PDF Extract] Error:", error);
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