import { isAuctionItemPattern, normalizeItemNumber } from './auctionCategoryMapper';

export interface WhatnotPDFItem {
  username: string;
  item_number: string;
  box_size: 'Small' | 'Medium' | 'Large';
  tracking_number: string;
  item_type: 'auction' | 'buy_it_now';
  customer_initials?: string;
  generated_code?: boolean;
  shipping_name?: string;
  original_description?: string;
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
  boxSize: 'Small' | 'Medium' | 'Large';
  trackingNumber: string;
  items: string[];
  rawText: string;
  shippingName?: string;
}

export function extractWhatnotDataFromPDF(pdfText: string): ExtractionResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const items: WhatnotPDFItem[] = [];
  const customerBlocks = splitIntoCustomerBlocks(pdfText);

  let processedOrders = 0;
  let processedItems = 0;

  customerBlocks.forEach((block, index) => {
    try {
      const parsedBlock = parseCustomerBlock(block);

      if (!parsedBlock) {
        warnings.push(`Block ${index + 1}: Skipped - missing required fields`);
        return;
      }

      if (parsedBlock.items.length === 0) {
        warnings.push(`Block ${index + 1}: No items found for ${parsedBlock.username}`);
        return;
      }

      parsedBlock.items.forEach(itemNumber => {
        const isAuction = isAuctionItemPattern(itemNumber);
        const itemType = isAuction ? 'auction' : 'buy_it_now';
        const normalizedItemNumber = isAuction ? normalizeItemNumber(itemNumber) : itemNumber;

        console.log(`[pdfParser] Item: "${itemNumber}" → ${itemType.toUpperCase()}${normalizedItemNumber !== itemNumber ? ` (normalized to "${normalizedItemNumber}")` : ` (kept as "${normalizedItemNumber}")`}`);

        items.push({
          username: parsedBlock.username,
          item_number: normalizedItemNumber,
          box_size: parsedBlock.boxSize,
          tracking_number: parsedBlock.trackingNumber,
          item_type: itemType,
          customer_initials: undefined,
          generated_code: false,
          shipping_name: parsedBlock.shippingName
        });
      });

      processedOrders++;
      processedItems += parsedBlock.items.length;

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      errors.push(`Block ${index + 1}: ${errorMsg}`);
    }
  });

  return {
    success: errors.length === 0,
    items,
    errors,
    warnings,
    totalOrders: processedOrders,
    totalItems: processedItems
  };
}

function splitIntoCustomerBlocks(pdfText: string): string[] {
  const blocks: string[] = [];

  // Try Royal Mail / Whatnot "Ships to:" pattern first
  const shipsToPattern = /Ships\s*to\s*:[\s\S]*?(?=Ships\s*to\s*:|$)/gi;
  const shipsToMatches = pdfText.match(shipsToPattern);

  if (shipsToMatches && shipsToMatches.length > 0) {
    return shipsToMatches;
  }

  // Try DPD/UPS pattern - look for sections with customer names and tracking info
  const dpdPattern = /([A-Z\s]{10,})\s+[\d\s]+[A-Z][a-z]+[\s\S]*?(?=\n[A-Z\s]{10,}|$)/gi;
  const dpdMatches = pdfText.match(dpdPattern);

  if (dpdMatches && dpdMatches.length > 0) {
    return dpdMatches;
  }

  // Fallback: split by large tracking numbers or barcodes
  const trackingPattern = /[\d\s]{15,}[\s\S]*?(?=[\d\s]{15,}|$)/gi;
  const trackingMatches = pdfText.match(trackingPattern);

  if (trackingMatches && trackingMatches.length > 0) {
    return trackingMatches;
  }

  // Last resort: treat entire text as one block
  return [pdfText];
}

