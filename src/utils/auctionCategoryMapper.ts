export interface CategoryMapping {
  [key: string]: 'small' | 'medium' | 'large' | 'giveaway';
}

export const CATEGORY_MAPPINGS: CategoryMapping = {
  // Standard categories (map to themselves)
  'small': 'small',
  'medium': 'medium',
  'large': 'large',
  'giveaway': 'giveaway',

  // Toy categories (only exception that gets normalized)
  'toys': 'small',
  'toy': 'small',
};

export const STANDARD_CATEGORIES = ['small', 'medium', 'large', 'giveaway'] as const;

export interface AuctionItemParts {
  category: string;
  number: string;
  originalCategory: string;
  wasNormalized: boolean;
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

  // Check if category exists in mappings
  if (!(category in CATEGORY_MAPPINGS)) {
    return false;
  }

  // Normalize the category (e.g., "toys" becomes "small")
  const normalizedCategory = CATEGORY_MAPPINGS[category];

  // Only return true if normalized category is one of the standard auction categories
  const isAuction = STANDARD_CATEGORIES.includes(normalizedCategory as any);

  console.log(`[isAuctionItemPattern] "${itemNumber}": category="${category}", normalized="${normalizedCategory}", isAuction=${isAuction}`);

  return isAuction;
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
    category: normalizedCategory,
    number: number,
    originalCategory: originalCategory,
    wasNormalized: categoryLower !== normalizedCategory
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

export function isStandardCategory(category: string): boolean {
  const normalized = category.toLowerCase().trim();
  return STANDARD_CATEGORIES.includes(normalized as any);
}
