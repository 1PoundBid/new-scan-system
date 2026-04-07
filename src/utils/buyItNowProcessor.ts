import type { WhatnotPDFItem } from './pdfParser';
import { supabase } from '../lib/supabase';
import { isAuctionItemPattern, normalizeItemNumber } from './auctionCategoryMapper';

export async function processBuyItNowItems(
  items: WhatnotPDFItem[],
  orgId: string
): Promise<WhatnotPDFItem[]> {
  console.log('[processBuyItNowItems] Starting processing with', items.length, 'items for org:', orgId);

  await supabase.rpc('reset_bin_counter', { p_org_id: orgId });
  console.log('[processBuyItNowItems] Reset BIN counter to 0 for new upload');

  let auctionCount = 0;
  let buyItNowCount = 0;

  const processedItems = await Promise.all(
    items.map(async (item, index) => {
      const isAuction = isAuctionItemPattern(item.item_number);

      console.log(`[processBuyItNowItems] Item ${index + 1}:`, {
        username: item.username,
        itemNumber: item.item_number,
        isAuction: isAuction,
        boxSize: item.box_size,
        trackingNumber: item.tracking_number?.substring(0, 10) + '...',
        shippingName: item.shipping_name
      });

      if (isAuction) {
        auctionCount++;
        const normalizedItemNumber = normalizeItemNumber(item.item_number);
        console.log(`[processBuyItNowItems] Identified as AUCTION item:`, item.item_number, '→', normalizedItemNumber);
        return {
          ...item,
          item_number: normalizedItemNumber,
          item_type: 'auction',
          generated_code: false
        };
      }

      buyItNowCount++;

      try {
        const { data: counterData, error: counterError } = await supabase.rpc(
          'get_next_bin_number',
          { p_org_id: orgId }
        );

        if (counterError) {
          console.error('[processBuyItNowItems] Error fetching counter:', counterError);
          throw counterError;
        }

        const sequentialNumber = counterData as number;
        const generatedCode = `BIN-${String(sequentialNumber).padStart(3, '0')}`;

        console.log(`[processBuyItNowItems] Generated BUY-IT-NOW code:`, {
          original: item.item_number,
          generated: generatedCode,
          sequenceNum: sequentialNumber
        });

        return {
          ...item,
          original_description: item.item_number,
          item_number: generatedCode,
          item_type: 'buy_it_now',
          generated_code: true
        };
      } catch (error) {
        console.error('[processBuyItNowItems] CRITICAL ERROR - Failed to process item:', error);
        return {
          ...item,
          item_type: 'buy_it_now',
          generated_code: false
        };
      }
    })
  );

  console.log('[processBuyItNowItems] Processing complete:', {
    totalItems: processedItems.length,
    auctionItems: auctionCount,
    buyItNowItems: buyItNowCount
  });

  return processedItems;
}