function parseCustomerBlock(blockText: string): CustomerBlock | null {
  const username = extractUsername(blockText);
  if (!username) {
    return null;
  }

  const boxSize = extractBoxSize(blockText);
  if (!boxSize) {
    return null;
  }

  const trackingNumber = extractTrackingNumber(blockText);
  if (!trackingNumber) {
    return null;
  }

  const shippingName = extractShippingName(blockText);
  const items = extractItems(blockText, username);

  return {
    username,
    boxSize,
    trackingNumber,
    items,
    rawText: blockText,
    shippingName: shippingName || undefined
  };
}

function extractUsername(blockText: string): string | null {
  // Try Royal Mail / Whatnot pattern: username in parentheses like (shannon15760)
  const lines = blockText.split('\n');

  for (const line of lines) {
    if (line.includes('( NEW BUYER! )')) {
      continue;
    }

    const usernameMatch = line.match(/\(([^)]+)\)/);
    if (usernameMatch) {
      const username = usernameMatch[1].trim();
      if (username.toUpperCase() !== 'NEW' && username.toUpperCase() !== 'BUYER') {
        return username;
      }
    }
  }

  // Try DPD pattern: "Consignment Ref" field or "Ref" field with username
  const consignmentRefPattern = /(?:Consignment\s+)?Ref\s*[:\s]+(\w+)/i;
  const refMatch = blockText.match(consignmentRefPattern);

  if (refMatch) {
    const username = refMatch[1].trim();
    // Filter out numeric-only refs (likely not usernames)
    if (!/^\d+$/.test(username)) {
      return username;
    }
  }

  // Try to extract from contact/info section - look for alphanumeric usernames
  const infoPattern = /Info[\s\S]*?(\w{5,20})/i;
  const infoMatch = blockText.match(infoPattern);

  if (infoMatch) {
    const username = infoMatch[1].trim();
    if (!/^\d+$/.test(username) && username.length >= 5) {
      return username;
    }
  }

  return null;
}

function extractBoxSize(blockText: string): 'Small' | 'Medium' | 'Large' | null {
  // Try Royal Mail pattern: "Small/Medium/Large Parcel"
  const boxSizeMatch = blockText.match(/(Small|Medium|Large)\s+Parcel/i);

  if (boxSizeMatch) {
    const size = boxSizeMatch[1];
    const normalized = size.charAt(0).toUpperCase() + size.slice(1).toLowerCase();
    return normalized as 'Small' | 'Medium' | 'Large';
  }

  // Try weight-based inference for DPD/UPS labels
  const weightPattern = /(?:Total\s+)?Weight\s*[:\s]+(\d+(?:\.\d+)?)\s*(kg|g)/i;
  const weightMatch = blockText.match(weightPattern);

  if (weightMatch) {
    let weightInKg = parseFloat(weightMatch[1]);
    const unit = weightMatch[2].toLowerCase();

    // Convert grams to kg if needed
    if (unit === 'g') {
      weightInKg = weightInKg / 1000;
    }

    // Weight-based size mapping
    if (weightInKg < 1) {
      return 'Small';
    } else if (weightInKg < 5) {
      return 'Medium';
    } else {
      return 'Large';
    }
  }

  // Default to Medium if no size info found
  return 'Medium';
}

