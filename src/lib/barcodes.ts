export function pad(num: number, size: number): string {
  return num.toString().padStart(size, '0');
}

export function makeRange(start: number, end: number): number[] {
  if (start > end || start < 0 || end < 0) {
    return [];
  }

  const range: number[] = [];
  for (let i = start; i <= end; i++) {
    range.push(i);
  }
  return range;
}

export type BarcodeType = 'small' | 'medium' | 'large' | 'giveaway';

export function makeLabels(
  type: BarcodeType,
  start: number,
  end: number,
  padLen: number = 2
): string[] {
  const range = makeRange(start, end);
  return range.map(num => `${type} #${pad(num, padLen)}`);
}

export interface TableColumn {
  header: string;
  rows: string[];
}

export function toExcelTableColumns(columns: TableColumn[]): string {
  if (columns.length === 0) return '';

  const maxRows = Math.max(...columns.map(col => col.rows.length));

  const lines: string[] = [];
  for (let i = 0; i < maxRows; i++) {
    const cells = columns.map(col => col.rows[i] || '');
    lines.push(cells.join('\t'));
  }

  return lines.join('\n');
}

export interface LabelGroup {
  type: string;
  rows: string[];
}

export function toStackedList(groups: LabelGroup[], order: string[]): string {
  const lines: string[] = [];

  for (const typeName of order) {
    const group = groups.find(g => g.type === typeName);
    if (group && group.rows.length > 0) {
      lines.push(...group.rows);
    }
  }

  return lines.join('\n');
}
