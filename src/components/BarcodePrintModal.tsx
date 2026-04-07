import { useState, useEffect, useCallback } from 'react';
import { X, Printer, Download } from 'lucide-react';
import PrintableBarcodeLabels from './PrintableBarcodeLabels';

interface LabelData {
  number: string;
  description?: string;
  isBuyItNow?: boolean;
}

interface BarcodePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  labels: LabelData[];
  title?: string;
}

export default function BarcodePrintModal({ isOpen, onClose, labels, title = 'Print Barcode Labels' }: BarcodePrintModalProps) {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsReady(false);
    }
  }, [isOpen]);

  const handleReady = useCallback(() => {
    setIsReady(true);
  }, []);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    alert('PDF download feature coming soon. For now, use Print and select "Save as PDF" from your printer options.');
  };

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4 print:hidden">
        <div className="bg-white rounded-lg shadow-2xl max-w-6xl w-full max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
              <p className="text-sm text-gray-600 mt-1">
                {labels.length} label{labels.length !== 1 ? 's' : ''} ready to print
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-auto p-6 bg-gray-50">
            {!isReady && (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
                  <p className="text-gray-600">Generating barcodes...</p>
                </div>
              </div>
            )}

            <div className={isReady ? '' : 'opacity-0'}>
              <PrintableBarcodeLabels
                labels={labels}
                onReady={handleReady}
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-6 border-t border-gray-200 bg-white">
            <div className="text-sm text-gray-600">
              <div className="font-semibold mb-1">Printer Settings:</div>
              <div>• Paper: 2" x 1" (50mm x 25mm)</div>
              <div>• Margins: None/Minimum</div>
              <div>• Scale: 100% (no fit-to-page)</div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleDownloadPDF}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-2 font-medium"
                disabled={!isReady}
              >
                <Download className="w-4 h-4" />
                Save as PDF
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handlePrint}
                disabled={!isReady}
                className={`px-6 py-2 rounded-lg transition-colors flex items-center gap-2 font-medium ${
                  isReady
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                <Printer className="w-4 h-4" />
                Print Labels
              </button>
            </div>
          </div>
        </div>
      </div>

    </>
  );
}