function extractTrackingNumber(blockText: string): string | null {
  // Try Royal Mail / Whatnot pattern: "Tracking code: XXXXXXXXX"
  const trackingCodeMatch = blockText.match(/Tracking\s+code\s*:\s*([A-Z0-9]+)/i);

  if (trackingCodeMatch) {
    return trackingCodeMatch[1].trim().toUpperCase();
  }

  // PRIORITY 1: Try DPD FULL BARCODE with UK postal code prefix
  // Example: "AB25 3UZ1 5501 7604 9569 7811 826P" (postal code + tracking segments + suffix)
  // This captures the complete barcode that will be scanned from the label
  const dpdFullWithPostcodeMatch = blockText.match(/\b([A-Z]{1,2}\d{1,2}[A-Z]?\s*\d[A-Z]{2}\d?\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{3,4}[A-Z]?)\b/i);

  if (dpdFullWithPostcodeMatch) {
    return dpdFullWithPostcodeMatch[1].trim();
  }

  // PRIORITY 2: Try UPS format with spaces - "1Z XXX XXX XX XXXX XXXX"
  // Example: "1z 1x0 894 68 3184 8881" or "1Z 1X0 894 68 3184 8881"
  const upsSpacedPattern = /\b(1[Zz]\s+[A-Za-z0-9]{3}\s+[A-Za-z0-9]{3}\s+[A-Za-z0-9]{2}\s+[A-Za-z0-9]{4}\s+[A-Za-z0-9]{4})\b/i;
  const upsSpacedMatch = blockText.match(upsSpacedPattern);

  if (upsSpacedMatch) {
    return upsSpacedMatch[1].trim();
  }

  // PRIORITY 3: Try DPD full barcode with 6 groups of 4 digits plus final 3-4 chars including letters
  // Example: "0000 0011 5502 8750 7550 2811 372c"
  const dpdFullBarcodeMatch = blockText.match(/\b(\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+[A-Za-z0-9]{3,4})\b/i);

  if (dpdFullBarcodeMatch) {
    return dpdFullBarcodeMatch[1].trim();
  }

  // PRIORITY 4: Try UPS pattern without spaces - "1Z" followed by 16 alphanumeric chars
  const upsPattern = /\b(1[Zz][A-Za-z0-9]{16})\b/i;
  const upsMatch = blockText.match(upsPattern);

  if (upsMatch) {
    return upsMatch[1].trim();
  }

  // PRIORITY 5: Try DPD 26-28 digit continuous number (DPD barcodes are typically 26-28 digits)
  const dpdLongMatch = blockText.match(/\b(\d{26,28})\b/);

  if (dpdLongMatch) {
    return dpdLongMatch[1];
  }

  // PRIORITY 6: Try DPD barcode pattern with 5 groups of 4 digits followed by 2-4 digits (shorter format)
  const dpdBarcodeMatch = blockText.match(/\b(\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{4}\s+\d{2,4})\b/);

  if (dpdBarcodeMatch) {
    return dpdBarcodeMatch[1].trim();
  }

  // Try DPD pattern: "Consignment Ref" with alphanumeric tracking
  const consignmentMatch = blockText.match(/Consignment\s+Ref\s*[:\s]+([A-Za-z0-9\s-]+?)(?:\n|$)/i);

  if (consignmentMatch) {
    return consignmentMatch[1].trim();
  }

  // Try to find shorter tracking number displays (like "1550 2875 0755 02K")
  const shortTrackingMatch = blockText.match(/\b(\d{4}\s+\d{4}\s+\d{4}\s+\d{2,3}[A-Za-z]?)\b/i);

  if (shortTrackingMatch) {
    return shortTrackingMatch[1].trim();
  }

  // Try UPS 18-digit format
  const ups18Pattern = /\b(\d{18})\b/;
  const ups18Match = blockText.match(ups18Pattern);

  if (ups18Match) {
    return ups18Match[1];
  }

  // Fallback: look for any long alphanumeric sequence with optional spaces that might be tracking
  const genericTrackingMatch = blockText.match(/\b([A-Z0-9][\sA-Z0-9-]{10,35})\b/i);

  if (genericTrackingMatch) {
    return genericTrackingMatch[1].trim();
  }

  return null;
}

