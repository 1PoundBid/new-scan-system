import { useState, useEffect } from 'react';
import { ArrowLeft, Printer, Copy, FileSpreadsheet } from 'lucide-react';
import JsBarcode from 'jsbarcode';

interface BarcodeNumbersProps {
  onBack: () => void;
}

interface CategoryConfig {
  startNumber: number;
  endNumber: number;
  includeInPrint: boolean;
}

type Category = 'small' | 'medium' | 'large' | 'giveaway';

export default function BarcodeNumbers({ onBack }: BarcodeNumbersProps) {
  const [zeroPadding, setZeroPadding] = useState(2);
  const [categories, setCategories] = useState<Record<Category, CategoryConfig>>({
    small: { startNumber: 1, endNumber: 5, includeInPrint: true },
    medium: { startNumber: 0, endNumber: 0, includeInPrint: false },
    large: { startNumber: 0, endNumber: 0, includeInPrint: false },
    giveaway: { startNumber: 0, endNumber: 0, includeInPrint: false }
  });
  const [activeTab, setActiveTab] = useState<'excel' | 'single'>('excel');
  const [totalLabels, setTotalLabels] = useState(0);
  const [showCopySuccess, setShowCopySuccess] = useState(false);

  useEffect(() => {
    const total = Object.entries(categories).reduce((sum, [_, config]) => {
      if (config.includeInPrint && config.endNumber >= config.startNumber && config.startNumber > 0) {
        return sum + (config.endNumber - config.startNumber + 1);
      }
      return sum;
    }, 0);
    setTotalLabels(total);
  }, [categories]);

  const updateCategory = (category: Category, field: keyof CategoryConfig, value: number | boolean) => {
    setCategories(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [field]: value
      }
    }));
  };

  const getLabelCount = (category: Category): number => {
    const config = categories[category];
    if (config.endNumber >= config.startNumber && config.startNumber > 0) {
      return config.endNumber - config.startNumber + 1;
    }
    return 0;
  };

  const formatNumber = (num: number): string => {
    return num.toString().padStart(zeroPadding, '0');
  };

  const generateLabels = (): Array<{ category: string; number: string }> => {
    const labels: Array<{ category: string; number: string }> = [];

    Object.entries(categories).forEach(([category, config]) => {
      if (config.includeInPrint && config.endNumber >= config.startNumber && config.startNumber > 0) {
        for (let i = config.startNumber; i <= config.endNumber; i++) {
          labels.push({
            category,
            number: `${category} #${formatNumber(i)}`
          });
        }
      }
    });

    return labels;
  };

  const handlePrint = async () => {
    const labels = generateLabels();

    if (labels.length === 0) {
      return;
    }

    // Create print iframe first
    const printFrame = document.createElement('iframe');
    printFrame.style.position = 'absolute';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = 'none';
    document.body.appendChild(printFrame);

    const printDoc = printFrame.contentWindow?.document;
    if (!printDoc) {
      console.error('Unable to create print document');
      document.body.removeChild(printFrame);
      return;
    }

    printDoc.open();
    printDoc.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Barcode Labels</title>
        <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"></script>
        <style>
          @page {
            size: 50mm 25mm portrait;
            margin: 0;
          }

          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }

          body {
            margin: 0;
            padding: 0;
            width: 50mm;
          }

          .label-page {
            width: 50mm;
            height: 25mm;
            page-break-after: always;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 1mm 2mm;
            background: white;
            position: relative;
          }

          .label-page:last-child {
            page-break-after: auto;
          }

          .barcode-container {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            width: 100%;
            height: 100%;
            gap: 0.5mm;
          }

          .barcode-svg {
            width: 46mm;
            height: 15mm;
          }

          .label-text {
            font-family: Arial, sans-serif;
            font-size: 10pt;
            font-weight: bold;
            text-align: center;
            color: black;
            white-space: nowrap;
            line-height: 1;
          }

          @media print {
            html, body {
              width: 50mm;
              height: 25mm;
            }

            .label-page {
              page-break-inside: avoid;
              transform: rotate(0deg);
            }
          }
        </style>
      </head>
      <body>
        ${labels.map((label, index) => `
          <div class="label-page">
            <div class="barcode-container">
              <svg class="barcode-svg" id="barcode-${index}"></svg>
              <div class="label-text">${label.number}</div>
            </div>
          </div>
        `).join('')}
        <script>
          window.addEventListener('load', function() {
            ${labels.map((label, index) => `
              try {
                JsBarcode("#barcode-${index}", "${label.number.replace(/\s+/g, '')}", {
                  format: "CODE128",
                  width: 2,
                  height: 60,
                  displayValue: false,
                  margin: 0
                });
              } catch(e) {
                console.error('Barcode generation error:', e);
              }
            `).join('\n')}

            window.parent.postMessage('barcodes-ready', '*');
          });
        </script>
      </body>
      </html>
    `);
    printDoc.close();

    // Wait for barcodes to be generated
    const handleMessage = (event: MessageEvent) => {
      if (event.data === 'barcodes-ready') {
        window.removeEventListener('message', handleMessage);

        setTimeout(() => {
          printFrame.contentWindow?.print();

          // Clean up after print dialog closes
          setTimeout(() => {
            if (document.body.contains(printFrame)) {
              document.body.removeChild(printFrame);
            }
          }, 1000);
        }, 500);
      }
    };

    window.addEventListener('message', handleMessage);

    // Fallback timeout for large batches
    setTimeout(() => {
      window.removeEventListener('message', handleMessage);
      if (document.body.contains(printFrame)) {
        printFrame.contentWindow?.print();
        setTimeout(() => {
          if (document.body.contains(printFrame)) {
            document.body.removeChild(printFrame);
          }
        }, 1000);
      }
    }, Math.max(5000, labels.length * 10));
  };

  const copyToClipboard = (format: 'excel' | 'single' | Category) => {
    let text = '';

    if (format === 'excel') {
      const labels = generateLabels();
      const grouped: Record<string, string[]> = {
        small: [],
        medium: [],
        large: [],
        giveaway: []
      };

      labels.forEach(label => {
        grouped[label.category].push(label.number);
      });

      const maxLength = Math.max(...Object.values(grouped).map(arr => arr.length));
      const rows = [];

      for (let i = 0; i < maxLength; i++) {
        const row = [grouped.small[i] || '', grouped.medium[i] || '', grouped.large[i] || '', grouped.giveaway[i] || ''];
        rows.push(row.join('\t'));
      }

      text = rows.join('\n');
    } else if (format === 'single') {
      const labels = generateLabels();
      text = labels.map(l => l.number).join('\n');
    } else {
      const categoryName = format as Category;
      const config = categories[categoryName];
      if (config.endNumber >= config.startNumber && config.startNumber > 0) {
        const categoryLabels = [];
        for (let i = config.startNumber; i <= config.endNumber; i++) {
          categoryLabels.push(`${format} #${formatNumber(i)}`);
        }
        text = categoryLabels.join('\n');
      }
    }

    if (text) {
      navigator.clipboard.writeText(text)
        .then(() => {
          setShowCopySuccess(true);
          setTimeout(() => setShowCopySuccess(false), 2000);
        })
        .catch(err => {
          console.error('Failed to copy:', err);
        });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray" className="h-10" />
              <h1 className="text-3xl font-bold text-slate-800">Barcode Numbers</h1>
            </div>
            <p className="text-slate-600">Generate copy-ready label ranges</p>
          </div>
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-6 py-3 bg-slate-700 text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Dashboard
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h2 className="text-2xl font-bold text-slate-800 mb-6">Configuration</h2>

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Zero Padding Length
              </label>
              <input
                type="number"
                min="1"
                max="10"
                value={zeroPadding}
                onChange={(e) => setZeroPadding(parseInt(e.target.value) || 2)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-xs text-slate-500 mt-1">
                1-4 digits (e.g., 2 = "01", 3 = "001")
              </p>
            </div>

            {(['small', 'medium', 'large', 'giveaway'] as Category[]).map((category) => (
              <div key={category} className="mb-6 pb-6 border-b border-slate-200 last:border-b-0">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-slate-800 capitalize">{category}</h3>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={categories[category].includeInPrint}
                      onChange={(e) => updateCategory(category, 'includeInPrint', e.target.checked)}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-600">Include in Print</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Start Number
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={categories[category].startNumber}
                      onChange={(e) => updateCategory(category, 'startNumber', parseInt(e.target.value) || 0)}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      End Number
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={categories[category].endNumber}
                      onChange={(e) => updateCategory(category, 'endNumber', parseInt(e.target.value) || 0)}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
                <p className="text-sm text-slate-500 mt-2">
                  Will generate {getLabelCount(category)} labels
                </p>
              </div>
            ))}

            <div className="bg-blue-50 rounded-lg p-4">
              <p className="text-lg font-semibold text-blue-900">
                Total Labels: {totalLabels}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <h2 className="text-2xl font-bold text-slate-800 mb-6">Preview & Copy</h2>

            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setActiveTab('excel')}
                className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                  activeTab === 'excel'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Excel Table
              </button>
              <button
                onClick={() => setActiveTab('single')}
                className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                  activeTab === 'single'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Single Column
              </button>
            </div>

            <button
              onClick={handlePrint}
              disabled={totalLabels === 0}
              className={`w-full mb-4 px-6 py-3 rounded-lg transition-colors flex items-center justify-center gap-2 font-medium ${
                totalLabels === 0
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-slate-700 text-white hover:bg-slate-800'
              }`}
            >
              <Printer className="w-5 h-5" />
              Print Barcode Labels {totalLabels > 0 && `(${totalLabels})`}
            </button>

            <button
              onClick={() => copyToClipboard('excel')}
              className="w-full mb-4 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2 font-medium"
            >
              <FileSpreadsheet className="w-5 h-5" />
              Copy All (Excel)
            </button>

            <button
              onClick={() => copyToClipboard('single')}
              className="w-full mb-6 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 font-medium"
            >
              <Copy className="w-5 h-5" />
              Copy Stacked (Single Column)
            </button>

            <div className="grid grid-cols-2 gap-3 mb-6">
              <button
                onClick={() => copyToClipboard('small')}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 text-sm"
              >
                <Copy className="w-4 h-4" />
                Copy Small
              </button>
              <button
                onClick={() => copyToClipboard('medium')}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 text-sm"
              >
                <Copy className="w-4 h-4" />
                Copy Medium
              </button>
              <button
                onClick={() => copyToClipboard('large')}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 text-sm"
              >
                <Copy className="w-4 h-4" />
                Copy Large
              </button>
              <button
                onClick={() => copyToClipboard('giveaway')}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 text-sm"
              >
                <Copy className="w-4 h-4" />
                Copy Giveaway
              </button>
            </div>

            <div className="bg-slate-50 rounded-lg p-4">
              <h3 className="font-semibold text-slate-800 mb-3">
                {activeTab === 'excel' ? 'Excel Table Preview' : 'Single Column Preview'}
              </h3>
              <div className="bg-white rounded border border-slate-200 p-4 max-h-80 overflow-y-auto">
                {activeTab === 'excel' ? (
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="text-left py-2 px-3 text-sm font-semibold text-slate-700">Small</th>
                        <th className="text-left py-2 px-3 text-sm font-semibold text-slate-700">Medium</th>
                        <th className="text-left py-2 px-3 text-sm font-semibold text-slate-700">Large</th>
                        <th className="text-left py-2 px-3 text-sm font-semibold text-slate-700">Giveaway</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: Math.max(
                        getLabelCount('small'),
                        getLabelCount('medium'),
                        getLabelCount('large'),
                        getLabelCount('giveaway'),
                        1
                      ) }).map((_, index) => (
                        <tr key={index} className="border-b border-slate-100 hover:bg-slate-50">
                          {(['small', 'medium', 'large', 'giveaway'] as Category[]).map((category) => {
                            const config = categories[category];
                            const num = config.startNumber + index;
                            const show = num <= config.endNumber && config.startNumber > 0;
                            return (
                              <td key={category} className="py-2 px-3 text-sm font-mono text-slate-600">
                                {show ? `${category} #${formatNumber(num)}` : ''}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="space-y-1">
                    {generateLabels().map((label, index) => (
                      <div key={index} className="py-1 px-3 text-sm font-mono text-slate-600 hover:bg-slate-50">
                        {label.number}
                      </div>
                    ))}
                    {generateLabels().length === 0 && (
                      <p className="text-sm text-slate-400 text-center py-4">No labels configured</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 bg-blue-50 rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-bold text-blue-900 mb-4">
            Roll Label Printer Setup (50x25mm)
          </h2>

          <div className="text-blue-800 space-y-3">
            <p className="font-semibold">Printer Configuration:</p>
            <p className="text-sm">
              This page is optimized for 50mm x 25mm roll labels. When you click Print, your browser will show each label on a separate page.
            </p>

            <p className="font-semibold mt-4">Before Printing:</p>
            <ol className="text-sm space-y-2 ml-4 list-decimal">
              <li>Make sure your roll label printer driver is installed and set as default</li>
              <li>In your printer settings, set the paper size to 50mm x 25mm (or 2" x 1")</li>
              <li>Set margins to 0 (or minimum)</li>
              <li>Disable any scaling or "Fit to Page" options</li>
            </ol>
          </div>
        </div>
      </div>

      {/* Copy Success Toast */}
      {showCopySuccess && (
        <div className="fixed bottom-8 right-8 bg-green-600 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in z-50">
          <Copy className="w-5 h-5" />
          <span className="font-medium">Copied to clipboard!</span>
        </div>
      )}
    </div>
  );
}
