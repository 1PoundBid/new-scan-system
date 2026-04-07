/**
 * Sequential Number Assignment Utility
 *
 * Assigns sequential numbers to items during PDF upload.
 * Handles cancelled orders by skipping their numbers.
 */

export interface ExtractedItem {
  whatnotOrderId: string;
  itemName: string;
  customerName: string;
  boxSize: string;
  trackingNumber?: string;
  shippingName?: string;
}

export interface ProcessedItemWithSequential extends ExtractedItem {
  sequentialNumber: number;
  isGiveaway: boolean;
}

/**
 * Checks if an item is a giveaway based on its name
 */
function isGiveawayItem(itemName: string): boolean {
  return /give\s*away|giveaway/i.test(itemName);
}

/**
 * Assigns sequential numbers to items
 *
 * Algorithm:
 * 1. Sort all items by Whatnot Order ID (ascending)
 * 2. Iterate through sorted items
 * 3. For each item:
 *    - If order is cancelled: skip this number, don't add to results
 *    - If item is giveaway: use giveaway counter
 *    - If item is sold: use sold counter
 * 4. Return processed items with sequential numbers assigned
 *
 * @param items - Array of extracted items from PDF
 * @param cancelledOrderIds - Array of Whatnot Order IDs that were cancelled
 * @returns Array of items with sequential numbers assigned
 */
export function assignSequentialNumbers(
  items: ExtractedItem[],
  cancelledOrderIds: string[] = []
): ProcessedItemWithSequential[] {
  // Sort items by Whatnot Order ID (ascending)
  const sortedItems = [...items].sort((a, b) => {
    const orderIdA = parseInt(a.whatnotOrderId) || 0;
    const orderIdB = parseInt(b.whatnotOrderId) || 0;
    return orderIdA - orderIdB;
  });

  const cancelledSet = new Set(cancelledOrderIds.map(id => id.trim()));
  const processedItems: ProcessedItemWithSequential[] = [];

  let soldCounter = 1;        // For regular sold items: #001, #002, #003...
  let giveawayCounter = 1;    // For giveaway items: giveaway #01, giveaway #02...

  console.log('[Sequential Assignment] Starting assignment');
  console.log('[Sequential Assignment] Total items:', sortedItems.length);
  console.log('[Sequential Assignment] Cancelled orders:', cancelledOrderIds);

  for (const item of sortedItems) {
    const isGiveaway = isGiveawayItem(item.itemName);

    // Check if this order was cancelled
    if (cancelledSet.has(item.whatnotOrderId)) {
      console.log(`[Sequential Assignment] Order ${item.whatnotOrderId} cancelled - skipping ${isGiveaway ? 'giveaway #' : '#'}${isGiveaway ? giveawayCounter : soldCounter}`);

      // Increment counter to skip this number
      if (isGiveaway) {
        giveawayCounter++;
      } else {
        soldCounter++;
      }

      // Don't add to results - this item won't be imported
      continue;
    }

    // Item is not cancelled - assign sequential number and add to results
    if (isGiveaway) {
      processedItems.push({
        ...item,
        sequentialNumber: giveawayCounter,
        isGiveaway: true
      });
      console.log(`[Sequential Assignment] Order ${item.whatnotOrderId} -> giveaway #${giveawayCounter}`);
      giveawayCounter++;
    } else {
      processedItems.push({
        ...item,
        sequentialNumber: soldCounter,
        isGiveaway: false
      });
      console.log(`[Sequential Assignment] Order ${item.whatnotOrderId} -> #${soldCounter}`);
      soldCounter++;
    }
  }

  console.log('[Sequential Assignment] Assignment complete');
  console.log('[Sequential Assignment] Processed items:', processedItems.length);
  console.log('[Sequential Assignment] Next sold number would be:', soldCounter);
  console.log('[Sequential Assignment] Next giveaway number would be:', giveawayCounter);

  return processedItems;
}

/**
 * Formats a sequential number for display
 *
 * @param number - The sequential number (1, 2, 3...)
 * @param isGiveaway - Whether this is a giveaway item
 * @param padding - Number of digits to pad (default: 2 for giveaways, 3 for sold)
 * @returns Formatted label (e.g., "#001", "giveaway #01")
 */
export function formatSequentialLabel(
  number: number,
  isGiveaway: boolean,
  padding?: number
): string {
  const defaultPadding = isGiveaway ? 2 : 3;
  const padLength = padding ?? defaultPadding;
  const paddedNumber = number.toString().padStart(padLength, '0');

  return isGiveaway ? `giveaway #${paddedNumber}` : `#${paddedNumber}`;
}

/**
 * Gets display summary for UI
 *
 * @param items - Processed items with sequential numbers
 * @param cancelledOrderIds - Cancelled order IDs
 * @returns Summary object for display
 */
export function getAssignmentSummary(
  items: ProcessedItemWithSequential[],
  cancelledOrderIds: string[] = []
) {
  const soldItems = items.filter(i => !i.isGiveaway);
  const giveawayItems = items.filter(i => i.isGiveaway);
  const totalCancelled = cancelledOrderIds.length;

  return {
    totalItems: items.length,
    soldItems: soldItems.length,
    giveawayItems: giveawayItems.length,
    cancelledOrders: totalCancelled,
    soldRange: soldItems.length > 0
      ? `#${formatPaddedNumber(Math.min(...soldItems.map(i => i.sequentialNumber)), 3)}-#${formatPaddedNumber(Math.max(...soldItems.map(i => i.sequentialNumber)), 3)}`
      : 'None',
    giveawayRange: giveawayItems.length > 0
      ? `giveaway #${formatPaddedNumber(Math.min(...giveawayItems.map(i => i.sequentialNumber)), 2)}-giveaway #${formatPaddedNumber(Math.max(...giveawayItems.map(i => i.sequentialNumber)), 2)}`
      : 'None'
  };
}

function formatPaddedNumber(num: number, padding: number): string {
  return num.toString().padStart(padding, '0');
}
