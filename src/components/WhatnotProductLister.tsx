import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Camera, Package, Copy, CheckCircle, Loader, Trash2, Search, RefreshCw, Image as ImageIcon, Home, Smartphone, QrCode, Upload } from 'lucide-react';
import CameraScannerModal from './CameraScannerModal';
import { supabase } from '../lib/supabase';

interface ProductListing {
  id: string;
  barcode: string;
  product_title: string;
  product_description: string;
  bullet_points: string[];
  image_urls: string[];
  created_at: string;
  raw_ai_response?: Record<string, unknown>;
}

interface WhatnotProductListerProps {
  onBack: () => void;
}

export default function WhatnotProductLister({ onBack }: WhatnotProductListerProps) {
  const [barcode, setBarcode] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentListing, setCurrentListing] = useState<ProductListing | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [recentListings, setRecentListings] = useState<ProductListing[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [showImageCapture, setShowImageCapture] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string>('');
  const [showMobileQR, setShowMobileQR] = useState(false);
  const [mobileConnected, setMobileConnected] = useState(false);
  const [receivedImage, setReceivedImage] = useState<string | null>(null);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadRecentListings();
    const cleanup = initializeMobileSync();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      cleanup();
    };
  }, []);

  const loadRecentListings = async () => {
    setLoadingRecent(true);
    try {
      const { data, error } = await supabase
        .from('product_listings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      setRecentListings(data || []);
    } catch (err) {
      console.error('Error loading recent listings:', err);
    } finally {
      setLoadingRecent(false);
    }
  };

  const initializeMobileSync = () => {
    const newSessionId = `session-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    setSessionId(newSessionId);

    const channel = supabase
      .channel('product-image-sync')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'product_image_sync',
          filter: `session_id=eq.${newSessionId}`
        },
        (payload) => {
          const imageData = payload.new.image_data;
          if (imageData) {
            setMobileConnected(true);
            setReceivedImage(imageData);
            setShowMobileQR(false);
            generateListing('mobile-image', imageData);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const getMobileUrl = () => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/#/mobile-product-photo?session=${sessionId}`;
  };

  const handleScan = (scannedBarcode: string) => {
    setBarcode(scannedBarcode);
    setShowScanner(false);
    generateListing(scannedBarcode);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (barcode.trim()) {
      generateListing(barcode.trim());
    }
  };

  const generateListing = async (barcodeValue: string, imageData?: string) => {
    setLoading(true);
    setError(null);
    setCurrentListing(null);

    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-product-listing`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ barcode: barcodeValue, imageData }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate listing');
      }

      const data = await response.json();

      const { data: savedListing, error: saveError } = await supabase
        .from('product_listings')
        .insert({
          barcode: data.barcode,
          product_title: data.title,
          product_description: data.description,
          bullet_points: data.bulletPoints,
          image_urls: data.imageUrls || [],
          raw_ai_response: data.rawResponse,
        })
        .select()
        .single();

      if (saveError) throw saveError;

      setCurrentListing(savedListing);
      loadRecentListings();
    } catch (err: any) {
      console.error('Error generating listing:', err);
      setError(err.message || 'Failed to generate product listing. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const copyFullListing = () => {
    if (!currentListing) return;

    const fullText = `${currentListing.product_title}

${currentListing.product_description}

Key Features:
${currentListing.bullet_points.map((point, idx) => `${idx + 1}. ${point}`).join('\n')}`;

    copyToClipboard(fullText, 'full');
  };

  const deleteListing = async (id: string) => {
    try {
      const { error } = await supabase
        .from('product_listings')
        .delete()
        .eq('id', id);

      if (error) throw error;

      if (currentListing?.id === id) {
        setCurrentListing(null);
      }

      loadRecentListings();
    } catch (err) {
      console.error('Error deleting listing:', err);
    }
  };

  const loadPreviousListing = (listing: ProductListing) => {
    setCurrentListing(listing);
    setBarcode(listing.barcode);
    setError(null);
  };

  const startCamera = async () => {
    setShowImageCapture(true);
    setCapturedImage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error('Error accessing camera:', err);
      setError('Could not access camera. Please check permissions.');
      setShowImageCapture(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setShowImageCapture(false);
    setCapturedImage(null);
  };

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const imageData = canvas.toDataURL('image/jpeg', 0.8);
        setCapturedImage(imageData);
        stopCamera();
      }
    }
  };

  const generateFromImage = async () => {
    if (!capturedImage) return;
    await generateListing('image-based', capturedImage);
    setCapturedImage(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      setUploadedImage(base64String);
    };
    reader.readAsDataURL(file);
  };

  const generateFromUpload = async () => {
    if (!uploadedImage) return;
    await generateListing('image-upload', uploadedImage);
    setUploadedImage(null);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-3 sm:p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-16 sm:h-24 lg:h-36 w-auto flex-shrink-0" />
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl lg:text-4xl font-bold text-gray-900 mb-1 sm:mb-2">Whatnot Product Lister</h1>
              <p className="text-sm sm:text-base lg:text-lg text-gray-600">AI-powered product descriptions and images</p>
            </div>
          </div>
          <button
            onClick={onBack}
            className="w-full sm:w-auto bg-slate-600 hover:bg-slate-700 text-white px-4 sm:px-6 py-2 sm:py-3 rounded-lg transition-colors flex items-center justify-center gap-2 font-semibold flex-shrink-0"
          >
            <Home className="w-5 h-5" />
            Return to Dashboard
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-xl shadow-lg p-6">
              <div className="flex items-center gap-3 mb-6">
                <Package className="w-6 h-6 text-blue-600" />
                <h2 className="text-xl font-bold text-gray-900">Scan Product Barcode</h2>
              </div>

              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div className="flex gap-3">
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="Enter or scan barcode..."
                    className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-lg"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowScanner(true)}
                    disabled={loading}
                    className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-gray-900 rounded-lg transition-colors flex items-center gap-2 font-semibold disabled:opacity-50"
                  >
                    <Camera className="w-5 h-5" />
                    <span className="hidden sm:inline">Scan</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={loading}
                    className="w-full px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2 font-semibold disabled:opacity-50"
                  >
                    <ImageIcon className="w-5 h-5" />
                    Take Photo Here
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={loading}
                    className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2 font-semibold disabled:opacity-50"
                  >
                    <Upload className="w-5 h-5" />
                    Upload Image
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMobileQR(true)}
                    disabled={loading}
                    className="w-full px-6 py-3 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2 font-semibold disabled:opacity-50"
                  >
                    <Smartphone className="w-5 h-5" />
                    Use Mobile Phone
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />

                {mobileConnected && receivedImage && (
                  <div className="bg-green-50 border-2 border-green-500 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <p className="text-green-900 font-semibold">Image received from mobile!</p>
                    </div>
                    <img src={receivedImage} alt="Received from mobile" className="w-full max-w-md rounded-lg shadow-md" />
                  </div>
                )}

                {uploadedImage && (
                  <div className="bg-blue-50 border-2 border-blue-500 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle className="w-5 h-5 text-blue-600" />
                      <p className="text-blue-900 font-semibold">Image uploaded successfully!</p>
                    </div>
                    <img src={uploadedImage} alt="Uploaded product" className="w-full max-w-md rounded-lg shadow-md mb-4" />
                    <div className="flex gap-3">
                      <button
                        onClick={() => {
                          setUploadedImage(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="flex-1 px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors font-semibold"
                      >
                        Remove
                      </button>
                      <button
                        onClick={generateFromUpload}
                        disabled={loading}
                        className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2 font-semibold disabled:opacity-50"
                      >
                        {loading ? (
                          <>
                            <Loader className="w-5 h-5 animate-spin" />
                            Generating (30-60s)...
                          </>
                        ) : (
                          <>
                            <Search className="w-5 h-5" />
                            Generate Listing
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || !barcode.trim()}
                  className="w-full px-6 py-3 bg-green-600 hover:bg-green-700 text-gray-900 rounded-lg transition-colors flex items-center justify-center gap-2 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <Loader className="w-5 h-5 animate-spin" />
                      Generating (30-60s for AI images)...
                    </>
                  ) : (
                    <>
                      <Search className="w-5 h-5" />
                      Generate Product Listing
                    </>
                  )}
                </button>
              </form>

              {error && (
                <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
                  {error}
                </div>
              )}
            </div>

            {currentListing && (
              <div className="bg-white rounded-xl shadow-lg p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <Package className="w-6 h-6 text-green-600" />
                    <h2 className="text-xl font-bold text-gray-900">Generated Listing</h2>
                  </div>
                  <button
                    onClick={copyFullListing}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-gray-900 rounded-lg transition-colors flex items-center gap-2 font-semibold"
                  >
                    {copiedField === 'full' ? (
                      <>
                        <CheckCircle className="w-5 h-5" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-5 h-5" />
                        Copy All
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-6">
                  <div className="bg-blue-50 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-blue-900">Product Title</h3>
                      <button
                        onClick={() => copyToClipboard(currentListing.product_title, 'title')}
                        className="p-1 hover:bg-blue-200 rounded transition-colors"
                      >
                        {copiedField === 'title' ? (
                          <CheckCircle className="w-4 h-4 text-green-600" />
                        ) : (
                          <Copy className="w-4 h-4 text-blue-600" />
                        )}
                      </button>
                    </div>
                    <p className="text-gray-900 font-medium">{currentListing.product_title}</p>
                  </div>

                  <div className="bg-green-50 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-green-900">Description</h3>
                      <button
                        onClick={() => copyToClipboard(currentListing.product_description, 'description')}
                        className="p-1 hover:bg-green-200 rounded transition-colors"
                      >
                        {copiedField === 'description' ? (
                          <CheckCircle className="w-4 h-4 text-green-600" />
                        ) : (
                          <Copy className="w-4 h-4 text-green-600" />
                        )}
                      </button>
                    </div>
                    <p className="text-gray-900 leading-relaxed whitespace-pre-wrap">{currentListing.product_description}</p>
                  </div>

                  <div className="bg-orange-50 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold text-orange-900">Key Features</h3>
                      <button
                        onClick={() => copyToClipboard(currentListing.bullet_points.join('\n'), 'bullets')}
                        className="p-1 hover:bg-orange-200 rounded transition-colors"
                      >
                        {copiedField === 'bullets' ? (
                          <CheckCircle className="w-4 h-4 text-green-600" />
                        ) : (
                          <Copy className="w-4 h-4 text-orange-600" />
                        )}
                      </button>
                    </div>
                    <ul className="space-y-2">
                      {currentListing.bullet_points.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-orange-600 font-bold mt-1">•</span>
                          <span className="text-gray-900">{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {currentListing.image_urls && currentListing.image_urls.length > 0 && (
                    <div className="bg-purple-50 rounded-lg p-4">
                      <h3 className="font-semibold text-purple-900 mb-3">Generated Product Images</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {currentListing.image_urls.map((url, idx) => (
                          <div key={idx} className="relative group">
                            <img
                              src={url}
                              alt={`Product image ${idx + 1}`}
                              className="w-full h-auto rounded-lg shadow-md"
                            />
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="absolute inset-0 bg-black bg-opacity-0 hover:bg-opacity-30 transition-all rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100"
                            >
                              <span className="text-gray-900 font-semibold px-4 py-2 bg-blue-600 rounded-lg">
                                Open Full Size
                              </span>
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm text-gray-600">
                      <span className="font-semibold">Barcode:</span> {currentListing.barcode}
                    </p>
                    <p className="text-xs text-gray-700 mt-1">
                      Generated {new Date(currentListing.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-lg p-6 sticky top-6">
              <div className="flex items-center gap-3 mb-6">
                <RefreshCw className="w-6 h-6 text-gray-600" />
                <h2 className="text-xl font-bold text-gray-900">Recent Listings</h2>
              </div>

              {loadingRecent ? (
                <div className="text-center py-8">
                  <Loader className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
                </div>
              ) : recentListings.length === 0 ? (
                <p className="text-gray-700 text-center py-8">No listings yet</p>
              ) : (
                <div className="space-y-3 max-h-[600px] overflow-y-auto">
                  {recentListings.map((listing) => (
                    <div
                      key={listing.id}
                      className={`p-3 rounded-lg border-2 transition-all cursor-pointer ${
                        currentListing?.id === listing.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300 bg-white'
                      }`}
                      onClick={() => loadPreviousListing(listing)}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3 className="font-semibold text-sm text-gray-900 line-clamp-2">
                          {listing.product_title}
                        </h3>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteListing(listing.id);
                          }}
                          className="p-1 hover:bg-red-100 rounded transition-colors flex-shrink-0"
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </button>
                      </div>
                      <p className="text-xs text-gray-600 mb-1">
                        Barcode: {listing.barcode}
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(listing.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showScanner && (
        <CameraScannerModal
          isOpen={showScanner}
          onClose={() => setShowScanner(false)}
          onScan={handleScan}
          title="Scan Product Barcode"
        />
      )}

      {showImageCapture && (
        <div className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-gray-900">Take Photo of Item</h2>
                <button
                  onClick={stopCamera}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <ArrowLeft className="w-6 h-6" />
                </button>
              </div>
              <div className="relative bg-black rounded-lg overflow-hidden">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-auto"
                />
              </div>
              <button
                onClick={captureImage}
                className="w-full mt-4 px-6 py-4 bg-blue-600 hover:bg-blue-700 text-gray-900 rounded-lg transition-colors flex items-center justify-center gap-2 font-semibold text-lg"
              >
                <Camera className="w-6 h-6" />
                Capture Photo
              </button>
            </div>
          </div>
        </div>
      )}

      {capturedImage && (
        <div className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-gray-900">Review Photo</h2>
                <button
                  onClick={() => setCapturedImage(null)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <ArrowLeft className="w-6 h-6" />
                </button>
              </div>
              <div className="relative bg-black rounded-lg overflow-hidden mb-4">
                <img src={capturedImage} alt="Captured product" className="w-full h-auto" />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setCapturedImage(null)}
                  className="flex-1 px-6 py-4 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors font-semibold"
                >
                  Retake Photo
                </button>
                <button
                  onClick={generateFromImage}
                  disabled={loading}
                  className="flex-1 px-6 py-4 bg-green-600 hover:bg-green-700 text-gray-900 rounded-lg transition-colors flex items-center justify-center gap-2 font-semibold disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader className="w-5 h-5 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Search className="w-5 h-5" />
                      Generate Listing
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showMobileQR && (
        <div className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold text-gray-900">Connect Your Mobile Phone</h2>
              <button
                onClick={() => setShowMobileQR(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
            </div>

            <div className="text-center">
              <div className="bg-blue-50 border-2 border-blue-500 rounded-lg p-6 mb-6">
                <QrCode className="w-16 h-16 text-blue-600 mx-auto mb-4" />
                <p className="text-lg text-gray-900 mb-4">
                  Scan this QR code or open this link on your mobile phone:
                </p>
                <div className="bg-white p-4 rounded-lg border-2 border-gray-300 mb-4">
                  <p className="font-mono text-sm break-all text-blue-600">
                    {getMobileUrl()}
                  </p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(getMobileUrl());
                  }}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-2 font-semibold mx-auto"
                >
                  <Copy className="w-5 h-5" />
                  Copy Link
                </button>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 text-left">
                <h3 className="font-semibold text-gray-900 mb-2">How it works:</h3>
                <ol className="list-decimal list-inside space-y-2 text-gray-700">
                  <li>Open the link on your mobile phone</li>
                  <li>Take a photo of your product</li>
                  <li>The image will instantly appear here on desktop</li>
                  <li>AI will generate title, description, and DALL-E images</li>
                </ol>
              </div>

              {mobileConnected && (
                <div className="mt-4 bg-green-50 border-2 border-green-500 rounded-lg p-4">
                  <div className="flex items-center justify-center gap-2">
                    <CheckCircle className="w-6 h-6 text-green-600" />
                    <p className="text-green-900 font-semibold text-lg">Mobile Connected!</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
