import { normalizeItemNumber, isAuctionItemPattern, extractBoxSizeLabelFromText, ExtractedItemInfo } from "./categoryMapper.ts";

export interface WhatnotPDFItem {
  username: string;
  item_number: string;
  box_size: "Small" | "Medium" | "Large";
  tracking_number: string;
  shipping_name?: string;
  whatnot_order_id?: string;
  item_type?: 'auction' | 'buy_it_now';
  box_size_category?: string;
  sequential_number?: number;
  original_description?: string;
  extracted_label?: string;
}

export interface ExtractionResult {
  success: boolean;
  items: WhatnotPDFItem[];
  errors: string[];
  warnings: string[];
  totalOrders: number;
  totalItems: number;
}

export interface CustomerBlock {
  username: string;
  boxSize: "Small" | "Medium" | "Large";
  trackingNumber: string;
  items: ExtractedItemInfo[];
  rawText: string;
  shippingName?: string;
  whatnotOrderId?: string;
}

export function extractWhatnotDataFromPDF(pdfText: string, pdfTextNoSpaces?: string): ExtractionResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const items: WhatnotPDFItem[] = [];

  const customerBlocks = splitIntoCustomerBlocks(pdfText);

  console.log(`[extractWhatnotData] Found ${customerBlocks.length} customer blocks`);

  let processedOrders = 0;
  let processedItems = 0;

  customerBlocks.forEach((block, index) => {
    try {
      console.log(`\n========== Processing Block ${index + 1} ==========`);
      const parsedBlock = parseCustomerBlock(block, pdfTextNoSpaces || pdfText);

      if (!parsedBlock) {
        const warning = `Block ${index + 1}: Skipped - missing required fields`;
        warnings.push(warning);
        console.log(`[extractWhatnotData] ⚠️ ${warning}`);
        console.log(`[extractWhatnotData] Block preview (first 300 chars):`, block.substring(0, 300));
        return;
      }

      if (parsedBlock.items.length === 0) {
        const warning = `Block ${index + 1}: No items found for ${parsedBlock.username}`;
        warnings.push(warning);
        console.log(`[extractWhatnotData] ⚠️ ${warning}`);
        console.log(`[extractWhatnotData] Customer details: username=${parsedBlock.username}, box=${parsedBlock.boxSize}, tracking=${parsedBlock.trackingNumber}`);
      } else {
        console.log(`[extractWhatnotData] ✅ Block ${index + 1}: Found ${parsedBlock.items.length} items for ${parsedBlock.username}`);
      }

      parsedBlock.items.forEach((itemInfo) => {
        const itemNumber = itemInfo.itemType === 'auction' && itemInfo.extractedLabel
          ? itemInfo.extractedLabel
          : itemInfo.rawName;

        items.push({
          username: parsedBlock.username,
          item_number: itemNumber,
          box_size: parsedBlock.boxSize,
          tracking_number: parsedBlock.trackingNumber,
          shipping_name: parsedBlock.shippingName,
          whatnot_order_id: parsedBlock.whatnotOrderId,
          item_type: itemInfo.itemType,
          box_size_category: itemInfo.boxSizeCategory,
          sequential_number: itemInfo.sequentialNumber,
          original_description: itemInfo.description,
          extracted_label: itemInfo.extractedLabel,
        });
      });

      processedOrders++;
      processedItems += parsedBlock.items.length;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      const fullError = `Block ${index + 1}: ${errorMsg}`;
      errors.push(fullError);
      console.error(`[extractWhatnotData] ❌ ${fullError}`);
    }
  });

  console.log(`\n========== Extraction Summary ==========`);
  console.log(`Total blocks processed: ${customerBlocks.length}`);
  console.log(`Orders created: ${processedOrders}`);
  console.log(`Items extracted: ${processedItems}`);
  console.log(`Errors: ${errors.length}`);
  console.log(`Warnings: ${warnings.length}`);

  return {
    success: errors.length === 0,
    items,
    errors,
    warnings,
    totalOrders: processedOrders,
    totalItems: processedItems,
  };
}

