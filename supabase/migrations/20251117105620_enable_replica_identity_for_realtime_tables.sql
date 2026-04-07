/*
  # Enable REPLICA IDENTITY FULL for Real-Time Tables

  ## Overview
  This migration sets REPLICA IDENTITY FULL on all tables used for real-time synchronization.
  This ensures that Supabase Realtime can track all column changes, not just primary key changes.

  ## Changes
  Sets REPLICA IDENTITY FULL on:
  - `items` - For instant item scan updates across all users
  - `orders` - For instant order status updates across all users
  - `scan_logs` - For instant scan event notifications across all users
  - `boxes` - For instant box updates across all users

  ## Why REPLICA IDENTITY FULL?
  - Default REPLICA IDENTITY only sends primary key in change events
  - FULL sends all column values in the change payload
  - This allows clients to see exactly what changed without additional queries
  - Critical for multi-user real-time coordination where 3+ staff scan simultaneously

  ## Multi-Tenant Safety
  - All realtime subscriptions filter by org_id in the application layer
  - RLS policies ensure users only see data for their organization
  - No cross-tenant data leakage
*/

-- Set REPLICA IDENTITY FULL on items table
ALTER TABLE items REPLICA IDENTITY FULL;

-- Set REPLICA IDENTITY FULL on orders table
ALTER TABLE orders REPLICA IDENTITY FULL;

-- Set REPLICA IDENTITY FULL on scan_logs table
ALTER TABLE scan_logs REPLICA IDENTITY FULL;

-- Set REPLICA IDENTITY FULL on boxes table
ALTER TABLE boxes REPLICA IDENTITY FULL;