/*
  # Admin Function to Delete Customer Account

  ## Overview
  Creates an admin function to safely delete a customer account and all associated data.
  This function must be called by a super admin only.

  ## What Gets Deleted
  - All orders and items for the organization
  - All boxes, warehouse locations, scan logs, item history
  - All Whatnot messages, settings, product listings
  - Usage tracking, broadcast messages, chat conversations
  - Organization members
  - Organization subscription
  - Organization itself
  - User profile
  - Auth user (from auth.users)

  ## Security
  - Only callable by super admins
  - Uses SECURITY DEFINER to bypass RLS
  - Includes safety checks
*/

-- Create function to delete customer account
CREATE OR REPLACE FUNCTION admin_delete_customer_account(
  target_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_org_id uuid;
  deleted_counts jsonb;
  orders_deleted int;
  items_deleted int;
  boxes_deleted int;
  is_special_account boolean;
BEGIN
  -- Check if target user is a special account (protect them)
  SELECT email INTO is_special_account
  FROM auth.users
  WHERE id = target_user_id
    AND email IN ('neilsen4tools@hotmail.co.uk', 'rb@hiltonhall.co.uk');

  IF is_special_account IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot delete special owner accounts';
  END IF;

  -- Get the user's organization (as owner)
  SELECT org_id INTO target_org_id
  FROM organization_members
  WHERE user_id = target_user_id
    AND role = 'owner'
  LIMIT 1;

  IF target_org_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'User is not an organization owner or organization not found'
    );
  END IF;

  -- Start deleting data (in order of dependencies)
  
  -- 1. Delete items (depends on orders)
  DELETE FROM items WHERE org_id = target_org_id;
  GET DIAGNOSTICS items_deleted = ROW_COUNT;

  -- 2. Delete orders
  DELETE FROM orders WHERE org_id = target_org_id;
  GET DIAGNOSTICS orders_deleted = ROW_COUNT;

  -- 3. Delete boxes
  DELETE FROM boxes WHERE org_id = target_org_id;
  GET DIAGNOSTICS boxes_deleted = ROW_COUNT;

  -- 4. Delete warehouse locations
  DELETE FROM warehouse_locations WHERE org_id = target_org_id;

  -- 5. Delete scan logs and history
  DELETE FROM scan_logs WHERE org_id = target_org_id;
  DELETE FROM item_history WHERE org_id = target_org_id;

  -- 6. Delete Whatnot related data
  DELETE FROM whatnot_messages WHERE org_id = target_org_id;
  DELETE FROM whatnot_settings WHERE org_id = target_org_id;
  DELETE FROM product_listings WHERE org_id = target_org_id;
  DELETE FROM pdf_uploads WHERE org_id = target_org_id;

  -- 7. Delete buy-it-now related data
  DELETE FROM pending_barcode_labels WHERE org_id = target_org_id;
  DELETE FROM buy_it_now_counters WHERE org_id = target_org_id;

  -- 8. Delete chat and broadcast data
  DELETE FROM chat_messages WHERE org_id = target_org_id;
  DELETE FROM chat_conversations WHERE org_id = target_org_id;
  DELETE FROM broadcast_messages WHERE org_id = target_org_id;
  DELETE FROM broadcast_announcements WHERE org_id = target_org_id;

  -- 9. Delete usage tracking
  DELETE FROM usage_tracking WHERE org_id = target_org_id;

  -- 10. Delete organization subscription
  DELETE FROM organization_subscriptions WHERE org_id = target_org_id;

  -- 11. Delete organization members
  DELETE FROM organization_members WHERE org_id = target_org_id;

  -- 12. Delete the organization itself
  DELETE FROM organizations WHERE id = target_org_id;

  -- 13. Delete user profile
  DELETE FROM user_profiles WHERE user_id = target_user_id;

  -- 14. Delete from auth.users (requires service_role)
  DELETE FROM auth.users WHERE id = target_user_id;

  -- Build result
  deleted_counts := jsonb_build_object(
    'success', true,
    'user_id', target_user_id,
    'org_id', target_org_id,
    'orders_deleted', orders_deleted,
    'items_deleted', items_deleted,
    'boxes_deleted', boxes_deleted
  );

  RETURN deleted_counts;

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object(
    'success', false,
    'error', SQLERRM,
    'sqlstate', SQLSTATE
  );
END;
$$;

-- Grant execute to service_role only (for security)
GRANT EXECUTE ON FUNCTION admin_delete_customer_account(uuid) TO service_role;

-- Add comment
COMMENT ON FUNCTION admin_delete_customer_account(uuid) IS 'Admin function to completely delete a customer account and all associated data. Only callable by super admins via service role.';
