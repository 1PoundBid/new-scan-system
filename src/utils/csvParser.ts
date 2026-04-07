export interface CSVRow {
  userId: string;
  itemNumber: string;
  boxSize: string;
  trackingNumber: string;
  shippingName?: string;
}

export function parseWhatnotCSV(csvText: string): CSVRow[] {
  const lines = csvText.trim().split('\n');
  const rows: CSVRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const regex = /("(?:[^"]|"")*"|[^,]+)/g;
    const parts: string[] = [];
    let match;

    while ((match = regex.exec(line)) !== null) {
      parts.push(match[0].replace(/^"|"$/g, '').trim());
    }

    if (parts.length >= 4) {
      rows.push({
        userId: parts[0],
        itemNumber: parts[1],
        boxSize: parts[2],
        trackingNumber: parts[3]
      });
    }
  }

  return rows;
}

export function generateTrayLocation(customerNumber: number): string {
  return String(customerNumber);
}

export interface ProcessedOrder {
  userId: string;
  customerNumber: number;
  boxSize: string;
  trayLocation: string;
  trackingNumber: string;
  items: string[];
  shippingName?: string;
}

export function processCSVData(rows: CSVRow[]): ProcessedOrder[] {
  console.log('[processCSVData] Starting processing with', rows.length, 'rows');

  if (rows.length === 0) {
    console.warn('[processCSVData] No rows to process!');
    return [];
  }

  const orders: ProcessedOrder[] = [];
  let currentUserId: string | null = null;
  let currentTrackingNumber: string | null = null;
  let customerCounter = 0;

  rows.forEach((row, index) => {
    console.log(`[processCSVData] Row ${index + 1}:`, {
      userId: row.userId,
      itemNumber: row.itemNumber,
      boxSize: row.boxSize,
      trackingNumber: row.trackingNumber?.substring(0, 10) + '...',
      shippingName: row.shippingName
    });

    if (!row.userId || !row.itemNumber || !row.trackingNumber) {
      console.error('[processCSVData] Invalid row data - missing required fields:', {
        hasUserId: !!row.userId,
        hasItemNumber: !!row.itemNumber,
        hasTrackingNumber: !!row.trackingNumber
      });
      return;
    }

    if (row.userId !== currentUserId || row.trackingNumber !== currentTrackingNumber) {
      customerCounter++;
      const trayLocation = generateTrayLocation(customerCounter);

      console.log(`[processCSVData] Creating new order #${customerCounter} for ${row.userId}`);

      orders.push({
        userId: row.userId,
        customerNumber: customerCounter,
        boxSize: row.boxSize,
        trayLocation: trayLocation,
        trackingNumber: row.trackingNumber,
        items: [row.itemNumber],
        shippingName: row.shippingName
      });

      currentUserId = row.userId;
      currentTrackingNumber = row.trackingNumber;
    } else {
      console.log(`[processCSVData] Adding item to existing order #${customerCounter}`);
      const currentOrder = orders[orders.length - 1];
      if (currentOrder) {
        currentOrder.items.push(row.itemNumber);
      } else {
        console.error('[processCSVData] No current order found to add item to!');
      }
    }
  });

  console.log('[processCSVData] Processing complete:', {
    totalOrders: orders.length,
    totalItems: orders.reduce((sum, order) => sum + order.items.length, 0)
  });

  orders.forEach((order, i) => {
    console.log(`[processCSVData] Order ${i + 1}:`, {
      userId: order.userId,
      customerNumber: order.customerNumber,
      itemCount: order.items.length,
      trackingNumber: order.trackingNumber?.substring(0, 10) + '...'
    });

    if (order.items.length === 0) {
      console.error('[processCSVData] ERROR: Order created with ZERO items!', order);
    }
  });

  return orders;
}
