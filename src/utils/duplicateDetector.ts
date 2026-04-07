export interface DuplicateInfo {
  itemNumber: string;
  userIds: string[];
  orderIds?: string[];
}

export interface DuplicateDetectionResult {
  hasDuplicates: boolean;
  duplicates: DuplicateInfo[];
  totalDuplicates: number;
}

export function detectDuplicatesInUpload(
  items: Array<{ username: string; item_number: string }>
): DuplicateDetectionResult {
  const itemMap = new Map<string, Set<string>>();

  items.forEach((item) => {
    const normalizedItem = item.item_number.toLowerCase().trim();

    if (!itemMap.has(normalizedItem)) {
      itemMap.set(normalizedItem, new Set());
    }

    itemMap.get(normalizedItem)!.add(item.username);
  });

  const duplicates: DuplicateInfo[] = [];

  itemMap.forEach((userIds, itemNumber) => {
    if (userIds.size > 1) {
      duplicates.push({
        itemNumber,
        userIds: Array.from(userIds),
      });
    }
  });

  return {
    hasDuplicates: duplicates.length > 0,
    duplicates,
    totalDuplicates: duplicates.length,
  };
}

export function formatDuplicateWarning(duplicate: DuplicateInfo): string {
  const userList = duplicate.userIds.join(', ');
  return `Item "${duplicate.itemNumber}" appears in multiple orders: ${userList}`;
}
