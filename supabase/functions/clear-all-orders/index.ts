import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    const requestTimestamp = new Date().toISOString();
    console.log('[Clear] Request received at:', requestTimestamp);
    console.log('[Clear] Auth header present:', !!authHeader);

    if (!authHeader) {
      console.error('[Clear] Missing authorization header');
      return new Response(
        JSON.stringify({
          error: 'Unauthorized: No authentication provided',
          success: false,
          details: 'Missing Authorization header. Please ensure you are logged in.',
          timestamp: requestTimestamp
        }),
        {
          status: 401,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    // Extract JWT token
    const token = authHeader.replace('Bearer ', '');
    console.log('[Clear] Token length:', token.length);

    // Create service client for JWT verification and data operations
    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Verify the JWT token using service client - this is the correct method for edge functions
    const { data: { user }, error: userError } = await serviceClient.auth.getUser(token);

    if (userError) {
      console.error('[Clear] Auth error:', userError.message);
      console.error('[Clear] Full error details:', JSON.stringify(userError));

      // More helpful error message
      const isExpired = userError.message?.includes('expired') || userError.message?.includes('JWT');

      return new Response(
        JSON.stringify({
          error: 'Unauthorized: Invalid authentication token',
          success: false,
          details: userError.message,
          suggestion: isExpired
            ? 'Your session has expired. Please refresh the page to get a new session, or log out and log back in.'
            : 'Authentication failed. Please log out and log back in.',
          error_code: userError.status || 'AUTH_ERROR',
          timestamp: new Date().toISOString()
        }),
        {
          status: 401,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    if (!user) {
      console.error('[Clear] No user found in token');
      return new Response(
        JSON.stringify({
          error: 'Unauthorized: No user found',
          success: false,
          details: 'Token does not contain valid user information',
          suggestion: 'Your session is invalid. Please log out and log back in.',
          timestamp: new Date().toISOString()
        }),
        {
          status: 401,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    console.log('[Clear] Authenticated user:', user.id, user.email);
    console.log('[Clear] User created at:', new Date(user.created_at).toISOString());

    // Get user's active organization membership using service client
    console.log('[Clear] Querying organization membership for user:', user.id);
    const { data: membership, error: memberError } = await serviceClient
      .from('organization_members')
      .select('org_id, role')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle();

    if (memberError) {
      console.error('[Clear] Membership query error:', memberError);
      console.error('[Clear] Error code:', memberError.code, 'Details:', memberError.details);
      return new Response(
        JSON.stringify({
          error: 'Failed to verify organization membership',
          success: false,
          details: memberError.message,
          suggestion: 'There was a database error checking your organization. Please try again or contact support.',
          timestamp: new Date().toISOString()
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    if (!membership) {
      console.error('[Clear] No active organization membership found for user:', user.id, user.email);
      // Try to get ALL memberships to debug
      const { data: allMemberships } = await serviceClient
        .from('organization_members')
        .select('org_id, role, status')
        .eq('user_id', user.id);
      console.error('[Clear] All memberships for user:', JSON.stringify(allMemberships));

      return new Response(
        JSON.stringify({
          error: 'No active organization found',
          success: false,
          details: `User ${user.email} does not belong to an active organization. Found ${(allMemberships || []).length} total memberships.`,
          suggestion: 'Your account may not be properly set up. Please contact support with your email address.',
          user_email: user.email,
          timestamp: new Date().toISOString()
        }),
        {
          status: 403,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const orgId = membership.org_id;
    console.log('[Clear] Clearing data for organization:', orgId);

    // Get organization name for logging
    const { data: org } = await serviceClient
      .from('organizations')
      .select('name')
      .eq('id', orgId)
      .single();

    console.log('[Clear] Organization name:', org?.name || 'Unknown');

    // SAFETY CHECK: Verify we're only clearing data for THIS organization
    console.log('[Clear] ========================================');
    console.log('[Clear] SAFETY VERIFICATION BEFORE DELETE');
    console.log('[Clear] ========================================');
    console.log('[Clear] User:', user.email);
    console.log('[Clear] Organization ID:', orgId);
    console.log('[Clear] Organization Name:', org?.name || 'Unknown');

    // Count existing data to be deleted
    const { count: preDeleteOrders } = await serviceClient
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('org_id', orgId);

    const { count: preDeleteItems } = await serviceClient
      .from('items')
      .select('*', { count: 'exact', head: true })
      .eq('org_id', orgId);

    console.log('[Clear] Orders to be deleted:', preDeleteOrders || 0);
    console.log('[Clear] Items to be deleted:', preDeleteItems || 0);

    // CRITICAL: Verify no data from other organizations will be affected
    const { count: otherOrgOrders } = await serviceClient
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .neq('org_id', orgId);

    const { count: otherOrgItems } = await serviceClient
      .from('items')
      .select('*', { count: 'exact', head: true })
      .neq('org_id', orgId);

    console.log('[Clear] Other organizations data (should NOT be affected):');
    console.log('[Clear]   - Orders in other orgs:', otherOrgOrders || 0);
    console.log('[Clear]   - Items in other orgs:', otherOrgItems || 0);
    console.log('[Clear] ========================================');

    console.log('[Clear] Deleting item_history for org:', orgId);
    const { count: historyCount, error: historyError } = await serviceClient
      .from('item_history')
      .delete({ count: 'exact' })
      .eq('org_id', orgId);

    if (historyError) {
      console.error('[Clear] Error deleting item_history:', historyError);
    }
    console.log('[Clear] Deleted item_history rows:', historyCount || 0);

    console.log('[Clear] Deleting scan_logs for org:', orgId);
    const { count: logsCount, error: logsError } = await serviceClient
      .from('scan_logs')
      .delete({ count: 'exact' })
      .eq('org_id', orgId);

    if (logsError) {
      console.error('[Clear] Error deleting scan_logs:', logsError);
    }
    console.log('[Clear] Deleted scan_logs rows:', logsCount || 0);

    console.log('[Clear] Deleting boxes for org:', orgId);
    const { count: boxesCount, error: boxesError } = await serviceClient
      .from('boxes')
      .delete({ count: 'exact' })
      .eq('org_id', orgId);

    if (boxesError) {
      console.error('[Clear] Error deleting boxes:', boxesError);
    }
    console.log('[Clear] Deleted boxes rows:', boxesCount || 0);

    console.log('[Clear] Deleting items for org:', orgId);
    const { count: itemsCount, error: itemsError } = await serviceClient
      .from('items')
      .delete({ count: 'exact' })
      .eq('org_id', orgId);

    if (itemsError) {
      console.error('[Clear] Error deleting items:', itemsError);
    }
    console.log('[Clear] Deleted items rows:', itemsCount || 0);

    console.log('[Clear] Deleting orders for org:', orgId);
    const { count: ordersCount, error: ordersError } = await serviceClient
      .from('orders')
      .delete({ count: 'exact' })
      .eq('org_id', orgId);

    if (ordersError) {
      console.error('[Clear] Error deleting orders:', ordersError);
    }
    console.log('[Clear] Deleted orders rows:', ordersCount || 0);

    // Add a small delay to allow database consistency
    console.log('[Clear] Waiting for database consistency (500ms)...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Verify deletion with retry logic for database consistency
    let verificationAttempts = 0;
    let itemsRemaining = 0;
    let ordersRemaining = 0;
    let boxesRemaining = 0;
    const maxVerificationAttempts = 3;

    while (verificationAttempts < maxVerificationAttempts) {
      const itemsResult = await serviceClient
        .from('items')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', orgId);

      const ordersResult = await serviceClient
        .from('orders')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', orgId);

      const boxesResult = await serviceClient
        .from('boxes')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', orgId);

      itemsRemaining = itemsResult.count || 0;
      ordersRemaining = ordersResult.count || 0;
      boxesRemaining = boxesResult.count || 0;

      console.log(`[Clear] Verification attempt ${verificationAttempts + 1} - items: ${itemsRemaining}, orders: ${ordersRemaining}, boxes: ${boxesRemaining}`);

      if (itemsRemaining === 0 && ordersRemaining === 0 && boxesRemaining === 0) {
        console.log('[Clear] All data confirmed deleted!');
        break;
      }

      verificationAttempts++;
      if (verificationAttempts < maxVerificationAttempts) {
        console.log(`[Clear] Data still present after delete, waiting 1s before retry...`);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    if (itemsRemaining > 0 || ordersRemaining > 0 || boxesRemaining > 0) {
      console.warn(`[Clear] WARNING: Some data remains after ${maxVerificationAttempts} verification attempts`);
    }

    console.log('[Clear] Final counts for org - items:', itemsRemaining, 'orders:', ordersRemaining, 'boxes:', boxesRemaining);

    // POST-DELETE VERIFICATION: Ensure other organizations' data is untouched
    console.log('[Clear] ========================================');
    console.log('[Clear] POST-DELETE CROSS-ORG VERIFICATION');
    console.log('[Clear] ========================================');

    const { count: postDeleteOtherOrgOrders } = await serviceClient
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .neq('org_id', orgId);

    const { count: postDeleteOtherOrgItems } = await serviceClient
      .from('items')
      .select('*', { count: 'exact', head: true })
      .neq('org_id', orgId);

    console.log('[Clear] Other organizations data after delete:');
    console.log('[Clear]   - Orders in other orgs:', postDeleteOtherOrgOrders || 0);
    console.log('[Clear]   - Items in other orgs:', postDeleteOtherOrgItems || 0);

    // CRITICAL: Verify other orgs' data counts haven't changed
    const otherOrgsDataIntact =
      (postDeleteOtherOrgOrders === otherOrgOrders) &&
      (postDeleteOtherOrgItems === otherOrgItems);

    if (!otherOrgsDataIntact) {
      console.error('[Clear] CRITICAL ERROR: Other organizations data was affected!');
      console.error('[Clear]   - Orders before:', otherOrgOrders, 'after:', postDeleteOtherOrgOrders);
      console.error('[Clear]   - Items before:', otherOrgItems, 'after:', postDeleteOtherOrgItems);
      // This should never happen due to RLS, but log it if it does
    } else {
      console.log('[Clear] ✓ Verified: Other organizations data is intact');
    }
    console.log('[Clear] ========================================');

    return new Response(
      JSON.stringify({
        success: true,
        message: `Successfully cleared data for ${org?.name || 'organization'}`,
        organization_id: orgId,
        organization_name: org?.name || 'Unknown',
        itemsRemaining: itemsRemaining || 0,
        ordersRemaining: ordersRemaining || 0,
        boxesRemaining: boxesRemaining || 0,
        deleted: {
          items: itemsCount || 0,
          orders: ordersCount || 0,
          boxes: boxesCount || 0,
          history: historyCount || 0,
          logs: logsCount || 0
        },
        data_isolation_verified: otherOrgsDataIntact
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error('[Clear] Unexpected error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;

    console.error('[Clear] Error details:', errorStack);

    return new Response(
      JSON.stringify({
        error: errorMessage,
        success: false,
        details: 'An unexpected error occurred while clearing data'
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
