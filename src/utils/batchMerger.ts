import { supabase } from '../lib/supabase';
import type { WhatnotPDFItem } from './pdfParser';

export interface BatchUpload {
  id: string;
  batch_id: string;
  batch_sequence: number;
  batch_name: string | null;
  filename: string;
  total_orders: number;
  total_items: number;
  raw_data: {
    items: WhatnotPDFItem[];
    errors?: string[];
    warnings?: string[];
  };
  created_at: string;
}

export interface MergedBatchResult {
  success: boolean;
  items: WhatnotPDFItem[];
  totalOrders: number;
  totalItems: number;
  errors: string[];
  warnings: string[];
  parts: {
    sequence: number;
    filename: string;
    orders: number;
    items: number;
  }[];
  duplicates: {
    itemNumber: string;
    username: string;
    foundInParts: number[];
  }[];
}

export async function fetchBatchUploads(batchId: string, orgId: string): Promise<BatchUpload[]> {
  const { data, error } = await supabase
    .from('pdf_uploads')
    .select('id, batch_id, batch_sequence, batch_name, filename, total_orders, total_items, raw_data, created_at')
    .eq('batch_id', batchId)
    .eq('org_id', orgId)
    .order('batch_sequence', { ascending: true });

  if (error) {
    console.error('[Batch Merger] Error fetching batch uploads:', error);
    throw new Error(`Failed to fetch batch uploads: ${error.message}`);
  }

  if (!data || data.length === 0) {
    throw new Error('No uploads found for this batch');
  }

  return data as BatchUpload[];
}

export async function mergeBatchData(batchId: string, orgId: string): Promise<MergedBatchResult> {
  console.log(`[Batch Merger] Starting merge for batch ${batchId}`);

  const uploads = await fetchBatchUploads(batchId, orgId);
  console.log(`[Batch Merger] Found ${uploads.length} parts in batch`);

  const allItems: WhatnotPDFItem[] = [];
  const allErrors: string[] = [];
  const allWarnings: string[] = [];
  const parts: MergedBatchResult['parts'] = [];
  const itemTracker = new Map<string, { item: WhatnotPDFItem; parts: number[] }>();

  uploads.forEach((upload, index) => {
    const partNumber = upload.batch_sequence;
    console.log(`[Batch Merger] Processing part ${partNumber}: ${upload.filename}`);
    console.log(`[Batch Merger] Part ${partNumber} upload record:`, {
      id: upload.id,
      has_raw_data: !!upload.raw_data,
      raw_data_type: typeof upload.raw_data,
      has_items: upload.raw_data?.items ? true : false,
      items_count: upload.raw_data?.items?.length || 0,
      total_orders: upload.total_orders,
      total_items: upload.total_items
    });

    if (!upload.raw_data || !upload.raw_data.items) {
      console.warn(`[Batch Merger] Part ${partNumber} has no items, skipping`);
      console.warn(`[Batch Merger] Part ${partNumber} raw_data value:`, upload.raw_data);
      allWarnings.push(`Part ${partNumber} (${upload.filename}) contains no data`);
      return;
    }

    const items = upload.raw_data.items;
    const uniqueCustomers = new Set(items.map(item => item.username));

    parts.push({
      sequence: partNumber,
      filename: upload.filename,
      orders: uniqueCustomers.size,
      items: items.length,
    });

    items.forEach(item => {
      const key = `${item.username}|||${item.item_number}`;

      if (itemTracker.has(key)) {
        const existing = itemTracker.get(key)!;
        existing.parts.push(partNumber);
      } else {
        itemTracker.set(key, {
          item: item,
          parts: [partNumber],
        });
        allItems.push(item);
      }
    });

    if (upload.raw_data.errors) {
      upload.raw_data.errors.forEach(error => {
        allErrors.push(`Part ${partNumber}: ${error}`);
      });
    }

    if (upload.raw_data.warnings) {
      upload.raw_data.warnings.forEach(warning => {
        allWarnings.push(`Part ${partNumber}: ${warning}`);
      });
    }
  });

  const duplicates: MergedBatchResult['duplicates'] = [];
  itemTracker.forEach((value, key) => {
    if (value.parts.length > 1) {
      const [username, itemNumber] = key.split('|||');
      duplicates.push({
        itemNumber,
        username,
        foundInParts: value.parts,
      });
    }
  });

  if (duplicates.length > 0) {
    console.warn(`[Batch Merger] Found ${duplicates.length} duplicate items across parts`);
    allWarnings.push(
      `Found ${duplicates.length} duplicate items across multiple parts (kept first occurrence only)`
    );
  }

  const uniqueCustomers = new Set(allItems.map(item => item.username));

  console.log(`[Batch Merger] Merge complete:`);
  console.log(`  - Total parts: ${uploads.length}`);
  console.log(`  - Unique items: ${allItems.length}`);
  console.log(`  - Unique customers: ${uniqueCustomers.size}`);
  console.log(`  - Duplicates removed: ${duplicates.length}`);

  return {
    success: true,
    items: allItems,
    totalOrders: uniqueCustomers.size,
    totalItems: allItems.length,
    errors: allErrors,
    warnings: allWarnings,
    parts,
    duplicates,
  };
}

export function generateBatchName(): string {
  const now = new Date();
  const date = now.toISOString().split('T')[0];
  const time = now.toTimeString().split(' ')[0].substring(0, 5).replace(':', '');
  return `Batch ${date} ${time}`;
}