function splitIntoCustomerBlocks(pdfText: string): string[] {
  const blocks: string[] = [];

  const shipsToPattern = /Ships\s*to\s*:[\s\S]*?(?=Ships\s*to\s*:|$)/gi;
  const shipsToMatches = pdfText.match(shipsToPattern);

  if (shipsToMatches && shipsToMatches.length > 0) {
    blocks.push(...shipsToMatches);
    console.log(`[splitIntoCustomerBlocks] Found ${blocks.length} blocks using "Ships to:" pattern`);
  } else {
    const dpdPattern = /([A-Z\s]{10,})\s+[\d\s]+[A-Z][a-z]+[\s\S]*?(?=\n[A-Z\s]{10,}|$)/gi;
    const dpdMatches = pdfText.match(dpdPattern);

    if (dpdMatches && dpdMatches.length > 0) {
      blocks.push(...dpdMatches);
      console.log(`[splitIntoCustomerBlocks] Found ${blocks.length} blocks using DPD/carrier pattern`);
    } else {
      const trackingPattern = /[\d\s]{15,}[\s\S]*?(?=[\d\s]{15,}|$)/gi;
      const trackingMatches = pdfText.match(trackingPattern);

      if (trackingMatches && trackingMatches.length > 0) {
        blocks.push(...trackingMatches);
        console.log(`[splitIntoCustomerBlocks] Found ${blocks.length} blocks using tracking number pattern`);
      } else {
        blocks.push(pdfText);
        console.log(`[splitIntoCustomerBlocks] Using entire PDF as single block`);
      }
    }
  }

  if (blocks.length > 0) {
    console.log(`[splitIntoCustomerBlocks] First block sample (500 chars):`, blocks[0].substring(0, 500));
  }

  return blocks;
}

function parseCustomerBlock(blockText: string, fullTextNoSpaces?: string): CustomerBlock | null {
  console.log(`[parseCustomerBlock] Starting to parse block (${blockText.length} chars)`);

  const username = extractUsername(blockText);
  if (!username) {
    console.log("[parseCustomerBlock] ❌ Failed to extract username from block");
    console.log("[parseCustomerBlock] Block preview:", blockText.substring(0, 200));
    return null;
  }
  console.log(`[parseCustomerBlock] ✓ Username: ${username}`);

  const boxSize = extractBoxSize(blockText);
  if (!boxSize) {
    console.log("[parseCustomerBlock] ❌ Failed to extract box size");
    return null;
  }
  console.log(`[parseCustomerBlock] ✓ Box size: ${boxSize}`);

  const trackingNumber = extractTrackingNumber(blockText, fullTextNoSpaces);
  if (!trackingNumber) {
    console.log("[parseCustomerBlock] ❌ Failed to extract tracking number");
    return null;
  }
  console.log(`[parseCustomerBlock] ✓ Tracking: ${trackingNumber}`);

  const shippingName = extractShippingName(blockText);
  if (shippingName) {
    console.log(`[parseCustomerBlock] ✓ Shipping name: ${shippingName}`);
  }

  const whatnotOrderId = extractOrderId(blockText);
  if (whatnotOrderId) {
    console.log(`[parseCustomerBlock] ✓ Order ID: ${whatnotOrderId}`);
  }

  console.log(`[parseCustomerBlock] Now extracting items...`);
  const items = extractItems(blockText);
  console.log(`[parseCustomerBlock] ✓ Extracted ${items.length} items total`);

  return {
    username,
    boxSize,
    trackingNumber,
    items,
    rawText: blockText,
    shippingName,
    whatnotOrderId,
  };
}

function extractUsername(blockText: string): string | null {
  const usernamePattern = /\(\s*([a-zA-Z0-9_]+)\s*\)/;
  const match = blockText.match(usernamePattern);

  if (match) {
    const username = match[1].trim();
    if (username.toUpperCase() !== "NEW" && username.toUpperCase() !== "BUYER") {
      console.log(`[extractUsername] Found username using parentheses pattern: ${username}`);
      return username;
    }
  }

  const consignmentRefPattern = /(?:Consignment\s+)?Ref\s*[:\s]+(\w+)/i;
  const refMatch = blockText.match(consignmentRefPattern);

  if (refMatch) {
    const username = refMatch[1].trim();
    if (!/^\d+$/.test(username)) {
      console.log(`[extractUsername] Found username using Ref pattern: ${username}`);
      return username;
    }
  }

  const infoPattern = /Info[\s\S]*?(\w{5,20})/i;
  const infoMatch = blockText.match(infoPattern);

  if (infoMatch) {
    const username = infoMatch[1].trim();
    if (!/^\d+$/.test(username) && username.length >= 5) {
      console.log(`[extractUsername] Found username using info pattern: ${username}`);
      return username;
    }
  }

  console.log(`[extractUsername] Could not extract username`);
  return null;
}

