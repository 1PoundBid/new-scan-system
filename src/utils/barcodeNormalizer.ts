import { SupabaseClient } from '@supabase/supabase-js';
import type { Item, Order } from '../lib/supabase';

interface ItemWithOrder extends Item {
  orders: Order | null;
}

/**
 * Normalizes barcode input to handle variations like #1 and #01 being the same item
 *
 * Examples:
 * - "small #1" -> "small #01" (if padLen = 2)
 * - "followers #1" -> "followers #01"
 * - "prize #001" -> "prize #001" (keeps existing padding)
 * - "giveaway £5" -> "giveaway #05" (fixes encoding and pads)
 * - "BIN-1" -> "BIN-001" (normalizes BIN codes)
 * - "bin-5" -> "BIN-005" (normalizes case and padding)
 * - Supports any word before the # symbol
 */
export function normalizeBarcode(barcode: string, padLength: number = 2): string {
  // First, fix encoding issues (£ -> #)
  let normalized = barcode.replace(/£/g, '#').trim();

  // Check if this is a BIN code format (BIN-XXX or bin-XXX)
  const binPattern = /^bin[-\s]*(\d+)$/i;
  const binMatch = normalized.match(binPattern);

  if (binMatch) {
    const number = binMatch[1];
    const numValue = parseInt(number, 10);
    const paddedNumber = numValue.toString().padStart(3, '0');
    return `BIN-${paddedNumber}`;
  }

  // Match pattern: "any word(s) #number" or "word-number"
  const pattern = /^([a-zA-Z][a-zA-Z0-9_]*)\s*[#-]\s*(\d+)$/i;
  const match = normalized.match(pattern);

  if (match) {
    const prefix = match[1].toLowerCase();
    const number = match[2];

    const numValue = parseInt(number, 10);
    const paddedNumber = numValue.toString().padStart(padLength, '0');

    return `${prefix} #${paddedNumber}`;
  }

  return normalized;
}

/**
 * Finds an item by barcode, trying different padding variations
 * This handles cases where the database might have "small #1" but user scans "small #01"
 * Also handles BIN codes like "BIN-001" or "bin-5" (normalizes to "BIN-005")
 *
 * @param supabase - Supabase client instance
 * @param barcode - The barcode to search for
 * @param orgId - Organization ID to filter by (required for multi-tenant isolation)
 */
export async function findItemByBarcode(
  supabase: SupabaseClient,
  barcode: string,
  orgId?: string
): Promise<ItemWithOrder | null> {
  // First normalize the barcode (this handles BIN codes and auction items)
  let normalized = normalizeBarcode(barcode, 2);

  // Try normalized version first
  let query = supabase
    .from('items')
    .select('*, orders(*)')
    .eq('item_number', normalized);

  // CRITICAL: Filter by org_id if provided for multi-tenant data isolation
  if (orgId) {
    query = query.eq('org_id', orgId);
  }

  let { data: item } = await query.maybeSingle();

  if (item) return item;

  // If the barcode looks like a BIN code, we already normalized it correctly
  // BIN codes always use 3-digit padding, so no need to try other variations
  if (/^bin[-\s]*\d+$/i.test(barcode.trim())) {
    return null;
  }

  // For non-BIN codes, try with 3-digit padding
  normalized = normalizeBarcode(barcode, 3);

  query = supabase
    .from('items')
    .select('*, orders(*)')
    .eq('item_number', normalized);

  if (orgId) {
    query = query.eq('org_id', orgId);
  }

  ({ data: item } = await query.maybeSingle());

  if (item) return item;

  // Try with 4-digit padding
  normalized = normalizeBarcode(barcode, 4);

  query = supabase
    .from('items')
    .select('*, orders(*)')
    .eq('item_number', normalized);

  if (orgId) {
    query = query.eq('org_id', orgId);
  }

  ({ data: item } = await query.maybeSingle());

  if (item) return item;

  // Try with 1-digit (no padding)
  normalized = normalizeBarcode(barcode, 1);

  query = supabase
    .from('items')
    .select('*, orders(*)')
    .eq('item_number', normalized);

  if (orgId) {
    query = query.eq('org_id', orgId);
  }

  ({ data: item } = await query.maybeSingle());

  return item || null;
}
