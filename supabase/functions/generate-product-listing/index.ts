import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ProductRequest {
  barcode: string;
  imageData?: string;
}

interface ProductListing {
  title: string;
  description: string;
  bulletPoints: string[];
  imagePrompts: string[];
}

interface BarcodeProduct {
  title?: string;
  description?: string;
  brand?: string;
  category?: string;
}

async function lookupBarcode(barcode: string): Promise<BarcodeProduct | null> {
  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`);
    
    if (response.ok) {
      const data = await response.json();
      if (data.status === 1 && data.product) {
        return {
          title: data.product.product_name || data.product.generic_name,
          description: data.product.ingredients_text || '',
          brand: data.product.brands,
          category: data.product.categories,
        };
      }
    }
  } catch (error) {
    console.log('Open Food Facts lookup failed:', error);
  }

  try {
    const response = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`);
    
    if (response.ok) {
      const data = await response.json();
      if (data.items && data.items.length > 0) {
        const item = data.items[0];
        return {
          title: item.title,
          description: item.description,
          brand: item.brand,
          category: item.category,
        };
      }
    }
  } catch (error) {
    console.log('UPC Item DB lookup failed:', error);
  }

  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { barcode, imageData }: ProductRequest = await req.json();

    if (!barcode) {
      return new Response(
        JSON.stringify({ error: "Barcode is required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiKey) {
      return new Response(
        JSON.stringify({ error: "OpenAI API key not configured" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    let prompt: string;
    let messages: Record<string, unknown>[];

    if (imageData) {
      messages = [
        {
          role: "system",
          content: "You are an expert e-commerce product listing writer. Always respond with valid JSON only. Analyze the product image provided and create accurate, compelling listings.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `You are a professional e-commerce product listing writer for Whatnot marketplace.

Analyze this product image and:

1. Identify the product shown in the image in EXTENSIVE DETAIL - describe exactly what you see including:
   - Brand name (if visible)
   - Product type and category
   - Color, size, and style
   - Materials and textures
   - Any text, logos, or labels visible
   - Unique design features
   - Condition and packaging
   - Any other distinguishing characteristics

2. Create an engaging, SEO-friendly product title (max 80 characters)

3. Write a compelling product description (2-3 paragraphs) that:
   - Highlights key features and benefits visible in the image
   - Uses persuasive language
   - Appeals to potential buyers
   - Is formatted for online marketplace listings

4. Generate exactly 5 distinct bullet points that highlight:
   - Key features visible in the image
   - Unique selling points
   - Specifications you can determine
   - Use cases or benefits

5. Create 2 EXTREMELY DETAILED DALL-E prompts to recreate THIS EXACT PRODUCT:
   - YOU MUST describe EVERY visible detail with extreme precision
   - Include brand names, logos, text, specific model numbers
   - Include exact colors (e.g., "bright yellow and black", not just "yellow")
   - Include material types, textures, finishes
   - Include product dimensions/scale indicators
   - Include packaging details if visible
   - The goal is for DALL-E to recreate the SAME EXACT product

   Prompt 1 format: "Professional product photography of [COMPLETE DETAILED DESCRIPTION: brand name, exact product name, all visible text/logos, specific colors with shades, materials, distinctive features, model/variant details] on pure white studio background, centered composition, soft professional lighting with subtle shadows, product photography, commercial quality, sharp focus, photorealistic, high resolution"

   Prompt 2 format: "Lifestyle photograph of [SAME COMPLETE DETAILED DESCRIPTION from Prompt 1] being used in realistic setting, person actively using the product, natural environment appropriate for this specific product category, authentic candid moment, natural lighting, photorealistic"

Respond ONLY with valid JSON in this exact format:
{
  "title": "Product Title Here",
  "description": "Full product description here with multiple sentences...",
  "bulletPoints": [
    "First key feature or benefit",
    "Second key feature or benefit",
    "Third key feature or benefit",
    "Fourth key feature or benefit",
    "Fifth key feature or benefit"
  ],
  "imagePrompts": [
    "Extremely detailed DALL-E prompt 1 with all product specifics",
    "Extremely detailed DALL-E prompt 2 with all product specifics"
  ],
  "productIdentified": "Extremely detailed description of the exact product identified with all distinguishing features"
}`,
            },
            {
              type: "image_url",
              image_url: {
                url: imageData,
              },
            },
          ],
        },
      ];
    } else {
      const barcodeData = await lookupBarcode(barcode);
      
      if (barcodeData && barcodeData.title) {
        const fullProductName = barcodeData.title;
        const brandName = barcodeData.brand || '';

        prompt = `You are a professional e-commerce product listing writer specializing in Whatnot and eBay marketplaces.

I have looked up barcode "${barcode}" and found this product information:
- Product Name: ${fullProductName}
${brandName ? `- Brand: ${brandName}` : ''}
${barcodeData.category ? `- Category: ${barcodeData.category}` : ''}
${barcodeData.description ? `- Description: ${barcodeData.description}` : ''}

CRITICAL REQUIREMENTS:
- This listing must be ONLY about "${fullProductName}"
- Use the COMPLETE FULL product name in the title and throughout the description
- Make it suitable for BOTH Whatnot live selling AND eBay listings
- Focus on THIS SPECIFIC product, not generic descriptions

Create the listing following these guidelines:

1. TITLE (70-80 characters):
   - Must include the FULL product name: "${fullProductName}"
   - ${brandName ? `Must include brand: "${brandName}"` : 'Include any brand information'}
   - Add one key benefit or feature
   - Format: "${brandName ? brandName + ' ' : ''}${fullProductName} - [Main Benefit/Feature]"
   - Make it search-optimized for both platforms

2. DESCRIPTION (150-200 words, 2-3 paragraphs):
   - First sentence: "Discover the ${fullProductName}${brandName ? ' by ' + brandName : ''}..."
   - Mention "${fullProductName}" naturally 3-4 times
   - Focus on specific features and benefits of THIS product
   - Include why it's valuable to buyers
   - Professional marketplace language
   - Appeal to both live shoppers (Whatnot) and traditional buyers (eBay)
   - End with a call-to-action

3. BULLET POINTS (exactly 5, 12-20 words each):
   - Each must be specific to ${fullProductName}
   - Include actual features, specifications, or benefits
   - Start with strong descriptive words
   - Be concrete, not vague
   - Focus on value propositions

4. DALL-E IMAGE PROMPTS (must be specific to the product):
   - Prompt 1: "High-quality product photography of ${fullProductName}${brandName ? ' by ' + brandName : ''}, professional studio lighting, pure white background, product centered and in sharp focus, commercial stock photo quality, ${brandName ? brandName + ' branding visible, ' : ''}detailed view showing key features, photorealistic, 4K resolution"

   - Prompt 2: "Modern infographic marketing image for ${fullProductName}${brandName ? ' by ' + brandName : ''}, showing key benefits and features with icons and text callouts, professional design, clean layout, ${brandName ? brandName + ' branding, ' : ''}benefits highlighted, promotional style, eye-catching visual, suitable for e-commerce listing"

Respond ONLY with valid JSON in this exact format:
{
  "title": "${brandName ? brandName + ' ' : ''}${fullProductName} - [Key Feature]",
  "description": "Description mentioning ${fullProductName} multiple times with specific details...",
  "bulletPoints": [
    "Specific feature of ${fullProductName}",
    "Another specific feature",
    "Actual specification or benefit",
    "Unique selling point",
    "Final compelling reason to buy"
  ],
  "imagePrompts": [
    "Detailed DALL-E prompt for professional product photo",
    "Detailed DALL-E prompt for benefits infographic"
  ],
  "productIdentified": "${fullProductName}"
}`;
      } else {
        prompt = `You are a professional e-commerce product listing writer for Whatnot marketplace. 

A product with barcode "${barcode}" has been scanned. I could not find this barcode in product databases.

IMPORTANT: Since this barcode was not found, please indicate that the product could not be identified and ask the user to provide product details manually.

Respond ONLY with valid JSON in this exact format:
{
  "title": "Unknown Product - Barcode ${barcode}",
  "description": "This barcode could not be found in product databases. Please enter product details manually to create an accurate listing.",
  "bulletPoints": [
    "Product requires manual identification",
    "Barcode: ${barcode}",
    "Please verify product details before listing",
    "Check packaging for product information",
    "Update listing with correct information"
  ],
  "imagePrompts": [
    "Product photo needed",
    "Additional product photo needed"
  ],
  "productIdentified": "Unknown - Not Found in Database"
}`;
      }

      messages = [
        {
          role: "system",
          content: "You are an expert e-commerce product listing writer for Whatnot and eBay. Always respond with valid JSON only. CRITICAL: When product information is verified from a barcode database, you MUST use the EXACT FULL product name throughout the listing. The title and description must be about ONLY that specific product. Do not create generic listings.",
        },
        {
          role: "user",
          content: prompt,
        },
      ];
    }

    const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openaiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: imageData ? "gpt-4o" : "gpt-4o-mini",
        messages,
        response_format: { type: "json_object" },
        temperature: 0.7,
        max_tokens: imageData ? 1000 : 800,
      }),
    });

    if (!openaiResponse.ok) {
      const errorText = await openaiResponse.text();
      console.error("OpenAI API error:", errorText);
      return new Response(
        JSON.stringify({ error: "Failed to generate product listing" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const openaiData = await openaiResponse.json();
    const content = openaiData.choices?.[0]?.message?.content;

    if (!content) {
      return new Response(
        JSON.stringify({ error: "No response from AI" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const productListing: ProductListing = JSON.parse(content);

    // DALL-E image generation - generates 2 product images
    // WARNING: This takes 30-60 seconds and may generate incorrect products
    const dalleKey = Deno.env.get("OPENAI_API_KEY");
    const imageUrls: string[] = [];

    if (dalleKey && productListing.imagePrompts && productListing.imagePrompts.length >= 2) {
      console.log("Starting DALL-E image generation...");

      for (let i = 0; i < 2; i++) {
        try {
          const imagePrompt = productListing.imagePrompts[i];
          console.log(`Generating image ${i + 1} with prompt:`, imagePrompt);

          const dalleResponse = await fetch("https://api.openai.com/v1/images/generations", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${dalleKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "dall-e-3",
              prompt: imagePrompt,
              n: 1,
              size: "1024x1024",
              quality: "standard",
            }),
          });

          if (dalleResponse.ok) {
            const dalleData = await dalleResponse.json();
            if (dalleData.data && dalleData.data[0]?.url) {
              imageUrls.push(dalleData.data[0].url);
              console.log(`Image ${i + 1} generated successfully`);
            }
          } else {
            const errorText = await dalleResponse.text();
            console.error(`DALL-E error for image ${i + 1}:`, errorText);
          }
        } catch (imgError) {
          console.error(`Error generating image ${i + 1}:`, imgError);
        }
      }

      console.log(`DALL-E generation complete. Generated ${imageUrls.length} images`);
    }

    const response = {
      barcode,
      title: productListing.title,
      description: productListing.description,
      bulletPoints: productListing.bulletPoints,
      imageUrls,
      productIdentified: (productListing as Record<string, unknown>).productIdentified || 'Unknown Product',
      barcodeFound: imageData ? false : true,
      generatedFromImage: !!imageData,
      rawResponse: productListing,
    };

    return new Response(
      JSON.stringify(response),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in generate-product-listing:", error);
    return new Response(
      JSON.stringify({ error: (error as Error).message || "Internal server error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});