function extractShippingName(blockText: string): string | null {
  const shipsToPattern = /Ships\s*to\s*:\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i;
  const shipsToMatch = blockText.match(shipsToPattern);

  if (shipsToMatch) {
    const name = shipsToMatch[1].trim();
    if (name.split(/\s+/).length >= 2 && name.length >= 5 && name.length <= 50) {
      console.log(`[extractShippingName] Found shipping name using 'Ships to' pattern: ${name}`);
      return name;
    }
  }

  const lines = blockText.split('\n');
  for (let i = 0; i < lines.length - 1; i++) {
    const line = lines[i].trim();

    if (line.match(/Ships\s*to\s*:/i)) {
      for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
        const nextLine = lines[j].trim();
        if (nextLine.length === 0) continue;

        const namePattern = /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)$/;
        const nameMatch = nextLine.match(namePattern);

        if (nameMatch && !nextLine.match(/\d/) && nextLine.length >= 5 && nextLine.length <= 50) {
          console.log(`[extractShippingName] Found shipping name from address block: ${nameMatch[1]}`);
          return nameMatch[1];
        }

        if (nextLine.match(/\d/) || nextLine.match(/[A-Z]{1,2}\d{1,2}\s*\d[A-Z]{2}/i)) {
          break;
        }
      }
    }
  }

  const capsNamePattern = /^([A-Z][A-Z]+\s+[A-Z][A-Z]+)$/m;
  const capsMatches = blockText.match(capsNamePattern);

  if (capsMatches) {
    const name = capsMatches[1];
    const titleCase = name.split(/\s+/).map(word =>
      word.charAt(0) + word.slice(1).toLowerCase()
    ).join(' ');

    if (titleCase.length >= 5 && titleCase.length <= 50) {
      console.log(`[extractShippingName] Found shipping name from caps pattern: ${titleCase}`);
      return titleCase;
    }
  }

  console.log(`[extractShippingName] Could not extract shipping name`);
  return null;
}

function extractOrderId(blockText: string): string | null {
  const orderPatterns = [
    /Order\s*#?\s*[:\s]*(\d{9})/i,
    /Order\s+ID\s*[:\s]*(\d{9})/i,
    /\b(\d{9})\b/
  ];

  for (const pattern of orderPatterns) {
    const match = blockText.match(pattern);
    if (match) {
      const orderId = match[1];
      if (orderId.length === 9 && /^\d{9}$/.test(orderId)) {
        console.log(`[extractOrderId] Found Order ID: ${orderId}`);
        return orderId;
      }
    }
  }

  console.log(`[extractOrderId] Could not extract Order ID`);
  return null;
}

function extractBoxSize(
  blockText: string
): "Small" | "Medium" | "Large" | null {
  const boxSizeMatch = blockText.match(/(Small|Medium|Large)\s+Parcel/i);

  if (boxSizeMatch) {
    const size = boxSizeMatch[1];
    const normalized = size.charAt(0).toUpperCase() + size.slice(1).toLowerCase();
    console.log(`[extractBoxSize] Found size using Parcel pattern: ${normalized}`);
    return normalized as "Small" | "Medium" | "Large";
  }

  const weightPattern = /(?:Total\s+)?Weight\s*[:\s]+(\d+(?:\.\d+)?)\s*(kg|g)/i;
  const weightMatch = blockText.match(weightPattern);

  if (weightMatch) {
    let weightInKg = parseFloat(weightMatch[1]);
    const unit = weightMatch[2].toLowerCase();

    if (unit === 'g') {
      weightInKg = weightInKg / 1000;
    }

    console.log(`[extractBoxSize] Found weight: ${weightInKg}kg`);

    if (weightInKg < 1) {
      console.log(`[extractBoxSize] Mapped to Small based on weight`);
      return "Small";
    } else if (weightInKg < 5) {
      console.log(`[extractBoxSize] Mapped to Medium based on weight`);
      return "Medium";
    } else {
      console.log(`[extractBoxSize] Mapped to Large based on weight`);
      return "Large";
    }
  }

  console.log(`[extractBoxSize] No size/weight found, defaulting to Medium`);
  return "Medium";
}

