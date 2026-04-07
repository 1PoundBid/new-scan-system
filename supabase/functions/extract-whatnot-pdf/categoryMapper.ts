export interface CategoryMapping {
  [key: string]: 'Small' | 'Medium' | 'Large' | 'Giveaway';
}

export const CATEGORY_MAPPINGS: CategoryMapping = {
  'small': 'Small',
  'medium': 'Medium',
  'large': 'Large',
  'giveaway': 'Giveaway',

  'toys': 'Small',
  'toy': 'Small',
};

export interface AuctionItemParts {
  category: string;
  number: string;
  originalCategory: string;
  wasNormalized: boolean;
}

export interface ExtractedItemInfo {
  itemType: 'auction' | 'buy_it_now';
  rawName: string;
  boxSizeCategory?: string;
  sequentialNumber?: number;
  extractedLabel?: string;
  description?: string;
}

export function normalizeCategory(category: string): string {
  const normalized = category.toLowerCase().trim();
  return CATEGORY_MAPPINGS[normalized] || normalized;
}

export function isAuctionItemPattern(itemNumber: string): boolean {
  if (!itemNumber || typeof itemNumber !== 'string') {
    return false;
  }

  const pattern = /^([a-zA-Z]+)\s*#\s*(\d+)$/i;
  const match = itemNumber.trim().match(pattern);

  if (!match) {
    return false;
  }

  const category = match[1].toLowerCase().trim();
  return category in CATEGORY_MAPPINGS;
}

export function extractBoxSizeLabelFromText(text: string): ExtractedItemInfo | null {
  if (!text || typeof text !== 'string') {
    return null;
  }

  const pattern = /\b(small|medium|large|giveaway)\s*#\s*(\d+)\b/i;
  const match = text.match(pattern);

  if (match) {
    const category = match[1].toLowerCase();
    const number = parseInt(match[2], 10);
    const extractedLabel = `${category} #${match[2]}`;

    return {
      itemType: 'auction',
      rawName: text,
      boxSizeCategory: category,
      sequentialNumber: number,
      extractedLabel: extractedLabel,
      description: text
    };
  }

  return {
    itemType: 'buy_it_now',
    rawName: text,
    description: text
  };
}

export function extractCategoryAndNumber(itemNumber: string): AuctionItemParts | null {
  if (!itemNumber || typeof itemNumber !== 'string') {
    return null;
  }

  const pattern = /^([a-zA-Z]+)\s*#\s*(\d+)$/i;
  const match = itemNumber.trim().match(pattern);

  if (!match) {
    return null;
  }

  const originalCategory = match[1];
  const number = match[2];
  const categoryLower = originalCategory.toLowerCase().trim();
  const normalizedCategory = CATEGORY_MAPPINGS[categoryLower];

  if (!normalizedCategory) {
    return null;
  }

  return {
    category: normalizedCategory.toLowerCase(),
    number: number,
    originalCategory: originalCategory,
    wasNormalized: categoryLower !== normalizedCategory.toLowerCase()
  };
}

export function normalizeItemNumber(itemNumber: string): string {
  const parts = extractCategoryAndNumber(itemNumber);

  if (!parts) {
    return itemNumber;
  }

  const normalized = `${parts.category} #${parts.number}`;

  if (parts.wasNormalized) {
    console.log(`[CategoryMapper] Normalized: "${itemNumber}" → "${normalized}"`);
  }

  return normalized;
}