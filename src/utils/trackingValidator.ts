/**
 * Validates tracking numbers with bidirectional partial matching
 * Allows staff to scan part of a tracking number as long as the characters
 * appear in the correct sequential order within the full tracking number
 * Supports matching in both directions:
 * - Stored partial tracking vs scanned full barcode
 * - Stored full tracking vs scanned partial barcode
 */

const MIN_SCAN_LENGTH = 5;

/**
 * Normalizes tracking number by removing spaces, special characters, and converting to uppercase
 * Strips leading '%' character that some barcode scanners add
 */
export function normalizeTrackingNumber(tracking: string): string {
  // Remove leading '%' character from scanner input
  let normalized = tracking.trim();
  if (normalized.startsWith('%')) {
    normalized = normalized.substring(1);
  }

  // Remove spaces, hyphens, and other non-alphanumeric characters
  return normalized.replace(/[\s\-]+/g, '').toUpperCase();
}

/**
 * Validates if a scanned tracking number matches the expected tracking number
 * Supports bidirectional partial matching:
 * - If stored tracking is partial and scanned is full: checks if stored is contained in scanned
 * - If stored tracking is full and scanned is partial: checks if scanned is contained in stored
 * - Handles barcode scanner prefixes like '%'
 *
 * @param scannedTracking - The tracking number scanned by staff (can be partial or full)
 * @param expectedTracking - The tracking number from the order (can be partial or full)
 * @returns Object with isValid boolean and optional error message
 */
export function validateTrackingNumber(
  scannedTracking: string,
  expectedTracking: string
): { isValid: boolean; error?: string } {
  if (!scannedTracking || !expectedTracking) {
    return {
      isValid: false,
      error: 'Missing tracking number'
    };
  }

  const normalized = normalizeTrackingNumber(scannedTracking);
  const normalizedExpected = normalizeTrackingNumber(expectedTracking);

  // Check minimum length for the scanned portion
  if (normalized.length < MIN_SCAN_LENGTH) {
    return {
      isValid: false,
      error: `Tracking number must be at least ${MIN_SCAN_LENGTH} characters`
    };
  }

  // Bidirectional matching:
  // 1. Check if stored tracking is contained in scanned (stored partial, scanned full)
  // 2. Check if scanned tracking is contained in stored (scanned partial, stored full)
  const isMatch = normalizedExpected.includes(normalized) || normalized.includes(normalizedExpected);

  if (!isMatch) {
    console.log('[trackingValidator] No match found:', {
      scanned: normalized,
      expected: normalizedExpected,
      scannedLength: normalized.length,
      expectedLength: normalizedExpected.length
    });
    return {
      isValid: false,
      error: 'Tracking number does not match'
    };
  }

  console.log('[trackingValidator] Match found:', {
    scanned: normalized,
    expected: normalizedExpected
  });

  return { isValid: true };
}

/**
 * Finds an order by tracking number (supports partial matching)
 * Returns the first order where the scanned tracking appears sequentially
 */
export async function findOrderByTracking(
  supabase: any,
  scannedTracking: string,
  orgId: string
): Promise<any | null> {
  const normalized = normalizeTrackingNumber(scannedTracking);

  if (normalized.length < MIN_SCAN_LENGTH) {
    return null;
  }

  // Fetch all orders with tracking numbers for this organization
  const { data: orders } = await supabase
    .from('orders')
    .select('*')
    .eq('org_id', orgId)
    .not('tracking_number', 'is', null);

  if (!orders || orders.length === 0) {
    return null;
  }

  // Find order where scanned tracking appears sequentially in the full tracking
  const matchedOrder = orders.find((order: any) => {
    const orderTracking = normalizeTrackingNumber(order.tracking_number);
    return orderTracking.includes(normalized);
  });

  return matchedOrder || null;
}
