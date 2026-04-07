import { useState } from 'react';
import { Upload, AlertCircle, CheckCircle, Home, Eye, Download, AlertTriangle, X, Package } from 'lucide-react';
import BackgroundPDFUpload from './BackgroundPDFUpload';
import { processCSVData } from '../utils/csvParser';
import { supabase } from '../lib/supabase';
import type { WhatnotPDFItem, ExtractionResult } from '../utils/pdfParser';
import { detectDuplicatesInUpload, type DuplicateDetectionResult } from '../utils/duplicateDetector';
import { processBuyItNowItems } from '../utils/buyItNowProcessor';
import { useOrganization } from '../contexts/OrganizationContext';
import { useProgress } from '../contexts/ProgressContext';
import { useAuth } from '../contexts/AuthContext';
import { incrementUsage } from '../utils/usageTracking';
import { useOrderLimitCheck, useUsageLimits, usePDFUploadLimitCheck } from '../hooks/useUsageLimits';
import UsageLimitWarning from './UsageLimitWarning';
import UpgradePromptModal from './UpgradePromptModal';
import { mergeBatchData, type MergedBatchResult } from '../utils/batchMerger';

interface UploadOrdersProps {
  onUploadComplete: () => void;
  onBack?: () => void;
}

export default function UploadOrders({ onUploadComplete, onBack }: UploadOrdersProps) {
  const { organization, loading: orgLoading } = useOrganization();
  const { refreshProgress } = useProgress();
  const { getValidSession } = useAuth();
  const { checkLimit, checking: checkingLimit } = useOrderLimitCheck();
  const { checkLimit: checkPDFLimit, checking: checkingPDFLimit } = usePDFUploadLimitCheck();
  const { orders: orderLimit, pdf_uploads: pdfUploadLimit, refresh: refreshLimits } = useUsageLimits();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [previewData, setPreviewData] = useState<WhatnotPDFItem[] | null>(null);
  const [extractionResult, setExtractionResult] = useState<ExtractionResult | null>(null);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [duplicateResult, setDuplicateResult] = useState<DuplicateDetectionResult | null>(null);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [useBackgroundProcessing, setUseBackgroundProcessing] = useState(false);
  const [currentBatchId, setCurrentBatchId] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<MergedBatchResult | null>(null);
  const [loadingBatch, setLoadingBatch] = useState(false);

  const callClearOrdersWithRetry = async (maxRetries = 2): Promise<Response> => {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`[Clear Orders] Attempt ${attempt}/${maxRetries}`);

        const { session, error: sessionError } = await getValidSession();

        if (sessionError || !session?.access_token) {
          const errorMsg = sessionError?.message || 'No valid session available';
          console.error('[Clear Orders] Session error:', errorMsg);
          throw new Error(`Authentication failed: ${errorMsg}. Please log out and log back in.`);
        }

        console.log('[Clear Orders] Using valid session token, expires at:', new Date(session.expires_at! * 1000).toISOString());

        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/clear-all-orders`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${session.access_token}`,
              'Content-Type': 'application/json',
            },
          }
        );

        if (response.status === 401 && attempt < maxRetries) {
          console.warn(`[Clear Orders] Got 401 on attempt ${attempt}, retrying with fresh token...`);
          try {
            const errorBody = await response.clone().json();
            console.error('[Clear Orders] 401 Error details:', errorBody);
          } catch (e) {
            console.error('[Clear Orders] Could not parse 401 error response');
          }
          await new Promise(resolve => setTimeout(resolve, 1000));
          continue;
        }

        if (!response.ok) {
          const errorBody = await response.clone().json();
          console.error('[Clear Orders] Error response:', response.status, errorBody);
        }

        return response;
      } catch (error) {
        lastError = error as Error;
        console.error(`[Clear Orders] Attempt ${attempt} failed:`, error);

        if (attempt < maxRetries) {
          console.log('[Clear Orders] Waiting before retry...');
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
    }

    throw lastError || new Error('Failed to clear orders after all retries');
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate organization is loaded
    if (!organization?.id) {
      setError('Organization not loaded. Please refresh the page and try again.');
      return;
    }

    console.log('[Upload] Starting upload for organization:', organization.id, organization.name);

    setUploading(true);
    setError(null);
    setSuccess(false);
    setPreviewData(null);
    setExtractionResult(null);

    // Only accept PDF files
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a PDF file only.');
      setUploading(false);
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setError('PDF file is too large. Maximum size is 50MB.');
      setUploading(false);
      return;
    }

    if (file.type && !file.type.includes('pdf')) {
      setError('Invalid file type. Please upload a PDF file.');
      setUploading(false);
      return;
    }

    await handlePDFUpload(file);
  };

  const handleBackgroundComplete = (uploadId: string, result: any, batchId?: string) => {
    console.log('[Upload] Background processing complete:', uploadId);
    console.log('[Upload] Result received:', result);
    console.log('[Upload] Batch ID:', batchId);
    console.log('[Upload] Result has items:', result?.items);
    console.log('[Upload] Items is array:', Array.isArray(result?.items));
    console.log('[Upload] Items length:', result?.items?.length);

    if (batchId) {
      console.log('[Upload] This is part of a batch, batch ID:', batchId);

      if (result?.items && Array.isArray(result.items) && result.items.length > 0) {
        const uniqueCustomers = new Set(result.items.map((item: any) => item.username));
        console.log('[Upload] Batch part has', result.items.length, 'items,', uniqueCustomers.size, 'customers');
      } else {
        console.warn('[Upload] Batch part has no items! This part will be empty when merged.');
      }

      setCurrentBatchId(batchId);
      setUploading(false);
      return;
    }

    if (result?.items && Array.isArray(result.items) && result.items.length > 0) {
      const uniqueCustomers = new Set(result.items.map((item: any) => item.username));

      console.log('[Upload] Setting preview data with', result.items.length, 'items');
      console.log('[Upload] Unique customers:', uniqueCustomers.size);

      setPreviewData(result.items);
      setExtractionResult({
        success: true,
        items: result.items,
        errors: result.errors || [],
        warnings: result.warnings || [],
        totalOrders: uniqueCustomers.size,
        totalItems: result.items.length,
      } as any);
      setUploadId(uploadId);
      setUploading(false);

      console.log('[Upload] Preview data set successfully');
    } else {
      console.error('[Upload] No items in result or invalid format:', result);
      console.error('[Upload] Result structure:', JSON.stringify(result, null, 2));
      setError('No data extracted from PDF. Please check the file format.');
      setUploading(false);
    }
  };

  const handleBatchComplete = async (batchId: string) => {
    console.log('[Upload] Batch complete, merging data:', batchId);
    setLoadingBatch(true);
    setError(null);

    try {
      if (!organization?.id) {
        throw new Error('Organization not loaded');
      }

      const merged = await mergeBatchData(batchId, organization.id);
      console.log('[Upload] Batch merged successfully:', merged);

      setBatchResult(merged);
      setPreviewData(merged.items);
      setExtractionResult({
        success: merged.success,
        items: merged.items,
        errors: merged.errors,
        warnings: merged.warnings,
        totalOrders: merged.totalOrders,
        totalItems: merged.totalItems,
      } as any);
      setCurrentBatchId(batchId);
      setLoadingBatch(false);

      console.log('[Upload] Batch preview ready');
    } catch (err) {
      console.error('[Upload] Batch merge error:', err);
      const errorMsg = err instanceof Error ? err.message : 'Failed to merge batch data';
      setError(errorMsg);
      setLoadingBatch(false);
    }
  };

  const handleBackgroundError = (error: string) => {
    console.error('[Upload] Background processing error:', error);
    setError(error);
    setUploading(false);
  };

  const handlePDFUpload = async (file: File) => {
    if (useBackgroundProcessing) {
      console.log('[Upload] Using background processing mode');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('pdf', file);
      formData.append('previewOnly', 'true');

      // Get a fresh, valid session with error handling
      const { session, error: sessionError } = await getValidSession();

      if (sessionError || !session) {
        console.error('[PDF Upload] Session error:', sessionError);
        throw new Error('Authentication failed. Please log out and log back in to continue.');
      }

      const token = session.access_token;
      const endpoint = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/extract-whatnot-pdf`;

      console.log('[PDF Upload] Uploading to:', endpoint);
      console.log('[PDF Upload] File size:', file.size, 'bytes');
      console.log('[PDF Upload] Auth token present:', !!token);
      console.log('[PDF Upload] Token expires at:', new Date(session.expires_at! * 1000).toISOString());

      let response;
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000);

        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
          },
          body: formData,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
      } catch (fetchErr) {
        console.error('[PDF Upload] Fetch error:', fetchErr);

        if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
          throw new Error('Upload timed out after 60 seconds. Please try a smaller PDF or check your internet connection.');
        }

        if (fetchErr instanceof Error && (fetchErr.message.includes('fetch') || fetchErr.message.includes('network'))) {
          throw new Error('Network error: Unable to reach the server. Please check your internet connection and try again.');
        }

        throw new Error(`Network error: ${fetchErr instanceof Error ? fetchErr.message : 'Failed to reach server'}`);
      }

      console.log('[PDF Upload] Response status:', response.status, response.statusText);

      let result;
      let responseText = '';
      try {
        responseText = await response.text();

        if (!responseText) {
          throw new Error(`Server returned empty response with status ${response.status}`);
        }

        result = JSON.parse(responseText);
      } catch (parseErr) {
        console.error('[PDF Upload] Failed to parse response:', parseErr);
        console.error('[PDF Upload] Response status:', response.status);
        console.error('[PDF Upload] Response text:', responseText.substring(0, 500));

        if (!response.ok) {
          if (response.status === 401) {
            throw new Error('Authentication failed: Your session has expired. Please log out and log back in, then try uploading again.');
          } else if (response.status === 403) {
            throw new Error('Permission denied: Your account does not have permission to upload PDFs. Please contact support.');
          } else if (response.status === 500) {
            throw new Error('Server error: The PDF extraction service encountered an error. Please try again or contact support.');
          } else if (response.status === 413) {
            throw new Error('PDF file is too large for processing. Maximum size is 50MB. Please try a smaller file.');
          }
        }

        throw new Error(`Server error (${response.status}): ${responseText.substring(0, 200) || response.statusText}`);
      }

      if (!response.ok) {
        const errorMsg = result.error || result.message || `Upload failed with status ${response.status}`;
        console.error('[PDF Upload] Server error:', errorMsg);
        console.error('[PDF Upload] Full response:', result);
        throw new Error(errorMsg);
      }

      console.log('[PDF Upload] Extraction successful:', {
        orders: result.result?.totalOrders,
        items: result.result?.totalItems,
      });

      if (!result.result || !result.result.items) {
        throw new Error('Invalid response structure: missing extraction results');
      }

      if (result.result.totalOrders === 0 && result.result.totalItems === 0) {
        setError('No order data found in PDF. The PDF format may not be supported. Please check that this is a Whatnot shipping label PDF.');
        setUploading(false);
        return;
      }

      console.log('[PDF Upload] Extracted items from PDF:', result.result.items.length);
      console.log('[PDF Upload] Processing buy-it-now items with sequential BIN codes...');

      const processedItems = await processBuyItNowItems(result.result.items, organization.id);

      console.log('[PDF Upload] Processed items count:', processedItems.length);
      console.log('[PDF Upload] Setting preview data for', processedItems.length, 'items');

      setUploadId(result.uploadId);
      setExtractionResult(result.result);
      setPreviewData(processedItems);

      const duplicates = detectDuplicatesInUpload(processedItems);
      setDuplicateResult(duplicates);

      setUploading(false);
    } catch (err) {
      console.error('[PDF Upload] Error:', err instanceof Error ? err.message : 'Unknown error');
      console.error('[PDF Upload] Full error object:', err);

      let errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';

      if (errorMessage.includes('Failed to fetch') || errorMessage.includes('NetworkError')) {
        errorMessage = 'Connection failed. This could be due to:\n\n' +
          '• Network connectivity issues\n' +
          '• Browser blocking the request\n' +
          '• Supabase Edge Function not responding\n\n' +
          'Please check your internet connection and try again. If the problem persists, contact support.';
      }

      setError(errorMessage);
      setUploading(false);
    }
  };

  const createPendingBarcodeLabels = async (items: WhatnotPDFItem[], batchId: string) => {
    if (!organization?.id) return;

    const buyItNowItems = items.filter(item => item.item_type === 'buy_it_now' && item.generated_code);

    if (buyItNowItems.length === 0) return;

    const labelsToInsert = buyItNowItems.map(item => ({
      barcode_code: item.item_number,
      product_description: item.item_number,
      customer_name: item.username,
      customer_initials: item.customer_initials || 'XX',
      upload_batch_id: batchId,
      printed: false,
      org_id: organization.id
    }));

    const { error } = await supabase
      .from('pending_barcode_labels')
      .insert(labelsToInsert);

    if (error) {
      console.error('Failed to create pending barcode labels:', error);
    } else {
      console.log(`Created ${labelsToInsert.length} pending barcode labels`);
    }
  };

  const confirmAndImportPDF = async () => {
    if (!previewData) {
      setError('No preview data available');
      return;
    }

    setUploading(true);
    setError(null);

    try {
      // WORKAROUND: Skip pre-import clear if it fails (imports will still work)
      // The database will handle duplicates and the import will overwrite old data
      console.log('[Import] Attempting to clear database before import...');
      try {
        const preClearResponse = await callClearOrdersWithRetry();

        if (!preClearResponse.ok) {
          console.warn('[Import] Clear failed, continuing with import anyway (data will be merged)');
        } else {
          console.log('[Import] Pre-import clear complete, waiting for consistency...');
          await new Promise(resolve => setTimeout(resolve, 3000));
        }
      } catch (clearError) {
        console.warn('[Import] Clear operation failed, continuing with import:', clearError);
        // Continue with import - it will still work
      }

      if (uploadId && organization?.id) {
        await supabase
          .from('pdf_uploads')
          .update({ status: 'completed' })
          .eq('id', uploadId)
          .eq('org_id', organization.id);
      }

      const orderCount = await processAndImportOrders(previewData);

      const batchId = uploadId || crypto.randomUUID();
      await createPendingBarcodeLabels(previewData, batchId);

      if (organization?.id) {
        await incrementUsage(organization.id, 'orders_scanned', orderCount);
        await incrementUsage(organization.id, 'pdf_uploads', 1);
      }

      setSuccess(true);
      await refreshLimits();
      await refreshProgress();
      setTimeout(() => {
        onUploadComplete();
      }, 1500);
    } catch (err) {
      console.error('Import error:', err);
      setError(err instanceof Error ? err.message : 'Failed to import orders');
    } finally {
      setUploading(false);
    }
  };

  const verifyDatabaseClear = async (maxRetries = 5): Promise<boolean> => {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      console.log(`[Verify] Checking database clear, attempt ${attempt}/${maxRetries}`);

      const { count: ordersCount, error: ordersError } = await supabase
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', organization?.id);

      if (ordersError) {
        console.error(`[Verify] Error checking orders count:`, ordersError);
      }

      const { count: itemsCount, error: itemsError } = await supabase
        .from('items')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', organization?.id);

      if (itemsError) {
        console.error(`[Verify] Error checking items count:`, itemsError);
      }

      console.log(`[Verify] Attempt ${attempt}: Orders=${ordersCount || 0}, Items=${itemsCount || 0}`);

      // Also verify no customer numbers exist
      const { data: existingCustomerNumbers, error: customerError } = await supabase
        .from('orders')
        .select('customer_number')
        .eq('org_id', organization?.id)
        .limit(10);

      if (customerError) {
        console.error(`[Verify] Error checking customer numbers:`, customerError);
      }

      if (existingCustomerNumbers && existingCustomerNumbers.length > 0) {
        console.warn(`[Verify] Found ${existingCustomerNumbers.length} orders with customer numbers:`, existingCustomerNumbers.map(o => o.customer_number));
      }

      if ((ordersCount || 0) === 0 && (itemsCount || 0) === 0) {
        console.log('[Verify] Database confirmed clear!');
        // Add extra safety delay for database consistency
        const safetyDelay = 2000;
        console.log(`[Verify] Waiting additional ${safetyDelay}ms for database consistency...`);
        await new Promise(resolve => setTimeout(resolve, safetyDelay));
        return true;
      }

      if (attempt < maxRetries) {
        // Exponential backoff: 1s, 2s, 4s, 8s
        const delay = Math.pow(2, attempt - 1) * 1000;
        console.log(`[Verify] Data still present, waiting ${delay}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw new Error('Failed to verify database clear after multiple attempts');
  };

  const processAndImportOrders = async (items: WhatnotPDFItem[]): Promise<number> => {
    // Validate organization
    if (!organization?.id) {
      throw new Error('Organization not found. Please refresh the page.');
    }

    console.log('[Import] Processing import for organization:', organization.id, organization.name);
    console.log('[Import] Clearing existing data before import for org:', organization.id);

    // Clear with extended verification
    let clearAttempts = 0;
    const maxClearAttempts = 2;

    while (clearAttempts < maxClearAttempts) {
      clearAttempts++;
      console.log(`[Import] Clear attempt ${clearAttempts}/${maxClearAttempts}`);

      const clearResponse = await callClearOrdersWithRetry();

      if (!clearResponse.ok) {
        let errorData;
        try {
          errorData = await clearResponse.json();
        } catch {
          errorData = { error: await clearResponse.text() };
        }
        console.error('[Import] Failed to clear existing data:', errorData);
        throw new Error(`Failed to clear existing data: ${errorData.error || 'Unknown error'}`);
      }

      const clearResult = await clearResponse.json();
      console.log('[Import] Clear result:', clearResult);

      // Verify the clear was for the correct organization
      if (clearResult.organization_id !== organization.id) {
        throw new Error('Data clear mismatch: wrong organization!');
      }

      if (clearResult.itemsRemaining > 0 || clearResult.ordersRemaining > 0) {
        if (clearAttempts < maxClearAttempts) {
          console.warn('[Import] Data not fully cleared, trying again...');
          await new Promise(resolve => setTimeout(resolve, 2000));
          continue;
        }
        throw new Error('Failed to clear all existing data before import');
      }

      // Success - exit loop
      break;
    }

    // Extended wait for database replication
    console.log('[Import] Waiting 4 seconds for database replication...');
    await new Promise(resolve => setTimeout(resolve, 4000));

    // Verify database is actually clear with retries
    console.log('[Import] Verifying database is clear...');
    await verifyDatabaseClear();

    // Check for any existing customer numbers that might conflict
    console.log('[Import] Final check for conflicting customer numbers...');
    const { data: conflictCheck, error: conflictError } = await supabase
      .from('orders')
      .select('customer_number, user_id')
      .eq('org_id', organization?.id)
      .order('customer_number', { ascending: true });

    if (conflictError) {
      console.error('[Import] Error checking for conflicts:', conflictError);
    }

    if (conflictCheck && conflictCheck.length > 0) {
      console.error('[Import] CRITICAL: Found existing orders after clear verification!');
      console.error('[Import] Existing customer numbers:', conflictCheck.map(o => `${o.customer_number} (${o.user_id})`));
      throw new Error(`Database still contains ${conflictCheck.length} orders with customer numbers after clear. This indicates a database replication issue. Please wait 30 seconds and try again.`);
    }

    console.log('[Import] No conflicts detected, proceeding with import...');

    console.log('[Import] Converting PDF items to CSV rows...');
    console.log('[Import] Input items count:', items.length);

    const csvRows = items.map((item, index) => {
      const row = {
        userId: item.username,
        itemNumber: item.item_number,
        boxSize: item.box_size,
        trackingNumber: item.tracking_number,
        shippingName: item.shipping_name
      };

      console.log(`[Import] CSV Row ${index + 1}:`, {
        userId: row.userId,
        itemNumber: row.itemNumber,
        boxSize: row.boxSize,
        trackingNumber: row.trackingNumber?.substring(0, 10) + '...',
        hasShippingName: !!row.shippingName
      });

      return row;
    });

    console.log('[Import] CSV rows created:', csvRows.length);
    console.log('[Import] Calling processCSVData...');

    const processedOrders = processCSVData(csvRows);

    console.log('[Import] Received processed orders:', processedOrders.length);

    // Helper function to insert order with simplified error handling
    const insertOrderWithRetry = async (order: ProcessedOrder): Promise<any> => {
      console.log(`[Import] Inserting order for customer ${order.customerNumber}:`, {
        user_id: order.userId,
        customer_number: order.customerNumber,
        org_id: organization?.id,
        org_name: organization?.name
      });

      const orderInsertData: any = {
        user_id: order.userId,
        customer_number: order.customerNumber,
        box_size: order.boxSize,
        tray_location: order.trayLocation,
        tracking_number: order.trackingNumber,
        status: 'pending',
        org_id: organization?.id
      };

      if (order.shippingName) {
        orderInsertData.shipping_name = order.shippingName;
      }

      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .insert(orderInsertData)
        .select()
        .single();

      if (orderError) {
        // Check if this is a unique constraint violation
        if (orderError.code === '23505' || orderError.message?.includes('duplicate key')) {
          throw new Error(
            `Duplicate customer number (${order.customerNumber}) detected. ` +
            `This order already exists in your system. Please refresh and try again.`
          );
        }
        throw new Error(`Failed to create order for ${order.userId}: ${orderError.message}`);
      }

      return orderData;
    };

    try {
      // Simplified verification - database was already cleared and verified above
      console.log('[Import] Starting import verification...');
      const { count: verifyCount } = await supabase
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', organization?.id);

      if (verifyCount && verifyCount > 0) {
        throw new Error(
          `Database still contains ${verifyCount} orders. The clear operation may not have completed. ` +
          `Please wait a moment and try again.`
        );
      }

      console.log('[Import] Verification passed - database is clear');
      console.log(`[Import] Starting insert of ${processedOrders.length} orders...`);

      for (let i = 0; i < processedOrders.length; i++) {
        const order = processedOrders[i];
        console.log(`[Import] Inserting order ${i + 1}/${processedOrders.length}: User=${order.userId}, CustomerNum=${order.customerNumber}`);

        const orderData = await insertOrderWithRetry(order);

        console.log(`[Import] Order ${i + 1} created successfully, ID: ${orderData.id}`);

        const itemsToInsert = order.items.map((itemNumber: string) => {
          const matchingItem = previewData?.find(item => item.item_number === itemNumber);

          console.log(`[Import] Looking for item "${itemNumber}" in preview data, found:`, matchingItem ? 'YES' : 'NO');
          if (matchingItem) {
            console.log(`[Import] Matched item details:`, {
              item_number: matchingItem.item_number,
              item_type: matchingItem.item_type,
              generated_code: matchingItem.generated_code,
              original_description: matchingItem.original_description
            });
          }

          const baseItem: any = {
            order_id: orderData.id,
            item_number: itemNumber,
            item_name: itemNumber,
            status: 'pending',
            is_floor_item: false,
            org_id: organization?.id
          };

          // Only add optional fields if they exist to avoid schema errors
          if (matchingItem?.item_type) {
            baseItem.item_type = matchingItem.item_type;
          }
          if (matchingItem?.customer_initials) {
            baseItem.customer_initials = matchingItem.customer_initials;
          }
          if (matchingItem?.generated_code !== undefined) {
            baseItem.generated_code = matchingItem.generated_code;
          }
          if (matchingItem?.shipping_name) {
            baseItem.shipping_name = matchingItem.shipping_name;
          }

          return baseItem;
        });

        const { error: itemsError } = await supabase
          .from('items')
          .insert(itemsToInsert);

        if (itemsError) {
          console.error('[Import] Items insert error:', itemsError);
          console.error('[Import] Failed items count:', itemsToInsert.length);
          throw new Error(`Failed to add items to order: ${itemsError.message}`);
        }

        console.log(`[Import] ${itemsToInsert.length} items added to order ${i + 1}`);
      }

      console.log(`[Import] Successfully imported ${processedOrders.length} orders!`);

      // Final verification
      const { count: finalOrderCount } = await supabase
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', organization?.id);

      console.log(`[Import] Final verification: ${finalOrderCount || 0} orders in database`);

      if ((finalOrderCount || 0) !== processedOrders.length) {
        console.warn(`[Import] Warning: Expected ${processedOrders.length} orders, found ${finalOrderCount || 0}`);
      }

      return processedOrders.length;
    } catch (error) {
      console.error('[Import] Import failed, cleaning up partial data...');
      console.error('[Import] Error details:', error instanceof Error ? error.message : error);

      try {
        console.log('[Import] Calling cleanup function...');
        await callClearOrdersWithRetry();
        console.log('[Import] Cleanup completed');
      } catch (cleanupError) {
        console.error('[Import] Cleanup also failed:', cleanupError);
      }
      throw error;
    }
  };

  const downloadPreviewCSV = () => {
    if (!previewData) return;

    const header = 'username,item_number,box_size,tracking_number';
    const rows = previewData.map(item =>
      `${item.username},${item.item_number},${item.box_size},${item.tracking_number}`
    );
    const csvContent = [header, ...rows].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whatnot_orders_extracted.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const cancelPreview = () => {
    setPreviewData(null);
    setExtractionResult(null);
    setUploadId(null);
    setDuplicateResult(null);
  };

  const testConnection = async () => {
    setTestingConnection(true);
    setError(null);

    try {
      const endpoint = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/extract-whatnot-pdf`;
      console.log('[Connection Test] Testing endpoint:', endpoint);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(endpoint, {
        method: 'OPTIONS',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      console.log('[Connection Test] Response:', response.status);

      if (response.ok || response.status === 405 || response.status === 401) {
        setError('✓ Connection successful! The server is reachable. If uploads still fail, try:\n\n' +
          '• Clearing browser cache and cookies\n' +
          '• Disabling browser extensions\n' +
          '• Using an incognito/private window\n' +
          '• Checking if a firewall or VPN is blocking the request');
      } else {
        setError(`Connection test returned status ${response.status}. The server may be experiencing issues.`);
      }
    } catch (err) {
      console.error('[Connection Test] Error:', err);
      setError('✗ Connection test failed. This indicates:\n\n' +
        '• Your internet connection may be down\n' +
        '• The Supabase service may be unavailable\n' +
        '• A firewall or proxy is blocking the connection\n' +
        '• Your browser may be blocking the request\n\n' +
        'Error: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setTestingConnection(false);
    }
  };

  // Show loading state while organization is loading
  if (orgLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-6">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your account...</p>
        </div>
      </div>
    );
  }

  // Show error if no organization
  if (!organization) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-6">
        <div className="max-w-xl w-full bg-white rounded-2xl shadow-2xl p-8">
          <div className="text-center">
            <AlertCircle className="w-16 h-16 text-red-600 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Organization Not Found</h2>
            <p className="text-gray-600 mb-4">
              You don't have an active organization. Please contact support or try logging out and back in.
            </p>
            {onBack && (
              <button
                onClick={onBack}
                className="px-6 py-2 bg-slate-600 hover:bg-slate-700 text-white rounded-lg transition-colors font-semibold"
              >
                Return to Dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-6">
      <div className="max-w-xl w-full bg-white rounded-2xl shadow-2xl p-8">
        {onBack && (
          <div className="flex justify-end mb-4">
            <button
              onClick={onBack}
              className="flex items-center gap-2 px-4 py-2 bg-slate-600 hover:bg-slate-700 text-white rounded-lg transition-colors font-semibold"
            >
              <Home className="w-5 h-5" />
              Return to Dashboard
            </button>
          </div>
        )}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-32 w-auto" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Whatnot Scanning System
          </h1>
          <p className="text-gray-600">
            Upload your Whatnot PDF to begin sorting and packing
          </p>
          <div className="mt-3 text-sm text-gray-500 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
            <span className="font-semibold text-blue-900">Account:</span> {organization.name}
          </div>
        </div>

        {orderLimit && orderLimit.warning_level !== 'ok' && orderLimit.warning_level !== 'none' && (
          <div className="mb-6">
            <UsageLimitWarning
              limit={orderLimit}
              limitType="orders"
              onUpgrade={() => window.location.href = '/subscription'}
            />
          </div>
        )}

        <div className="space-y-6">
          {!previewData ? (
            <>
              <div className="mb-4 flex items-center justify-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useBackgroundProcessing}
                    onChange={(e) => setUseBackgroundProcessing(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <span className="text-sm font-medium text-blue-900">
                    Enable background processing for large PDFs (1000+ pages)
                  </span>
                </label>
              </div>

              {useBackgroundProcessing ? (
                <BackgroundPDFUpload
                  onComplete={handleBackgroundComplete}
                  onError={handleBackgroundError}
                  onBatchComplete={handleBatchComplete}
                />
              ) : (
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-blue-500 transition-colors">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handleFileUpload}
                    disabled={uploading}
                    className="hidden"
                    id="file-upload"
                  />
                  <label
                    htmlFor="file-upload"
                    className="cursor-pointer flex flex-col items-center"
                  >
                    <Upload className={`w-12 h-12 mb-4 ${uploading ? 'text-gray-400' : 'text-blue-500'}`} />
                    <span className="text-lg font-semibold text-gray-700 mb-2">
                      {uploading ? 'Processing...' : 'Choose PDF File'}
                    </span>
                    <span className="text-sm text-gray-500">
                      Whatnot Packing Slip PDF Only
                    </span>
                    <span className="text-xs text-gray-400 mt-2">
                      Standard processing (up to 500 pages)
                    </span>
                  </label>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              {console.log('[Upload UI] Rendering preview screen with data:', previewData?.length, 'items')}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                <div className="flex items-start gap-3 mb-4">
                  <Eye className="w-6 h-6 text-blue-600 flex-shrink-0 mt-1" />
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-blue-900 mb-2">
                      {batchResult ? 'Preview Merged Batch Data' : 'Preview Extracted Data'}
                    </h3>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-blue-700 font-medium">Total Orders:</span>
                        <span className="ml-2 text-blue-900">{extractionResult?.totalOrders || 0}</span>
                      </div>
                      <div>
                        <span className="text-blue-700 font-medium">Total Items:</span>
                        <span className="ml-2 text-blue-900">{extractionResult?.totalItems || 0}</span>
                      </div>
                    </div>
                    {batchResult && (
                      <div className="mt-4 pt-4 border-t border-blue-200">
                        <div className="flex items-center gap-2 mb-2">
                          <Package className="w-4 h-4 text-blue-600" />
                          <span className="text-sm font-medium text-blue-900">Batch Information</span>
                        </div>
                        <div className="space-y-2 text-sm">
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <span className="text-blue-700 font-medium">Total Parts:</span>
                              <span className="ml-2 text-blue-900">{batchResult.parts.length}</span>
                            </div>
                            {batchResult.duplicates.length > 0 && (
                              <div>
                                <span className="text-blue-700 font-medium">Duplicates Removed:</span>
                                <span className="ml-2 text-blue-900">{batchResult.duplicates.length}</span>
                              </div>
                            )}
                          </div>
                          <details className="mt-2">
                            <summary className="cursor-pointer text-blue-700 hover:text-blue-800 font-medium">
                              View Parts ({batchResult.parts.length})
                            </summary>
                            <div className="mt-2 space-y-1 pl-4">
                              {batchResult.parts.map((part) => (
                                <div key={part.sequence} className="text-xs text-blue-800">
                                  Part {part.sequence}: {part.filename} ({part.orders} orders, {part.items} items)
                                </div>
                              ))}
                            </div>
                          </details>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {extractionResult && (extractionResult.warnings.length > 0 || extractionResult.errors.length > 0) && (
                  <div className="mb-4 space-y-2">
                    {extractionResult.errors.map((err, i) => (
                      <div key={`error-${i}`} className="text-sm text-red-700 bg-red-50 p-2 rounded">
                        {err}
                      </div>
                    ))}
                    {extractionResult.warnings.map((warn, i) => (
                      <div key={`warn-${i}`} className="text-sm text-yellow-700 bg-yellow-50 p-2 rounded">
                        {warn}
                      </div>
                    ))}
                  </div>
                )}

                {duplicateResult && duplicateResult.hasDuplicates && (
                  <div className="mb-4 bg-amber-50 border border-amber-300 rounded-lg p-4">
                    <div className="flex items-start gap-3 mb-3">
                      <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <h4 className="font-semibold text-amber-900 mb-1">
                          Duplicate Items Detected ({duplicateResult.totalDuplicates})
                        </h4>
                        <p className="text-sm text-amber-700 mb-2">
                          The same item appears in multiple orders. You can still import and resolve this manually.
                        </p>
                      </div>
                    </div>
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {duplicateResult.duplicates.map((dup, i) => (
                        <div key={i} className="text-sm bg-white border border-amber-200 rounded p-2">
                          <span className="font-semibold text-amber-900">{dup.itemNumber}</span>
                          <span className="text-amber-700"> found in orders for: </span>
                          <span className="font-medium text-amber-900">{dup.userIds.join(', ')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="max-h-64 overflow-y-auto bg-white rounded border border-blue-200 mb-4">
                  {!previewData || previewData.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">
                      <p className="text-lg mb-2">No preview data available</p>
                      <p className="text-sm">Check browser console for errors</p>
                    </div>
                  ) : (
                    <table className="w-full text-sm">
                      <thead className="bg-blue-100 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left text-blue-900 font-semibold">Type</th>
                          <th className="px-3 py-2 text-left text-blue-900 font-semibold">Username</th>
                          <th className="px-3 py-2 text-left text-blue-900 font-semibold">Item Code</th>
                          <th className="px-3 py-2 text-left text-blue-900 font-semibold">Box Size</th>
                          <th className="px-3 py-2 text-left text-blue-900 font-semibold">Tracking Number</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewData.slice(0, 50).map((item, i) => (
                        <tr key={i} className="border-b border-blue-100">
                          <td className="px-3 py-2">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              item.item_type === 'auction'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}>
                              {item.item_type === 'auction' ? 'Auction' : 'Buy Now'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-900">
                            {item.username}
                            {item.customer_initials && (
                              <span className="ml-1 text-xs text-gray-500">({item.customer_initials})</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-gray-900 font-mono text-xs">{item.item_number}</td>
                          <td className="px-3 py-2 text-gray-900">{item.box_size}</td>
                          <td className="px-3 py-2 text-gray-900 font-mono text-xs">{item.tracking_number || '-'}</td>
                        </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {previewData && previewData.length > 50 && (
                    <div className="p-2 text-center text-sm text-gray-700 bg-gray-50">
                      Showing first 50 of {previewData.length} items
                    </div>
                  )}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={confirmAndImportPDF}
                    disabled={uploading}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-green-600 hover:bg-green-700 text-gray-900 rounded-lg transition-colors font-semibold disabled:opacity-50"
                  >
                    <CheckCircle className="w-5 h-5" />
                    {uploading ? 'Importing...' : 'Confirm & Import'}
                  </button>
                  <button
                    onClick={downloadPreviewCSV}
                    className="px-4 py-3 bg-blue-600 hover:bg-blue-700 text-gray-900 rounded-lg transition-colors font-semibold flex items-center gap-2"
                  >
                    <Download className="w-5 h-5" />
                    Download CSV
                  </button>
                  <button
                    onClick={cancelPreview}
                    disabled={uploading}
                    className="px-4 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors font-semibold disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-red-900">Upload Failed</p>
                  <p className="text-sm text-red-700 mt-1 whitespace-pre-line">{error}</p>

                  <div className="mt-3 flex gap-2 flex-wrap">
                    {error.includes('Network error') || error.includes('Connection failed') ? (
                      <button
                        onClick={testConnection}
                        disabled={testingConnection}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {testingConnection ? 'Testing Connection...' : 'Test Connection'}
                      </button>
                    ) : null}
                    <button
                      onClick={() => {
                        setError(null);
                        setPreviewData(null);
                        setExtractionResult(null);
                      }}
                      className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg text-sm font-medium"
                    >
                      Try Again
                    </button>
                    {onBack && (
                      <button
                        onClick={onBack}
                        className="px-4 py-2 bg-slate-600 hover:bg-slate-700 text-white rounded-lg text-sm font-medium flex items-center gap-2"
                      >
                        <Home className="w-4 h-4" />
                        Return to Dashboard
                      </button>
                    )}
                  </div>

                  <details className="mt-3">
                    <summary className="text-xs text-red-600 cursor-pointer hover:text-red-800 font-medium">
                      Troubleshooting Tips
                    </summary>
                    <div className="mt-2 text-xs text-red-700 space-y-1 pl-4">
                      <p>• Check the browser console (F12) for detailed error logs</p>
                      <p>• Ensure the PDF is a text-based Whatnot packing slip (not scanned/image)</p>
                      <p>• Verify the file size is under 50MB</p>
                      <p>• Verify the PDF is a Whatnot packing slip with order details</p>
                      <p>• Clear browser cache and try in incognito mode</p>
                      <p>• Disable browser extensions that might block requests</p>
                      <p>• Contact support if the issue persists</p>
                    </div>
                  </details>
                </div>
              </div>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
              <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-green-900">Upload Successful</p>
                <p className="text-sm text-green-700">Orders loaded and ready to scan</p>
              </div>
            </div>
          )}

          {!previewData && (
            <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600">
              <p className="font-semibold mb-2">Supported Format:</p>
              <div>
                <p className="font-medium text-gray-700">PDF File:</p>
                <ul className="space-y-1 ml-4 mt-1">
                  <li>• Whatnot Packing Slip PDF</li>
                  <li>• Automatically extracts all customer orders</li>
                  <li>• Preview before importing</li>
                  <li>• Must be text-based (not scanned image)</li>
                  <li>• Maximum file size: 50MB</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      {showUpgradePrompt && orderLimit && (
        <UpgradePromptModal
          isOpen={showUpgradePrompt}
          onClose={() => setShowUpgradePrompt(false)}
          limit={orderLimit}
          limitType="orders"
          onUpgrade={() => {
            setShowUpgradePrompt(false);
            window.location.href = '/subscription';
          }}
        />
      )}
    </div>
  );
}
