import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';

interface LabelData {
  number: string;
  description?: string;
  isBuyItNow?: boolean;
}

interface PrintableBarcodeLabelsProps {
  labels: LabelData[];
  onReady?: () => void;
}

export default function PrintableBarcodeLabels({ labels, onReady }: PrintableBarcodeLabelsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [errorCount, setErrorCount] = useState(0);

  useEffect(() => {
    if (containerRef.current && labels.length > 0) {
      let errors = 0;

      labels.forEach((label, index) => {
        const canvas = containerRef.current?.querySelector<HTMLCanvasElement>(
          `canvas[data-label-index="${index}"]`
        );

        if (canvas && label) {
          // Validate label number before generation
          if (!label.number || !label.number.trim()) {
            console.error(`Invalid barcode data at index ${index}: empty or null`);
            errors++;
            return;
          }

          try {
            // Canvas dimensions for 2:1 aspect ratio (50mm × 25mm at 203 DPI)
            // 50mm = 1.97in × 203 DPI = ~400px, scaled 2× for retina = 800px
            // 25mm = 0.98in × 203 DPI = ~200px, scaled 2× for retina = 400px
            const SCALE = 2;
            const CANVAS_WIDTH = 406;  // Adjusted for optimal barcode rendering
            const CANVAS_HEIGHT = 203;

            canvas.width = CANVAS_WIDTH * SCALE;
            canvas.height = CANVAS_HEIGHT * SCALE;

            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.imageSmoothingEnabled = false;
            }

            JsBarcode(canvas, label.number.trim(), {
              format: 'CODE128',
              width: 2,
              height: 50,
              displayValue: false,
              margin: 6
            });
          } catch (error) {
            console.error(`Error generating barcode for "${label.number}":`, error);
            errors++;
          }
        }
      });

      setErrorCount(errors);

      if (onReady) {
        setTimeout(onReady, 100);
      }
    }
  }, [labels, onReady]);

  return (
    <div ref={containerRef} className="barcode-print-container">
      {errorCount > 0 && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 print:hidden">
          <p className="font-semibold">Warning: Failed to generate {errorCount} barcode{errorCount !== 1 ? 's' : ''}</p>
          <p className="text-sm mt-1">Please check that all label numbers are valid.</p>
        </div>
      )}
      {labels.map((label, index) => (
        <div key={index} className="barcode-label" data-is-last={index === labels.length - 1}>
          <div className="barcode-content">
            <canvas className="barcode-canvas" data-label-index={index}></canvas>
            <div className="barcode-text">{label.number}</div>
            {label.isBuyItNow && label.description && (
              <div className="barcode-description" title={label.description}>{label.description}</div>
            )}
          </div>
        </div>
      ))}

      <style>{`
        .barcode-print-container {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          padding: 8px;
          background: white;
        }

        .barcode-label {
          width: 50mm;
          height: 25mm;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px dashed #ccc;
          box-sizing: border-box;
          padding: 1mm;
          background: white;
        }

        .barcode-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
        }

        .barcode-canvas {
          width: 100%;
          height: auto;
          max-width: 46mm;
          image-rendering: crisp-edges;
          image-rendering: pixelated;
        }

        .barcode-text {
          font-family: 'Courier New', monospace;
          font-size: 14pt;
          font-weight: bold;
          text-align: center;
          margin-top: 4px;
          line-height: 1;
        }

        .barcode-description {
          font-family: Arial, sans-serif;
          font-size: 8pt;
          text-align: center;
          margin-top: 2px;
          line-height: 1.1;
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        @media print {
          * {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }

          .barcode-print-container {
            display: block;
            margin: 0;
            padding: 0;
            width: 100%;
          }

          .barcode-label {
            width: 50mm;
            height: 25mm;
            display: flex;
            align-items: center;
            justify-content: center;
            border: none;
            margin: 0;
            padding: 1mm;
            box-sizing: border-box;
            page-break-after: always;
            break-after: always;
            page-break-inside: avoid;
            break-inside: avoid;
          }

          .barcode-label[data-is-last="true"] {
            page-break-after: avoid;
            break-after: avoid;
          }

          .barcode-canvas {
            width: 100%;
            height: auto;
            max-width: 46mm;
            max-height: 15mm;
            image-rendering: crisp-edges;
            image-rendering: pixelated;
          }

          .barcode-text {
            font-size: 13pt;
            margin-top: 3px;
          }

          .barcode-description {
            font-size: 7pt;
            margin-top: 2px;
          }
        }

        @media screen {
          .barcode-label:hover {
            background-color: #f9fafb;
          }
        }

        @page {
          size: 50mm 25mm;
          margin: 0;
        }
      `}</style>
    </div>
  );
}
