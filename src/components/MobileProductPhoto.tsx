import { useState, useRef, useEffect } from 'react';
import { Camera, CheckCircle, Loader, ArrowLeft, RotateCw } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function MobileProductPhoto() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [preview, setPreview] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    console.log('Full URL:', window.location.href);
    console.log('Hash:', window.location.hash);

    const hashParts = window.location.hash.split('?');
    console.log('Hash parts:', hashParts);

    if (hashParts.length > 1) {
      const params = new URLSearchParams(hashParts[1]);
      const session = params.get('session');
      console.log('Session ID:', session);

      if (session) {
        setSessionId(session);
      } else {
        setSessionId('');
      }
    } else {
      setSessionId('');
    }
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch (err) {
      console.error('Error accessing camera:', err);
      alert('Could not access camera. Please check permissions.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      setCapturing(true);
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const imageData = canvas.toDataURL('image/jpeg', 0.8);
        setPreview(imageData);
        stopCamera();
      }
      setCapturing(false);
    }
  };

  const retakePhoto = () => {
    setPreview(null);
    setUploadStatus('idle');
    startCamera();
  };

  const uploadPhoto = async () => {
    if (!preview || !sessionId) return;

    setUploadStatus('uploading');

    try {
      const { error } = await supabase
        .from('product_image_sync')
        .insert({
          session_id: sessionId,
          image_data: preview,
          status: 'pending'
        });

      if (error) throw error;

      setUploadStatus('success');
      stopCamera();
    } catch (err) {
      console.error('Error uploading photo:', err);
      setUploadStatus('error');
    }
  };

  const goBack = () => {
    stopCamera();
    window.history.back();
  };

  if (sessionId === null) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl p-8 max-w-md w-full text-center">
          <Loader className="w-12 h-12 text-blue-600 mx-auto mb-4 animate-spin" />
          <p className="text-gray-700">Loading...</p>
        </div>
      </div>
    );
  }

  if (sessionId === '') {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl p-8 max-w-md w-full text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Invalid Session</h1>
          <p className="text-gray-700 mb-6">
            This link is not valid. Please scan the QR code from the desktop app.
          </p>
          <button
            onClick={() => window.location.href = '/'}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-semibold"
          >
            Go to Homepage
          </button>
        </div>
      </div>
    );
  }

  if (uploadStatus === 'success') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-500 to-green-700 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl p-8 max-w-md w-full text-center">
          <CheckCircle className="w-24 h-24 text-green-600 mx-auto mb-6" />
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Photo Sent Successfully!</h1>
          <p className="text-gray-700 mb-6 text-lg">
            Your product photo has been sent to the desktop. The AI is now generating the listing with DALL-E images.
          </p>
          {preview && (
            <img
              src={preview}
              alt="Uploaded product"
              className="w-full rounded-lg shadow-lg mb-6"
            />
          )}
          <button
            onClick={retakePhoto}
            className="w-full px-6 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-semibold text-lg flex items-center justify-center gap-2"
          >
            <RotateCw className="w-6 h-6" />
            Take Another Photo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      <div className="bg-gray-800 p-4 flex items-center justify-between">
        <button
          onClick={goBack}
          className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-6 h-6 text-white" />
        </button>
        <h1 className="text-xl font-bold text-white">Product Photo</h1>
        <div className="w-10"></div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-4">
        {!cameraActive && !preview && (
          <div className="text-center">
            <Camera className="w-24 h-24 text-white mx-auto mb-6" />
            <h2 className="text-2xl font-bold text-white mb-4">Take a Product Photo</h2>
            <p className="text-gray-300 mb-8 text-lg">
              Take a clear photo of your product to generate AI listing
            </p>
            <button
              onClick={startCamera}
              className="px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-semibold text-lg flex items-center gap-3 mx-auto"
            >
              <Camera className="w-6 h-6" />
              Start Camera
            </button>
          </div>
        )}

        {cameraActive && !preview && (
          <div className="w-full max-w-2xl">
            <div className="relative bg-black rounded-lg overflow-hidden mb-4">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full h-auto"
              />
            </div>
            <button
              onClick={capturePhoto}
              disabled={capturing}
              className="w-full px-8 py-4 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-semibold text-lg flex items-center justify-center gap-3 disabled:opacity-50"
            >
              <Camera className="w-6 h-6" />
              {capturing ? 'Capturing...' : 'Capture Photo'}
            </button>
          </div>
        )}

        {preview && (
          <div className="w-full max-w-2xl">
            <div className="relative bg-black rounded-lg overflow-hidden mb-4">
              <img src={preview} alt="Product preview" className="w-full h-auto" />
            </div>
            <div className="space-y-3">
              <button
                onClick={uploadPhoto}
                disabled={uploadStatus === 'uploading'}
                className="w-full px-8 py-4 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors font-semibold text-lg flex items-center justify-center gap-3 disabled:opacity-50"
              >
                {uploadStatus === 'uploading' ? (
                  <>
                    <Loader className="w-6 h-6 animate-spin" />
                    Sending to Desktop...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-6 h-6" />
                    Send to Desktop
                  </>
                )}
              </button>
              <button
                onClick={retakePhoto}
                disabled={uploadStatus === 'uploading'}
                className="w-full px-8 py-4 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors font-semibold text-lg disabled:opacity-50"
              >
                Retake Photo
              </button>
            </div>
            {uploadStatus === 'error' && (
              <div className="mt-4 bg-red-500 text-white p-4 rounded-lg text-center">
                Failed to upload photo. Please try again.
              </div>
            )}
          </div>
        )}
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
