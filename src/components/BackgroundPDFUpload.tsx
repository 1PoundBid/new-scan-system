import { useState, useEffect, useRef } from 'react';
import { Upload, Loader2, CheckCircle, AlertCircle, Clock, Package, Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';
import { generateBatchName } from '../utils/batchMerger';

interface BackgroundPDFUploadProps {
  onComplete: (uploadId: string, result: any, batchId?: string) => void;
  onError: (error: string) => void;
  onBatchComplete?: (batchId: string) => void;
}

interface UploadStatus {
  id: string;
  status: string;
  processing_stage: string;
  progress_percentage: number;
  pages_processed: number;
  total_pages: number;
  estimated_time_remaining: number | null;
  error_details: any;
  storage_path?: string;
  created_at?: string;
  org_id?: string;
  batch_id?: string;
}

export default function BackgroundPDFUpload({ onComplete, onError, onBatchComplete }: BackgroundPDFUploadProps) {
  const { getValidSession } = useAuth();
  const { organization } = useOrganization();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [multiPartMode, setMultiPartMode] = useState(false);
  const [currentBatchId, setCurrentBatchId] = useState<string | null>(null);
  const [batchName, setBatchName] = useState<string>('');
  const [batchParts, setBatchParts] = useState<any[]>([]);
  const subscriptionRef = useRef<any>(null);

  // Load batch state from localStorage on mount
  useEffect(() => {
    const savedBatchState = localStorage.getItem('pdf_batch_state');
    if (savedBatchState) {
      try {
        const parsed = JSON.parse(savedBatchState);
        console.log('[Background Upload] Restored batch state from localStorage:', parsed);
        setCurrentBatchId(parsed.batchId);
        setBatchName(parsed.batchName);
        setBatchParts(parsed.parts || []);
        setMultiPartMode(true);
      } catch (err) {
        console.error('[Background Upload] Failed to restore batch state:', err);
        localStorage.removeItem('pdf_batch_state');
      }
    }
  }, []);

  // Save batch state to localStorage whenever it changes
  useEffect(() => {
    if (currentBatchId && batchParts.length > 0) {
      const batchState = {
        batchId: currentBatchId,
        batchName: batchName,
        parts: batchParts,
      };
      console.log('[Background Upload] Saving batch state to localStorage:', batchState);
      localStorage.setItem('pdf_batch_state', JSON.stringify(batchState));
    }
  }, [currentBatchId, batchName, batchParts]);

  useEffect(() => {
    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
      }
    };
  }, []);

  const formatTimeRemaining = (seconds: number | null): string => {
    if (!seconds || seconds < 0) return 'Calculating...';
    if (seconds < 60) return `${Math.round(seconds)} seconds`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.round(seconds % 60);
    return `${minutes}m ${remainingSeconds}s`;
  };

  const getStageLabel = (stage: string): string => {
    const labels: Record<string, string> = {
      'uploading': 'Uploading PDF...',
      'queued': 'Queued for processing...',
      'extracting': 'Extracting text from pages...',
      'parsing': 'Parsing customer orders...',
      'saving': 'Saving to database...',
      'complete': 'Complete!',
      'failed': 'Processing failed',
      'cancelled': 'Cancelled',
    };
    return labels[stage] || stage;
  };

  const checkStatus = async (uploadId: string) => {
    if (!organization?.id) {
      console.error('[Background Upload] No organization ID available');
      return;
    }

    const { data, error } = await supabase
      .from('pdf_uploads')
      .select('*')
      .eq('id', uploadId)
      .eq('org_id', organization.id)
      .maybeSingle();

    if (error || !data) {
      console.error('[Background Upload] Error checking status:', error);
      return;
    }

    console.log('[Background Upload] Status check:', data);
    setUploadStatus(data as UploadStatus);

    if (data.status === 'completed' || data.processing_stage === 'completed' || data.processing_stage === 'complete') {
      console.log('[Background Upload] Processing complete!');
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
      }

      if (data.raw_data) {
        console.log('[Background Upload] Raw data available:', data.raw_data);
        onComplete(uploadId, data.raw_data, data.batch_id || undefined);
      } else {
        console.error('[Background Upload] No raw_data in response');
        onError('No extraction data found. Please try again.');
      }
    } else if (data.status === 'failed') {
      console.error('[Background Upload] Processing failed:', data.error_details);
      const errorMsg = data.error_details?.message || 'PDF processing failed';
      setError(errorMsg);
      onError(errorMsg);
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
      }
    }
  };

  const subscribeToProgress = (uploadId: string) => {
    console.log('[Background Upload] Subscribing to progress for upload:', uploadId);

    const pollInterval = setInterval(() => {
      console.log('[Background Upload] Polling status...');
      checkStatus(uploadId);
    }, 3000);

    const channel = supabase
      .channel(`pdf-upload-${uploadId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'pdf_uploads',
          filter: `id=eq.${uploadId}`,
        },
        (payload) => {
          console.log('[Background Upload] Progress update:', payload.new);
          const newStatus = payload.new as UploadStatus;

          if (newStatus.org_id && newStatus.org_id !== organization?.id) {
            console.warn('[Background Upload] Received update for different organization, ignoring');
            return;
          }

          setUploadStatus(newStatus);

          if (newStatus.status === 'completed' || newStatus.processing_stage === 'completed' || newStatus.processing_stage === 'complete') {
            console.log('[Background Upload] Processing complete via realtime!');
            clearInterval(pollInterval);
            if (subscriptionRef.current) {
              subscriptionRef.current.unsubscribe();
            }

            supabase
              .from('pdf_uploads')
              .select('raw_data')
              .eq('id', uploadId)
              .eq('org_id', organization?.id)
              .maybeSingle()
              .then(({ data, error }) => {
                if (error) {
                  console.error('[Background Upload] Error fetching results:', error);
                  onError('Failed to fetch extraction results');
                } else if (data?.raw_data) {
                  console.log('[Background Upload] Raw data fetched:', data.raw_data);
                  onComplete(uploadId, data.raw_data, newStatus.batch_id || undefined);
                } else {
                  console.error('[Background Upload] No raw_data in response:', data);
                  onError('No extraction data found. Please try again.');
                }
              })
              .catch((err) => {
                console.error('[Background Upload] Exception fetching results:', err);
                onError('Failed to load extraction results');
              });
          } else if (newStatus.status === 'failed') {
            console.error('[Background Upload] Processing failed:', newStatus.error_details);
            const errorMsg = newStatus.error_details?.message || 'PDF processing failed';
            setError(errorMsg);
            onError(errorMsg);
            clearInterval(pollInterval);
            if (subscriptionRef.current) {
              subscriptionRef.current.unsubscribe();
            }
          }
        }
      )
      .subscribe((status) => {
        console.log('[Background Upload] Subscription status:', status);
      });

    subscriptionRef.current = channel;
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a PDF file only.');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setError('PDF file is too large. Maximum size is 50MB.');
      return;
    }

    setSelectedFile(file);
    setError(null);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    if (!organization?.id) {
      setError('Organization not loaded. Please refresh the page and try again.');
      return;
    }

    setUploading(true);
    setError(null);
    setUploadStatus(null);

    try {
      const { session, error: sessionError } = await getValidSession();

      if (sessionError || !session) {
        throw new Error('Authentication failed. Please log out and log back in.');
      }

      let batchIdToUse = currentBatchId;
      let batchNameToUse = batchName;
      let sequenceNumber = 1;

      if (multiPartMode) {
        if (!currentBatchId) {
          batchIdToUse = crypto.randomUUID();
          batchNameToUse = batchName || generateBatchName();
          setCurrentBatchId(batchIdToUse);
          setBatchName(batchNameToUse);
          console.log('[Background Upload] Created new batch:', batchIdToUse, batchNameToUse);
        } else {
          sequenceNumber = batchParts.length + 1;
          console.log('[Background Upload] Adding part', sequenceNumber, 'to batch:', batchIdToUse);
        }
      }

      const formData = new FormData();
      formData.append('pdf', selectedFile);
      if (batchIdToUse) {
        formData.append('batchId', batchIdToUse);
        formData.append('batchSequence', sequenceNumber.toString());
        formData.append('batchName', batchNameToUse);
      }

      console.log('[Background Upload] Uploading PDF to storage...');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/upload-large-pdf`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: formData,
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Upload failed with status ${response.status}`);
      }

      const result = await response.json();
      console.log('[Background Upload] Upload initiated:', result);

      const uploadId = result.uploadId;

      setUploadStatus({
        id: uploadId,
        status: 'queued',
        processing_stage: 'queued',
        progress_percentage: 0,
        pages_processed: 0,
        total_pages: 0,
        estimated_time_remaining: null,
        error_details: null,
        storage_path: result.storagePath,
        created_at: new Date().toISOString(),
      });

      if (multiPartMode && batchIdToUse) {
        const newPart = {
          id: uploadId,
          filename: selectedFile.name,
          sequence: sequenceNumber,
          status: 'processing',
        };
        console.log('[Background Upload] Adding part to batch state:', newPart);
        console.log('[Background Upload] Current batch parts before adding:', batchParts);
        setBatchParts([...batchParts, newPart]);
        console.log('[Background Upload] Batch parts after adding (state will update async):', [...batchParts, newPart]);
      }

      subscribeToProgress(uploadId);

      console.log('[Background Upload] Triggering background processing...');

      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/process-pdf-background`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${anonKey}`,
          },
          body: JSON.stringify({
            uploadId: uploadId,
            storagePath: result.storagePath,
            orgId: organization?.id,
          }),
        }
      ).then(async (response) => {
        if (!response.ok) {
          const errorText = await response.text();
          console.error('[Background Upload] Background processing failed:', {
            status: response.status,
            statusText: response.statusText,
            error: errorText,
          });
        } else {
          console.log('[Background Upload] Background processing triggered successfully');
        }
      }).catch(err => {
        console.error('[Background Upload] Background trigger error:', err);
      });

    } catch (err) {
      console.error('[Background Upload] Error:', err);
      const errorMsg = err instanceof Error ? err.message : 'Upload failed';
      setError(errorMsg);
      onError(errorMsg);
      setUploading(false);
    }
  };

  const handleRetry = async () => {
    if (!uploadStatus) return;

    try {
      const { session, error: sessionError } = await getValidSession();
      if (sessionError || !session) {
        throw new Error('Authentication failed. Please log out and log back in.');
      }

      console.log('[Background Upload] Retrying upload:', uploadStatus.id);

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/process-pdf-background`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            uploadId: uploadStatus.id,
            storagePath: uploadStatus.storage_path,
            orgId: organization?.id,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to retry processing');
      }

      setError(null);
      setUploadStatus({
        ...uploadStatus,
        processing_stage: 'extracting',
        status: 'processing',
      });

      console.log('[Background Upload] Retry triggered successfully');
    } catch (err) {
      console.error('[Background Upload] Retry error:', err);
      const errorMsg = err instanceof Error ? err.message : 'Retry failed';
      setError(errorMsg);
    }
  };

  const isProcessing = uploadStatus &&
    ['queued', 'extracting', 'parsing', 'saving'].includes(uploadStatus.processing_stage);

  const isStuck = uploadStatus &&
    uploadStatus.processing_stage === 'queued' &&
    uploadStatus.created_at &&
    (Date.now() - new Date(uploadStatus.created_at).getTime()) > 30000;

  const handleFinishBatch = () => {
    if (currentBatchId && onBatchComplete) {
      console.log('[Background Upload] Finishing batch and clearing localStorage');
      localStorage.removeItem('pdf_batch_state');
      onBatchComplete(currentBatchId);
    }
  };

  const handleUploadAnother = () => {
    setSelectedFile(null);
    setUploadStatus(null);
    setError(null);
  };

  return (
    <div className="space-y-6">
      {/* Multi-part mode controls - always visible */}
      <div className="flex items-center justify-between mb-4">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={multiPartMode}
            onChange={(e) => {
              setMultiPartMode(e.target.checked);
              if (!e.target.checked) {
                console.log('[Background Upload] Multi-part mode disabled, clearing batch state');
                setCurrentBatchId(null);
                setBatchName('');
                setBatchParts([]);
                localStorage.removeItem('pdf_batch_state');
              }
            }}
            className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
            disabled={uploading || uploadStatus !== null}
          />
          <span className="text-sm font-medium text-gray-700">Multi-Part Upload Mode</span>
          <Package className="w-4 h-4 text-gray-400" />
        </label>

        {multiPartMode && currentBatchId && batchParts.length > 0 && (
          <button
            onClick={() => {
              if (confirm('Clear the current batch and start fresh? This will not delete uploaded files.')) {
                console.log('[Background Upload] Clearing batch state');
                setCurrentBatchId(null);
                setBatchName('');
                setBatchParts([]);
                localStorage.removeItem('pdf_batch_state');
                setSelectedFile(null);
                setUploadStatus(null);
                setError(null);
              }
            }}
            className="text-xs text-red-600 hover:text-red-800 font-medium px-3 py-1 rounded border border-red-300 hover:border-red-500 bg-white"
          >
            Clear Batch
          </button>
        )}
      </div>

      {multiPartMode && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
          <p className="text-sm text-blue-900 mb-2">
            <strong>Multi-Part Mode:</strong> Split your large PDF into smaller files (e.g., pages 1-500, 501-1000).
            Upload each part separately and the system will combine them automatically.
          </p>
          <p className="text-xs text-blue-700 mt-1">
            💡 Tip: You can navigate away between uploads. Your batch progress is saved automatically.
          </p>
          {currentBatchId && (
            <div className="text-xs text-blue-700 mt-2 font-semibold">
              <strong>Active Batch:</strong> {batchName || currentBatchId} ({batchParts.length} part{batchParts.length !== 1 ? 's' : ''} uploaded)
            </div>
          )}
        </div>
      )}

      {/* Batch parts list - always visible when there are parts */}
      {multiPartMode && batchParts.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
          <h4 className="text-sm font-medium text-gray-900 mb-2 flex items-center gap-2">
            <Package className="w-4 h-4" />
            Uploaded Parts ({batchParts.length})
          </h4>
          <div className="space-y-2">
            {batchParts.map((part, index) => (
              <div key={part.id} className="flex items-center justify-between text-sm">
                <span className="text-gray-700">Part {part.sequence}: {part.filename}</span>
                <CheckCircle className="w-4 h-4 text-green-600" />
              </div>
            ))}
          </div>
        </div>
      )}

      {!uploadStatus && (
        <>

          <div className="border-2 border-dashed border-gray-300 rounded-lg p-8">
            <div className="text-center">
              <Upload className="mx-auto h-12 w-12 text-gray-400" />
              <div className="mt-4">
                <label className="cursor-pointer">
                  <span className="mt-2 block text-sm font-medium text-gray-900">
                    {selectedFile ? selectedFile.name : multiPartMode && batchParts.length > 0 ? `Select Part ${batchParts.length + 1}` : 'Select Whatnot PDF'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handleFileSelect}
                    className="sr-only"
                    disabled={uploading}
                  />
                  <span className="mt-1 block text-xs text-gray-500">
                    PDF files up to 50MB {multiPartMode ? '(upload multiple parts)' : '(supports 1000+ page documents)'}
                  </span>
                </label>
              </div>

              {selectedFile && !uploading && (
                <div className="mt-4 flex gap-2 justify-center">
                  <button
                    onClick={handleUpload}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {multiPartMode && batchParts.length > 0 ? `Upload Part ${batchParts.length + 1}` : 'Upload and Process'}
                  </button>
                </div>
              )}

              {multiPartMode && batchParts.length > 0 && !selectedFile && (
                <div className="mt-4 flex gap-2 justify-center">
                  <button
                    onClick={handleFinishBatch}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700"
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Finish Batch and Review
                  </button>
                </div>
              )}

              {error && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center gap-2 text-red-800">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <p className="text-sm">{error}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {uploadStatus && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">
                {isProcessing ? 'Processing PDF...' : getStageLabel(uploadStatus.processing_stage)}
              </h3>
              {isProcessing && <Loader2 className="w-5 h-5 animate-spin text-blue-600" />}
              {uploadStatus.processing_stage === 'complete' && <CheckCircle className="w-5 h-5 text-green-600" />}
              {uploadStatus.processing_stage === 'failed' && <AlertCircle className="w-5 h-5 text-red-600" />}
            </div>

            {uploadStatus.total_pages > 0 && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm text-gray-600">
                  <span>
                    Page {uploadStatus.pages_processed} of {uploadStatus.total_pages}
                  </span>
                  <span>{uploadStatus.progress_percentage}%</span>
                </div>

                <div className="w-full bg-gray-200 rounded-full h-2.5">
                  <div
                    className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                    style={{ width: `${uploadStatus.progress_percentage}%` }}
                  />
                </div>

                {uploadStatus.estimated_time_remaining !== null && isProcessing && (
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Clock className="w-4 h-4" />
                    <span>Estimated time remaining: {formatTimeRemaining(uploadStatus.estimated_time_remaining)}</span>
                  </div>
                )}
              </div>
            )}

            <div className="text-sm text-gray-600">
              <span className="font-medium">{getStageLabel(uploadStatus.processing_stage)}</span>
            </div>

            {isStuck && (
              <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-yellow-800">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <p className="text-sm">Processing appears to be stuck. Try retrying.</p>
                  </div>
                  <button
                    onClick={handleRetry}
                    className="px-3 py-1 text-sm font-medium text-yellow-900 bg-yellow-100 hover:bg-yellow-200 rounded-md transition-colors"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            {uploadStatus.processing_stage === 'complete' && (
              <div className="space-y-3">
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-sm text-green-800">
                    Processing complete! {multiPartMode ? 'Part uploaded successfully.' : 'Loading preview data...'}
                  </p>
                </div>
                {multiPartMode && (
                  <div className="flex gap-2">
                    <button
                      onClick={handleUploadAnother}
                      className="flex-1 inline-flex items-center justify-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Upload Another Part
                    </button>
                    <button
                      onClick={handleFinishBatch}
                      className="flex-1 inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700"
                    >
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Finish Batch
                    </button>
                  </div>
                )}
              </div>
            )}

            {uploadStatus.processing_stage === 'failed' && uploadStatus.error_details && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-800">
                  {uploadStatus.error_details.message || 'Processing failed'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
