/**
 * Sequential Number Lookup Utility
 *
 * Provides functions to lookup items by sequential number during scanning.
 * Supports both sold items (#001) and giveaway items (giveaway #01).
 */

import { SupabaseClient } from '@supabase/supabase-js';
import { Item } from '../lib/supabase';

/**
 * Parses a scanned input to determine if it's a sequential number
 *
 * Supports formats:
 * - "#001" → sold item, number 1
 * - "001" → sold item, number 1
 * - "giveaway #01" → giveaway, number 1
 * - "giveaway01" → giveaway, number 1
 * - "giveaway 1" → giveaway, number 1
 * - "GIVEAWAY #01" → giveaway, number 1 (case-insensitive)
 *
 * @param input - Raw scanned input
 * @returns Object with isSequential flag, number, and isGiveaway flag
 */
export function parseSequentialInput(input: string): {
  isSequential: boolean;
  number?: number;
  isGiveaway?: boolean;
  originalInput: string;
} {
  const normalized = input.trim().toUpperCase();

  // Check for giveaway format
  const giveawayMatch = normalized.match(/GIVEAWAY\s*#?(\d+)/);
  if (giveawayMatch) {
    const number = parseInt(giveawayMatch[1], 10);
    return {
      isSequential: true,
      number,
      isGiveaway: true,
      originalInput: input
    };
  }

  // Check for regular sequential number format
  const sequentialMatch = normalized.match(/^#?(\d+)$/);
  if (sequentialMatch) {
    const number = parseInt(sequentialMatch[1], 10);
    return {
      isSequential: true,
      number,
      isGiveaway: false,
      originalInput: input
    };
  }

  // Not a sequential number format
  return {
    isSequential: false,
    originalInput: input
  };
}

/**
 * Looks up an item by sequential number
 *
 * @param supabase - Supabase client
 * @param sequentialNumber - The sequential number to look up
 * @param isGiveaway - Whether to look for a giveaway item
 * @param orgId - Organization ID for multi-tenant filtering
 * @param statuses - Optional array of statuses to filter by (defaults to ['pending', 'on_floor'])
 * @returns The found item with order data, or null
 */
export async function lookupBySequentialNumber(
  supabase: SupabaseClient,
  sequentialNumber: number,
  isGiveaway: boolean,
  orgId: string,
  statuses: string[] = ['pending', 'on_floor']
): Promise<any | null> {
  console.log('[Sequential Lookup] Looking up:', {
    sequentialNumber,
    isGiveaway,
    orgId,
    statuses
  });

  const { data, error } = await supabase
    .from('items')
    .select('*, orders(*)')
    .eq('org_id', orgId)
    .eq('sequential_number', sequentialNumber)
    .eq('is_giveaway', isGiveaway)
    .in('status', statuses)
    .maybeSingle();

  if (error) {
    console.error('[Sequential Lookup] Error:', error);
    return null;
  }

  if (data) {
    console.log('[Sequential Lookup] Found item:', {
      id: data.id,
      item_number: data.item_number,
      sequential_number: data.sequential_number,
      is_giveaway: data.is_giveaway,
      status: data.status
    });
  } else {
    console.log('[Sequential Lookup] No item found');
  }

  return data;
}

/**
 * Normalizes barcode input to handle variations
 */
function normalizeBarcode(barcode: string, padLength: number = 2): string {
  let normalized = barcode.replace(/£/g, '#').trim();

  // If it's a long numeric barcode (UPC/EAN), don't modify it
  if (/^\d{8,14}$/.test(normalized)) {
    console.log('[Normalize] Long numeric barcode detected, keeping as-is:', normalized);
    return normalized;
  }

  const binPattern = /^bin[-\s]*(\d+)$/i;
  const binMatch = normalized.match(binPattern);

  if (binMatch) {
    const number = binMatch[1];
    const numValue = parseInt(number, 10);
    const paddedNumber = numValue.toString().padStart(3, '0');
    return `BIN-${paddedNumber}`;
  }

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
 * Looks up an item by barcode (traditional method)
 * Now with normalization support to handle variations like "small #1" vs "small #01"
 *
 * @param supabase - Supabase client
 * @param barcode - The barcode to look up
 * @param orgId - Organization ID for multi-tenant filtering
 * @param statuses - Optional array of statuses to filter by (defaults to ['pending', 'on_floor'])
 * @returns The found item with order data, or null
 */
export async function lookupByBarcode(
  supabase: SupabaseClient,
  barcode: string,
  orgId: string,
  statuses: string[] = ['pending', 'on_floor']
): Promise<any | null> {
  console.log('[Barcode Lookup] Looking up:', { barcode, orgId, statuses });

  const trimmed = barcode.trim();

  // For long numeric barcodes (UPC/EAN), only try the exact value
  if (/^\d{8,14}$/.test(trimmed)) {
    console.log('[Barcode Lookup] Detected UPC/EAN barcode, using exact match only');
    const variations = [trimmed];
    const uniqueVariations = variations;
    console.log('[Barcode Lookup] Trying variations:', uniqueVariations);

    for (const variation of uniqueVariations) {
      console.log('[Barcode Lookup] Trying exact match for:', variation);

      let { data, error } = await supabase
        .from('items')
        .select('*, orders(*)')
        .eq('org_id', orgId)
        .eq('item_number', variation)
        .in('status', statuses)
        .maybeSingle();

      if (error) {
        console.error('[Barcode Lookup] Exact match error:', error);
      }

      if (data) {
        console.log('[Barcode Lookup] ✓ Found item with variation:', {
          searchedFor: variation,
          found: data.item_number,
          id: data.id,
          status: data.status
        });
        return data;
      }
    }

    console.log('[Barcode Lookup] No item found for UPC/EAN barcode');
    return null;
  }

  // For other barcodes, try variations with padding
  const variations = [
    trimmed,
    normalizeBarcode(barcode, 2),
    normalizeBarcode(barcode, 3),
    normalizeBarcode(barcode, 1)
  ];

  const uniqueVariations = [...new Set(variations)];
  console.log('[Barcode Lookup] Trying variations:', uniqueVariations);

  for (const variation of uniqueVariations) {
    console.log('[Barcode Lookup] Trying exact match for:', variation);

    // First try exact match (most common case)
    let { data, error } = await supabase
      .from('items')
      .select('*, orders(*)')
      .eq('org_id', orgId)
      .eq('item_number', variation)
      .in('status', statuses)
      .maybeSingle();

    if (error) {
      console.error('[Barcode Lookup] Exact match error:', error);
    }

    // If exact match didn't work, try case-insensitive
    if (!data) {
      console.log('[Barcode Lookup] Trying case-insensitive match for:', variation);
      const result = await supabase
        .from('items')
        .select('*, orders(*)')
        .eq('org_id', orgId)
        .ilike('item_number', variation)
        .in('status', statuses)
        .maybeSingle();

      data = result.data;
      error = result.error;

      if (error) {
        console.error('[Barcode Lookup] Case-insensitive match error:', error);
      }
    }

    if (data) {
      console.log('[Barcode Lookup] ✓ Found item with variation:', {
        searchedFor: variation,
        found: data.item_number,
        id: data.id,
        sequential_number: data.sequential_number,
        is_giveaway: data.is_giveaway,
        status: data.status
      });
      return data;
    }
  }

  console.log('[Barcode Lookup] No item found after trying all variations');
  return null;
}

/**
 * Universal item lookup - tries sequential number first, then falls back to barcode
 *
 * This is the main function to use for scanning. It handles:
 * - Sequential numbers (#001, giveaway #01)
 * - Traditional barcodes (ABC123)
 * - Backward compatibility (items without sequential numbers)
 *
 * @param supabase - Supabase client
 * @param scannedInput - Raw scanned input
 * @param orgId - Organization ID for multi-tenant filtering
 * @param statuses - Optional array of statuses to filter by (defaults to ['pending', 'on_floor'])
 * @returns The found item with order data, or null
 */
export async function findItemByScan(
  supabase: SupabaseClient,
  scannedInput: string,
  orgId: string,
  statuses: string[] = ['pending', 'on_floor']
): Promise<any | null> {
  if (!scannedInput.trim()) {
    return null;
  }

  console.log('[Universal Lookup] Input:', scannedInput, 'Statuses:', statuses);

  // Parse the input to check if it's a sequential number
  const parsed = parseSequentialInput(scannedInput);

  // Try sequential number lookup first
  if (parsed.isSequential && parsed.number !== undefined && parsed.isGiveaway !== undefined) {
    console.log('[Universal Lookup] Detected sequential number:', {
      number: parsed.number,
      isGiveaway: parsed.isGiveaway
    });

    const item = await lookupBySequentialNumber(
      supabase,
      parsed.number,
      parsed.isGiveaway,
      orgId,
      statuses
    );

    if (item) {
      return item;
    }

    console.log('[Universal Lookup] Sequential lookup failed, trying barcode...');
  }

  // Fall back to barcode lookup (for backward compatibility)
  const item = await lookupByBarcode(supabase, scannedInput.trim(), orgId, statuses);

  return item;
}

/**
 * Formats a sequential label for display
 *
 * @param item - The item with sequential number
 * @returns Formatted label string (e.g., "#001", "giveaway #01")
 */
export function formatItemLabel(item: Item): string {
  if (item.sequential_number !== null && item.sequential_number !== undefined) {
    if (item.is_giveaway) {
      const paddedNumber = item.sequential_number.toString().padStart(2, '0');
      return `giveaway #${paddedNumber}`;
    } else {
      const paddedNumber = item.sequential_number.toString().padStart(3, '0');
      return `#${paddedNumber}`;
    }
  }

  // Fallback to barcode for items without sequential numbers
  return item.item_number;
}
