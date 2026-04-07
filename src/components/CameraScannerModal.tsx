import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, Zap, ZapOff, AlertCircle } from 'lucide-react';

interface CameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (barcode: string) => void;
  title?: string;
}

export default function CameraScannerModal({ isOpen, onClose, onScan, title = 'Scan Barcode' }: CameraScannerModalProps) {
  const [error, setError] = useState<string | null>(null);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerIdRef = useRef('camera-scanner');

  useEffect(() => {
    if (isOpen) {
      startScanning();
    } else {
      stopScanning();
    }

    return () => {
      stopScanning();
    };
  }, [isOpen, lastScanned]);

  const startScanning = async () => {
    setError(null);
    console.log('[CameraScanner] Starting camera scanner...');

    try {
      const scanner = new Html5Qrcode(scannerIdRef.current);
      scannerRef.current = scanner;

      console.log('[CameraScanner] Scanner instance created');

      const config = {
        fps: 10,
        qrbox: { width: 300, height: 200 },
        aspectRatio: 1.0,
        disableFlip: false,
        rememberLastUsedCamera: true,
        showTorchButtonIfSupported: true,
        // Enable experimental features for better barcode detection
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true
        }
      };

      console.log('[CameraScanner] Requesting camera with config:', config);

      let scanAttempts = 0;
      await scanner.start(
        { facingMode: 'environment' },
        config,
        (decodedText) => {
          console.log('[CameraScanner] SUCCESS! Barcode detected:', decodedText);
          if (decodedText && decodedText !== lastScanned) {
            console.log('[CameraScanner] New barcode, processing...', decodedText);
            setLastScanned(decodedText);

            const beep = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIGmi78OScTgwMUKjh8LVeGAU7k9X' +
              'yyHUpBiR3x/DdkEAKFF606OuoVRQKRp/g8r5sIQUrgc7y2Yk2CBlou/DlnE4MDFCo4fC1XhgFO5PV8sh1KQYkd8fw3ZBAChRdtOjrqFUUCkaf4PK+bCEFK4HO8tmJNggaaLvw5ZxODAxQqOHwtV4YBTuT1fLIdSkGJHfH8N2QQAoUXbTo66hVFApGn+DyvmwhBSuBzvLZiTYIGmi78OWcTgwMUKjh8LVeGAU7k9XyyHUpBiR3x/DdkEAKFF206OuoVRQKRp/g8r5sIQUrgc7y2Ek2CBpou/DlnE4MDFCo4fC1XhgFO5PV8sh1KQYkd8fw3ZBAChRdtOjrqFUUCkaf4PK+bCEFK4HO8tmJNggaaLvw5ZxODAxQqOHwtV4YBTuT1fLIdSkGJHfH8N2QQAoUXbTo66hVFApGn+DyvmwhBSuBzvLZiTYIGmi78OWcTgwMUKjh8LVeGAU7k9XyyHUpBiR3x/DdkEAKFF206OuoVRQKRp/g8r5sIQUrgc7y2Yk2CBpou/DlnE4=');
            beep.play().catch(() => {});

            console.log('[CameraScanner] Calling onScan with:', decodedText);
            onScan(decodedText);
            stopScanning();
            setTimeout(() => onClose(), 500);
          } else {
            console.log('[CameraScanner] Duplicate barcode ignored:', decodedText);
          }
        },
        (errorMessage) => {
          // This is called frequently when no barcode is detected - it's normal
          scanAttempts++;
          if (scanAttempts % 50 === 0) {
            console.log('[CameraScanner] Scanning... (', scanAttempts, 'attempts, no barcode found yet)');
          }
        }
      );

      console.log('[CameraScanner] Camera started successfully');

    } catch (err) {
      console.error('[CameraScanner] Failed to start camera:', err);
      setError('Unable to access camera. Please check permissions.');
    }
  };

  const stopScanning = async () => {
    if (scannerRef.current && scannerRef.current.isScanning) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch (err) {
        console.error('Error stopping scanner:', err);
      }
    }
    scannerRef.current = null;
    setTorchEnabled(false);
    setLastScanned(null);
  };

  const toggleTorch = async () => {
    if (!scannerRef.current) return;

    try {
      const stream = (scannerRef.current as { stream?: MediaStream }).stream;
      if (stream) {
        const track = stream.getVideoTracks()[0];
        const capabilities = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };

        if (capabilities.torch) {
          await track.applyConstraints({
            advanced: [{ torch: !torchEnabled } as MediaTrackConstraintSet]
          });
          setTorchEnabled(!torchEnabled);
        }
      }
    } catch (err) {
      console.error('Torch toggle error:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full mx-4 overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Camera className="w-6 h-6" />
            <h2 className="text-xl font-bold">{title}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-blue-800 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {error ? (
            <div className="bg-red-50 border-2 border-red-300 rounded-lg p-6 text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
              <p className="text-red-700 font-semibold mb-2">Camera Error</p>
              <p className="text-red-600 text-sm mb-4">{error}</p>
              <button
                onClick={startScanning}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : (
            <>
              <div className="mb-4 text-center">
                <p className="text-gray-700 font-semibold mb-1">Position barcode within the scanning area</p>
                <p className="text-sm text-gray-500 mb-1">Make sure the barcode is well-lit and in focus</p>
                <div className="flex items-center justify-center gap-2 text-sm">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-green-600 font-medium">Scanning active</span>
                </div>
              </div>

              <div className="relative bg-gray-900 rounded-lg overflow-hidden" style={{ aspectRatio: '1' }}>
                <div id={scannerIdRef.current} className="w-full h-full" />

                <div className="absolute top-4 right-4 z-10">
                  <button
                    onClick={toggleTorch}
                    className={`p-3 rounded-full transition-colors ${
                      torchEnabled
                        ? 'bg-yellow-500 text-white'
                        : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    }`}
                    title={torchEnabled ? 'Turn off flashlight' : 'Turn on flashlight'}
                  >
                    {torchEnabled ? (
                      <Zap className="w-5 h-5" />
                    ) : (
                      <ZapOff className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-4 text-center">
                <button
                  onClick={onClose}
                  className="px-6 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded-lg transition-colors font-semibold"
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