function extractTrackingNumber(blockText: string, fullTextNoSpaces?: string): string | null {
  console.log(`[extractTrackingNumber] Block text sample (200 chars): ${blockText.substring(0, 200)}`);

  const trackingCodeMatch = blockText.match(/Tracking\s+code\s*:\s*([A-Z0-9]+)/i);

  if (trackingCodeMatch) {
    const tracking = trackingCodeMatch[1].trim().toUpperCase();
    console.log(`[extractTrackingNumber] Found tracking using 'Tracking code' pattern: ${tracking}`);
    return tracking;
  }

  const dpdFullWithPostcodeMatch = blockText.match(/\b([A-Z]{1,2}\d{1,2}[A-Z]?\s*\d[A-Z]{2}\d?\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{3,4}[A-Z]?)\b/i);

  if (dpdFullWithPostcodeMatch) {
    const tracking = dpdFullWithPostcodeMatch[1].trim();
    console.log(`[extractTrackingNumber] Found tracking using DPD full barcode with postcode pattern: ${tracking}`);
    return tracking;
  }

  const upsSpacedPattern = /\b(1[Zz]\s+[A-Za-z0-9]{3}\s+[A-Za-z0-9]{3}\s+[A-Za-z0-9]{2}\s+[A-Za-z0-9]{4}\s+[A-Za-z0-9]{4})\b/i;
  const upsSpacedMatch = blockText.match(upsSpacedPattern);

  if (upsSpacedMatch) {
    const tracking = upsSpacedMatch[1].trim();
    console.log(`[extractTrackingNumber] Found tracking using UPS spaced pattern: ${tracking}`);
    return tracking;
  }

  const dpdFullBarcodeMatch = blockText.match(/\b(\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+[A-Za-z0-9]{3,4})\b/i);

  if (dpdFullBarcodeMatch) {
    const tracking = dpdFullBarcodeMatch[1].trim();
    console.log(`[extractTrackingNumber] Found tracking using DPD full barcode pattern (7 groups with letters): ${tracking}`);
    return tracking;
  }

  const upsPattern = /\b(1[Zz][A-Za-z0-9]{16})\b/i;
  const upsMatch = blockText.match(upsPattern);

  if (upsMatch) {
    const tracking = upsMatch[1].trim();
    console.log(`[extractTrackingNumber] Found tracking using UPS continuous pattern: ${tracking}`);
    return tracking;
  }

  if (fullTextNoSpaces) {
    const dpdLongMatch = fullTextNoSpaces.match(/(\d{26,28})/);
    if (dpdLongMatch) {
      const tracking = dpdLongMatch[1];
      console.log(`[extractTrackingNumber] Found tracking using DPD 26-28 digit pattern in no-space text: ${tracking}`);
      return tracking;
    }
  }

  const dpdLongMatchRegular = blockText.match(/\b(\d{26,28})\b/);

  if (dpdLongMatchRegular) {
    const tracking = dpdLongMatchRegular[1];
    console.log(`[extractTrackingNumber] Found tracking using DPD 26-28 digit pattern: ${tracking}`);
    return tracking;
  }

  const dpdBarcodeMatch = blockText.match(/\b(\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{2,4})\b/);

  if (dpdBarcodeMatch) {
    const tracking = dpdBarcodeMatch[1].trim();
    console.log(`[extractTrackingNumber] Found tracking using DPD 5-group barcode pattern: ${tracking}`);
    return tracking;
  }

  const consignmentMatch = blockText.match(/Consignment\s+Ref\s*[:\s]+([A-Za-z0-9\s-]+?)(?:\n|$)/i);

  if (consignmentMatch) {
    const tracking = consignmentMatch[1].trim();
    console.log(`[extractTrackingNumber] Found tracking using 'Consignment Ref' pattern: ${tracking}`);
    return tracking;
  }

  const shortTrackingMatch = blockText.match(/\b(\d{4}\s+\d{4}\s+\d{4}\s+\d{2,3}[A-Za-z]?)\b/i);

  if (shortTrackingMatch) {
    const tracking = shortTrackingMatch[1].trim();
    console.log(`[extractTrackingNumber] Found tracking using short number pattern: ${tracking}`);
    return tracking;
  }

  const ups18Pattern = /\b(\d{18})\b/;
  const ups18Match = blockText.match(ups18Pattern);

  if (ups18Match) {
    const tracking = ups18Match[1];
    console.log(`[extractTrackingNumber] Found tracking using UPS 18-digit pattern: ${tracking}`);
    return tracking;
  }

  const genericTrackingMatch = blockText.match(/\b([A-Z0-9][\sA-Z0-9-]{10,35})\b/i);

  if (genericTrackingMatch) {
    const tracking = genericTrackingMatch[1].trim();
    console.log(`[extractTrackingNumber] Found tracking using generic pattern: ${tracking}`);
    return tracking;
  }

  console.log(`[extractTrackingNumber] Could not extract tracking number`);
  return null;
}

