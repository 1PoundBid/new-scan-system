export interface ZPLLabel {
  number: string;
  product_description?: string;
  isBuyItNow?: boolean;
}

export const generateZPL = (labels: ZPLLabel[]): string => {
  let zpl = '';

  for (const label of labels) {
    zpl += '^XA\n';

    zpl += '^FO0,0^GB400,200,2^FS\n';

    if (label.isBuyItNow && label.product_description) {
      zpl += '^FO200,20^A0N,30,30^FH^FD' + escapeZPL(label.number) + '^FS\n';

      zpl += '^FO200,60^BY2,3,50^BCN,50,N,N,N^FH^FD' + escapeZPL(label.number) + '^FS\n';

      const description = label.product_description.substring(0, 45);
      zpl += '^FO200,130^A0N,20,20^FH^FD' + escapeZPL(description) + '^FS\n';
    } else {
      zpl += '^FO200,40^BY2,3,60^BCN,60,N,N,N^FH^FD' + escapeZPL(label.number) + '^FS\n';

      zpl += '^FO200,120^A0N,35,35^FH^FD' + escapeZPL(label.number) + '^FS\n';
    }

    zpl += '^XZ\n';
  }

  return zpl;
};

const escapeZPL = (text: string): string => {
  return text
    .replace(/_/g, '_5F')
    .replace(/\^/g, '_5E')
    .replace(/~/g, '_7E')
    .replace(/\\/g, '_5C');
};

export const downloadZPL = (zpl: string, filename: string = 'labels.prn'): void => {
  const blob = new Blob([zpl], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
