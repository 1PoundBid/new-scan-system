export interface BINItem {
  description: string;
  whatnotOrderId?: string;
}

export interface GeneratedBINCode {
  code: string;
  description: string;
  whatnotOrderId: string;
  itemIndex: number;
}

export function generateBINCode(whatnotOrderId: string, itemIndex: number): string {
  return `${whatnotOrderId}-${itemIndex}`;
}

export function generateBINCodesForOrder(
  items: BINItem[],
  whatnotOrderId?: string
): GeneratedBINCode[] {
  const orderId = whatnotOrderId || `MISSING-${Date.now()}`;

  return items.map((item, index) => ({
    code: generateBINCode(orderId, index + 1),
    description: item.description,
    whatnotOrderId: orderId,
    itemIndex: index + 1
  }));
}

export function parseBINCode(code: string): { orderId: string; itemIndex: number } | null {
  const match = code.match(/^(\w+)-(\d+)$/);
  if (!match) return null;

  return {
    orderId: match[1],
    itemIndex: parseInt(match[2], 10)
  };
}

export function isValidBINCode(code: string): boolean {
  return /^(\w+)-(\d+)$/.test(code);
}