function isLikelyRealItem(description: string): boolean {
  const lower = description.toLowerCase().trim();

  if (lower.length < 3) {
    console.log(`[isLikelyRealItem] Rejected "${description}": too short`);
    return false;
  }

  const NON_ITEM_KEYWORDS = [
    'shipping', 'delivery', 'postage', 'courier', 'tracked',
    'handle with care', 'fragile', 'do not bend',
    'instructions', 'note', 'important', 'please',
    'contact', 'customer service', 'support',
    'premium', 'standard', 'express', 'first class',
    'parcel', 'package', 'box', 'envelope',
    'thank you', 'thanks', 'regards', 'sincerely',
    'whatnot', 'seller', 'buyer', 'invoice',
    'total', 'subtotal', 'tax', 'vat', 'shipping fee',
    'address', 'street', 'city', 'postcode', 'zip code'
  ];

  for (const keyword of NON_ITEM_KEYWORDS) {
    if (lower.includes(keyword)) {
      console.log(`[isLikelyRealItem] Rejected "${description}": contains keyword "${keyword}"`);
      return false;
    }
  }

  if (!/[a-z0-9]/i.test(description)) {
    console.log(`[isLikelyRealItem] Rejected "${description}": no alphanumeric characters`);
    return false;
  }

  if (description === description.toUpperCase() && description.length > 15) {
    console.log(`[isLikelyRealItem] Rejected "${description}": all caps (likely shipping note)`);
    return false;
  }

  const urlPattern = /(https?:\/\/|www\.)/i;
  if (urlPattern.test(description)) {
    console.log(`[isLikelyRealItem] Rejected "${description}": contains URL`);
    return false;
  }

  const emailPattern = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
  if (emailPattern.test(description)) {
    console.log(`[isLikelyRealItem] Rejected "${description}": contains email`);
    return false;
  }

  console.log(`[isLikelyRealItem] Accepted "${description}": passed all checks`);
  return true;
}

