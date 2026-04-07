-- ============================================================================
-- CHECK DATABASE FUNCTIONS
-- Run this in Supabase SQL Editor to see what functions exist
-- ============================================================================

-- List all public schema functions
SELECT
  p.proname AS function_name,
  pg_get_function_arguments(p.oid) AS arguments,
  pg_get_functiondef(p.oid) AS definition_preview
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.prokind = 'f'
ORDER BY p.proname;

-- Check for critical functions
SELECT
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'handle_new_user') THEN '✓' ELSE '✗'
  END AS handle_new_user,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'is_org_member') THEN '✓' ELSE '✗'
  END AS is_org_member,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'user_is_org_member') THEN '✓' ELSE '✗'
  END AS user_is_org_member,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'track_usage') THEN '✓' ELSE '✗'
  END AS track_usage,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'check_usage_limit') THEN '✓' ELSE '✗'
  END AS check_usage_limit,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'generate_next_bin_code') THEN '✓' ELSE '✗'
  END AS generate_next_bin_code,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'reset_bin_counter') THEN '✓' ELSE '✗'
  END AS reset_bin_counter,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'is_super_admin') THEN '✓' ELSE '✗'
  END AS is_super_admin,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'admin_delete_customer') THEN '✓' ELSE '✗'
  END AS admin_delete_customer,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column') THEN '✓' ELSE '✗'
  END AS update_updated_at_column,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_user_org_id') THEN '✓' ELSE '✗'
  END AS get_user_org_id,
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'is_org_owner') THEN '✓' ELSE '✗'
  END AS is_org_owner;

-- Check triggers
SELECT
  trigger_name,
  event_object_table AS table_name,
  action_timing,
  event_manipulation AS event_type
FROM information_schema.triggers
WHERE trigger_schema = 'public'
ORDER BY event_object_table, trigger_name;

-- Count functions
SELECT COUNT(*) AS total_functions
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.prokind = 'f';