function extractItems(blockText: string, username: string = ''): string[] {
  const items: string[] = [];
  const lines = blockText.split('\n');

  console.log(`[extractItems] Processing block for user: ${username}, total lines: ${lines.length}`);

  const inlinePattern = /\b([a-zA-Z]+)\s*#\s*(\d+)/gi;
  const inlineMatches = blockText.matchAll(inlinePattern);

  for (const match of inlineMatches) {
    const prefix = match[1].toLowerCase();
    const number = match[2];
    const itemStr = `${prefix} #${number}`;

    if (isAuctionItemPattern(itemStr)) {
      const normalized = normalizeItemNumber(itemStr);
      if (!items.includes(normalized)) {
        items.push(normalized);
      }
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.match(/^Name:/i) && line.match(/\b([a-zA-Z]+)\s*#\s*(\d+)/i)) {
      const sameLineMatch = line.match(/Name:\s*([a-zA-Z]+)\s*#\s*(\d+)/i);
      if (sameLineMatch) {
        const prefix = sameLineMatch[1].toLowerCase();
        const number = sameLineMatch[2];
        const itemStr = `${prefix} #${number}`;

        if (isAuctionItemPattern(itemStr)) {
          const normalized = normalizeItemNumber(itemStr);
          if (!items.includes(normalized)) {
            items.push(normalized);
          }
          continue;
        }
      }

      if (i + 1 < lines.length) {
        const nextLine = lines[i + 1].trim();
        const numberMatch = nextLine.match(/^#(\d+)/);
        if (numberMatch) {
          const categoryMatch = line.match(/\b([a-zA-Z]+)\b/i);
          const categoryWord = categoryMatch ? categoryMatch[1].toLowerCase() : null;
          const number = numberMatch[1];

          if (categoryWord) {
            const itemStr = `${categoryWord} #${number}`;

            if (isAuctionItemPattern(itemStr)) {
              const normalized = normalizeItemNumber(itemStr);
              if (!items.includes(normalized)) {
                items.push(normalized);
              }
            }
          }
        }
      }
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.match(/^Name:/i)) {
      const descriptionMatch = line.match(/^Name:\s*(.+)$/i);
      if (descriptionMatch) {
        const description = descriptionMatch[1].trim();

        const hasAuctionPattern = isAuctionItemPattern(description);

        if (description &&
            !hasAuctionPattern &&
            description.length >= 1 &&
            !items.includes(description)) {

          console.log(`[extractItems] Found buy-it-now item: "${description}"`);
          items.push(description);
        } else if (description) {
          console.log(`[extractItems] Skipped item: "${description}" (hasAuctionPattern=${!!hasAuctionPattern}, length=${description.length})`);
        }
      }
    }
  }

  console.log(`[extractItems] Completed extraction for ${username}: found ${items.length} items`);
  if (items.length === 0) {
    console.warn(`[extractItems] WARNING: No items found for ${username}! Block text sample:`, blockText.substring(0, 300));
  }

  return items;
}

function extractShippingName(blockText: string): string | null {
  // Try to extract full name from "Ships to:" section (Royal Mail/Whatnot pattern)
  const shipsToPattern = /Ships\s*to\s*:\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i;
  const shipsToMatch = blockText.match(shipsToPattern);

  if (shipsToMatch) {
    const name = shipsToMatch[1].trim();
    if (name.split(/\s+/).length >= 2 && name.length >= 5 && name.length <= 50) {
      return name;
    }
  }

  // Try to extract from address block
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
          return nameMatch[1];
        }

        if (nextLine.match(/\d/) || nextLine.match(/[A-Z]{1,2}\d{1,2}\s*\d[A-Z]{2}/i)) {
          break;
        }
      }
    }
  }

  // Try DPD/UPS pattern - caps name converted to title case
  const capsNamePattern = /^([A-Z][A-Z]+\s+[A-Z][A-Z]+)$/m;
  const capsMatches = blockText.match(capsNamePattern);

  if (capsMatches) {
    const name = capsMatches[1];
    const titleCase = name.split(/\s+/).map(word =>
      word.charAt(0) + word.slice(1).toLowerCase()
    ).join(' ');

    if (titleCase.length >= 5 && titleCase.length <= 50) {
      return titleCase;
    }
  }

  return null;
}

export function convertToCSVFormat(extractedData: WhatnotPDFItem[]): string {
  const header = 'username,item_number,box_size,tracking_number';
  const rows = extractedData.map(item =>
    `${item.username},${item.item_number},${item.box_size},${item.tracking_number}`
  );

  return [header, ...rows].join('\n');
}