function extractItems(blockText: string): ExtractedItemInfo[] {
  const items: ExtractedItemInfo[] = [];
  const seenItems = new Set<string>();
  const lines = blockText.split('\n');

  console.log(`[extractItems] Processing block with ${lines.length} lines`);

  let itemsFromNamePrefix = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.match(/^Name:/i)) {
      const descriptionMatch = line.match(/^Name:\s*(.+)$/i);
      if (!descriptionMatch) continue;

      const fullText = descriptionMatch[1].trim();
      if (!fullText || fullText.length < 1) continue;

      const extractedInfo = extractBoxSizeLabelFromText(fullText);
      if (!extractedInfo) continue;

      const uniqueKey = extractedInfo.itemType === 'auction' && extractedInfo.extractedLabel
        ? extractedInfo.extractedLabel
        : fullText;

      if (!seenItems.has(uniqueKey)) {
        if (extractedInfo.itemType === 'auction') {
          items.push(extractedInfo);
          seenItems.add(uniqueKey);
          itemsFromNamePrefix++;
          console.log(`[extractItems] Strategy 1 - Found auction item: ${extractedInfo.extractedLabel}`);
        } else if (isLikelyRealItem(fullText)) {
          items.push(extractedInfo);
          seenItems.add(uniqueKey);
          itemsFromNamePrefix++;
          console.log(`[extractItems] Strategy 1 - Found BIN item: "${fullText}"`);
        }
      }
    }
  }

  console.log(`[extractItems] Strategy 1 (Name: prefix) found ${itemsFromNamePrefix} items`);

  let itemsFromLabelScan = 0;
  const auctionLabelPattern = /\b(small|medium|large|giveaway)\s*#\s*(\d+)\b/gi;
  let match;

  while ((match = auctionLabelPattern.exec(blockText)) !== null) {
    const category = match[1].toLowerCase();
    const number = match[2];
    const extractedLabel = `${category} #${number}`;

    if (!seenItems.has(extractedLabel)) {
      items.push({
        itemType: 'auction',
        rawName: extractedLabel,
        boxSizeCategory: category,
        sequentialNumber: parseInt(number, 10),
        extractedLabel: extractedLabel,
        description: extractedLabel
      });
      seenItems.add(extractedLabel);
      itemsFromLabelScan++;
      console.log(`[extractItems] Strategy 2 - Found auction label in text: ${extractedLabel}`);
    }
  }

  console.log(`[extractItems] Strategy 2 (label scan) found ${itemsFromLabelScan} items`);

  let itemsFromDescriptions = 0;

  let startParsingFrom = 0;
  for (let i = 0; i < Math.min(10, lines.length); i++) {
    const line = lines[i].toLowerCase();
    if (line.includes('ships to') || line.includes('tracking') || line.includes('order')) {
      startParsingFrom = i + 1;
    }
  }

  let stopParsingAt = lines.length;
  for (let i = lines.length - 1; i >= Math.max(0, lines.length - 10); i--) {
    const line = lines[i].trim();
    if (line.match(/^\d{15,}$/) || line.match(/^[A-Z0-9\s-]{20,}$/)) {
      stopParsingAt = i;
    }
  }

  for (let i = startParsingFrom; i < stopParsingAt; i++) {
    const line = lines[i].trim();

    if (!line || line.length < 3) continue;

    if (line.match(/^(name|description|item|product|qty|quantity|price|total|subtotal):/i)) continue;
    if (line.match(/^\d+$/) || line.match(/^[£$€]\d/)) continue;
    if (line.match(/^(small|medium|large)\s+parcel$/i)) continue;

    const lineInfo = extractBoxSizeLabelFromText(line);
    if (lineInfo && lineInfo.itemType === 'auction' && lineInfo.extractedLabel) {
      if (!seenItems.has(lineInfo.extractedLabel)) {
        items.push(lineInfo);
        seenItems.add(lineInfo.extractedLabel);
        itemsFromDescriptions++;
        console.log(`[extractItems] Strategy 3 - Found auction item in line: ${lineInfo.extractedLabel}`);
      }
      continue;
    }

    if (line.length >= 5 && line.length <= 200 && isLikelyRealItem(line)) {
      const uniqueKey = line.toLowerCase();
      if (!seenItems.has(uniqueKey)) {
        items.push({
          itemType: 'buy_it_now',
          rawName: line,
          description: line
        });
        seenItems.add(uniqueKey);
        itemsFromDescriptions++;
        console.log(`[extractItems] Strategy 3 - Found BIN item in line: "${line}"`);
      }
    }
  }

  console.log(`[extractItems] Strategy 3 (description lines) found ${itemsFromDescriptions} items`);

  console.log(`[extractItems] TOTAL items extracted: ${items.length}`);
  console.log(`[extractItems] - Auction items: ${items.filter(i => i.itemType === 'auction').length}`);
  console.log(`[extractItems] - BIN items: ${items.filter(i => i.itemType === 'buy_it_now').length}`);

  if (items.length === 0) {
    console.log(`[extractItems] ⚠️ NO ITEMS FOUND - Debug info:`);
    console.log(`[extractItems] Block text length: ${blockText.length} chars`);
    console.log(`[extractItems] Number of lines: ${lines.length}`);
    console.log(`[extractItems] First 10 lines:`, lines.slice(0, 10).join('\n'));
    console.log(`[extractItems] Last 10 lines:`, lines.slice(-10).join('\n'));
  }

  return items;
}