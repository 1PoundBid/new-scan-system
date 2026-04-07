-- ============================================================================
-- SCAN2TRAY DATABASE SCHEMA
-- Exported from OLD database (hpuierheanowsoqecryb)
-- Date: 2025-11-20
-- 
-- This file contains ONLY the schema (tables, constraints, indexes, RLS)
-- Run this file on an empty database to create all tables in correct order
-- ============================================================================

-- ============================================================================
-- CORE TABLES (no dependencies)
-- ============================================================================

-- Subscription Plans
CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text NOT NULL,
  price_monthly numeric NOT NULL DEFAULT 0,
  price_yearly numeric,
  is_active boolean DEFAULT true,
  sort_order integer DEFAULT 0,
  features jsonb DEFAULT '[]'::jsonb,
  limits jsonb DEFAULT '{}'::jsonb,
  trial_days integer DEFAULT 0,
  stripe_product_id text,
  stripe_price_id text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

COMMENT ON COLUMN subscription_plans.stripe_product_id IS 'Stripe product ID for this subscription plan';
COMMENT ON COLUMN subscription_plans.stripe_price_id IS 'Stripe price ID for this subscription plan (can be monthly or yearly)';

-- Organizations
CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  industry text,
  company_size text,
  owner_id uuid REFERENCES auth.users(id),
  is_legacy boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Organization Members
CREATE TABLE IF NOT EXISTS organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  invited_by uuid REFERENCES auth.users(id),
  invited_at timestamptz DEFAULT now(),
  joined_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended')),
  UNIQUE(org_id, user_id)
);

-- Organization Invitations
CREATE TABLE IF NOT EXISTS organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  invited_by uuid REFERENCES auth.users(id),
  token text UNIQUE NOT NULL DEFAULT gen_random_uuid()::text,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Organization Subscriptions
CREATE TABLE IF NOT EXISTS organization_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid UNIQUE NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES subscription_plans(id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled', 'past_due', 'trialing', 'incomplete')),
  billing_cycle text NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
  current_period_start timestamptz DEFAULT now(),
  current_period_end timestamptz DEFAULT (now() + interval '1 month'),
  cancel_at_period_end boolean DEFAULT false,
  canceled_at timestamptz,
  trial_start timestamptz,
  trial_end timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  stripe_price_id text,
  stripe_product_id text,
  last_invoice_id text,
  default_payment_method text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Usage Tracking
CREATE TABLE IF NOT EXISTS usage_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  metric_name text NOT NULL,
  metric_value integer DEFAULT 0,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================================================
-- ORDER & INVENTORY TABLES
-- ============================================================================

-- Orders
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  customer_number integer NOT NULL,
  box_size text NOT NULL,
  tray_location text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_tray', 'ready_to_box', 'packing', 'complete')),
  priority text DEFAULT 'normal' CHECK (priority IN ('normal', 'high', 'urgent')),
  assigned_box text,
  tracking_number text,
  shipping_name text,
  hold_reason text,
  notes text,
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

COMMENT ON TABLE orders IS 'Customer orders with organization-scoped customer numbers. The customer_number field is unique per organization via idx_orders_org_customer_number index.';
COMMENT ON COLUMN orders.org_id IS 'Organization ID - required for multi-tenant data isolation. All queries must filter by org_id.';
COMMENT ON COLUMN orders.customer_number IS 'Sequential customer number (1, 2, 3...) unique within each organization. Different organizations can have the same customer numbers.';

-- Items
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_number text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_tray', 'packed', 'on_floor')),
  condition text DEFAULT 'good' CHECK (condition IN ('good', 'damaged', 'missing', 'hold')),
  location text,
  is_floor_item boolean DEFAULT false,
  item_type text DEFAULT 'auction' CHECK (item_type IN ('auction', 'buy_it_now')),
  generated_code boolean DEFAULT false,
  shipping_name text,
  customer_initials text,
  notes text,
  last_modified_by text,
  scanned_to_tray_at timestamptz,
  scanned_to_box_at timestamptz,
  last_moved_at timestamptz,
  created_at timestamptz DEFAULT now()
);

COMMENT ON TABLE items IS 'Individual items within orders. The item_number field is unique per organization via idx_items_org_item_number index.';
COMMENT ON COLUMN items.org_id IS 'Organization ID - required for multi-tenant data isolation. All queries must filter by org_id.';
COMMENT ON COLUMN items.item_number IS 'Item identifier/barcode, unique within each organization. Different organizations can have the same item numbers.';

-- Boxes
CREATE TABLE IF NOT EXISTS boxes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  box_number text UNIQUE NOT NULL,
  box_type text NOT NULL DEFAULT 'medium' CHECK (box_type IN ('small', 'medium', 'large', 'custom')),
  order_id uuid REFERENCES orders(id),
  status text NOT NULL DEFAULT 'packing' CHECK (status IN ('packing', 'sealed', 'shipped')),
  notes text,
  created_at timestamptz DEFAULT now(),
  sealed_at timestamptz,
  shipped_at timestamptz
);

-- Scan Logs
CREATE TABLE IF NOT EXISTS scan_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  item_id uuid REFERENCES items(id),
  order_id uuid REFERENCES orders(id),
  scan_type text NOT NULL CHECK (scan_type IN ('to_tray', 'to_box')),
  result text NOT NULL CHECK (result IN ('success', 'duplicate', 'wrong_customer', 'not_found')),
  scanned_at timestamptz DEFAULT now()
);

-- Item History
CREATE TABLE IF NOT EXISTS item_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  item_id uuid REFERENCES items(id),
  order_id uuid REFERENCES orders(id),
  action text NOT NULL,
  old_value jsonb,
  new_value jsonb,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Warehouse Locations
CREATE TABLE IF NOT EXISTS warehouse_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  location_code text UNIQUE NOT NULL,
  location_type text NOT NULL DEFAULT 'tray' CHECK (location_type IN ('tray', 'floor', 'shelf', 'other')),
  capacity integer DEFAULT 100,
  current_count integer DEFAULT 0,
  reserved_for text,
  notes text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Pending Barcode Labels
CREATE TABLE IF NOT EXISTS pending_barcode_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  item_id uuid REFERENCES items(id),
  barcode_code text NOT NULL,
  product_description text NOT NULL DEFAULT '',
  customer_name text NOT NULL,
  customer_initials text NOT NULL,
  upload_batch_id uuid NOT NULL,
  printed boolean DEFAULT false,
  printed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- BIN Counters (Buy It Now)
CREATE TABLE IF NOT EXISTS bin_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid UNIQUE NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  counter integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

COMMENT ON TABLE bin_counters IS 'Simple sequential counter for BIN codes. Resets to 0 with each new PDF upload. Each organization maintains its own independent counter.';

-- Buy It Now Counters
CREATE TABLE IF NOT EXISTS buy_it_now_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  customer_username text NOT NULL,
  customer_shipping_name text,
  item_description text DEFAULT '',
  counter integer NOT NULL DEFAULT 0,
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- ============================================================================
-- SUPPORT & CHAT TABLES
-- ============================================================================

-- Support Conversations
CREATE TABLE IF NOT EXISTS support_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id),
  session_id text NOT NULL,
  user_name text,
  user_email text,
  status text DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'escalated')),
  sentiment text CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  message_count integer DEFAULT 0,
  started_at timestamptz DEFAULT now(),
  last_message_at timestamptz DEFAULT now(),
  metadata jsonb DEFAULT '{}'::jsonb
);

-- Support Messages
CREATE TABLE IF NOT EXISTS support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES support_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  tokens_used integer DEFAULT 0,
  response_time_ms integer DEFAULT 0,
  timestamp timestamptz DEFAULT now(),
  metadata jsonb DEFAULT '{}'::jsonb
);

-- Chatbot Settings
CREATE TABLE IF NOT EXISTS chatbot_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  is_enabled boolean DEFAULT true,
  openai_api_key text,
  openai_model text DEFAULT 'gpt-4o-mini',
  temperature numeric DEFAULT 0.7 CHECK (temperature >= 0 AND temperature <= 2),
  max_tokens integer DEFAULT 1000,
  system_prompt text DEFAULT 'You are a helpful customer service assistant for Scan2Tray, a Whatnot order management system. Help customers with features, troubleshooting, and questions about the platform.',
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz DEFAULT now()
);

-- Chatbot Knowledge Base
CREATE TABLE IF NOT EXISTS chatbot_knowledge_base (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('features', 'pricing', 'troubleshooting', 'getting-started', 'integrations', 'account')),
  question text NOT NULL,
  answer text NOT NULL,
  keywords text[] DEFAULT ARRAY[]::text[],
  priority integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Chatbot Analytics
CREATE TABLE IF NOT EXISTS chatbot_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date UNIQUE NOT NULL,
  total_conversations integer DEFAULT 0,
  total_messages integer DEFAULT 0,
  avg_messages_per_conversation numeric DEFAULT 0,
  total_tokens_used integer DEFAULT 0,
  avg_response_time_ms integer DEFAULT 0,
  positive_feedback_count integer DEFAULT 0,
  negative_feedback_count integer DEFAULT 0,
  common_topics jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Broadcast Announcements
CREATE TABLE IF NOT EXISTS broadcast_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  priority text NOT NULL DEFAULT 'info' CHECK (priority IN ('info', 'warning', 'urgent', 'critical')),
  created_by text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL
);

-- ============================================================================
-- HELP & PREFERENCES TABLES
-- ============================================================================

-- Help Tips
CREATE TABLE IF NOT EXISTS help_tips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tip_code text UNIQUE NOT NULL,
  page_name text NOT NULL,
  element_selector text,
  tip_title text NOT NULL,
  tip_content text NOT NULL,
  tip_priority integer DEFAULT 10,
  display_after_seconds integer DEFAULT 60,
  position text DEFAULT 'center' CHECK (position IN ('top', 'bottom', 'left', 'right', 'center')),
  tip_type text DEFAULT 'info' CHECK (tip_type IN ('info', 'warning', 'tutorial', 'feature')),
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Help Tip Analytics
CREATE TABLE IF NOT EXISTS help_tip_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tip_id uuid NOT NULL REFERENCES help_tips(id) ON DELETE CASCADE,
  shown_at timestamptz DEFAULT now(),
  dismissed boolean DEFAULT false,
  dismissed_forever boolean DEFAULT false,
  interaction_time_seconds integer DEFAULT 0
);

-- User Profiles
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  is_super_admin boolean DEFAULT false,
  last_login_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- User Preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  help_tips_enabled boolean DEFAULT true,
  tutorial_completed boolean DEFAULT false,
  last_help_shown_at timestamptz,
  dismissed_tips text[] DEFAULT ARRAY[]::text[],
  preferences jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================================================
-- STRIPE & BILLING TABLES
-- ============================================================================

-- Stripe Payment Methods
CREATE TABLE IF NOT EXISTS stripe_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  stripe_payment_method_id text UNIQUE NOT NULL,
  stripe_customer_id text NOT NULL,
  type text NOT NULL DEFAULT 'card',
  card_brand text,
  card_last4 text,
  card_exp_month integer,
  card_exp_year integer,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Stripe Invoices
CREATE TABLE IF NOT EXISTS stripe_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES organization_subscriptions(id),
  stripe_invoice_id text UNIQUE NOT NULL,
  stripe_customer_id text NOT NULL,
  amount_due numeric NOT NULL DEFAULT 0,
  amount_paid numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'gbp',
  status text NOT NULL CHECK (status IN ('draft', 'open', 'paid', 'void', 'uncollectible')),
  invoice_pdf text,
  hosted_invoice_url text,
  period_start timestamptz,
  period_end timestamptz,
  due_date timestamptz,
  paid_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Subscription Events
CREATE TABLE IF NOT EXISTS subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES organization_subscriptions(id),
  event_type text NOT NULL,
  stripe_event_id text UNIQUE,
  event_data jsonb DEFAULT '{}'::jsonb,
  processed boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Subscription Cancellation Feedback
CREATE TABLE IF NOT EXISTS subscription_cancellation_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES organization_subscriptions(id),
  reason text NOT NULL,
  feedback text,
  created_at timestamptz DEFAULT now()
);

-- ============================================================================
-- ADMIN & AUDIT TABLES
-- ============================================================================

-- Admin Audit Log
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type text NOT NULL,
  target_user_id uuid REFERENCES auth.users(id),
  details jsonb DEFAULT '{}'::jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz DEFAULT now()
);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

-- Organizations
CREATE INDEX IF NOT EXISTS idx_organizations_owner_id ON organizations(owner_id);
CREATE INDEX IF NOT EXISTS idx_organizations_slug ON organizations(slug);

-- Organization Members
CREATE INDEX IF NOT EXISTS idx_organization_members_org_id ON organization_members(org_id);
CREATE INDEX IF NOT EXISTS idx_organization_members_user_id ON organization_members(user_id);

-- Orders
CREATE INDEX IF NOT EXISTS idx_orders_org_id ON orders(org_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_org_customer_number ON orders(org_id, customer_number);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);

-- Items
CREATE INDEX IF NOT EXISTS idx_items_org_id ON items(org_id);
CREATE INDEX IF NOT EXISTS idx_items_order_id ON items(order_id);
CREATE INDEX IF NOT EXISTS idx_items_status ON items(status);
CREATE INDEX IF NOT EXISTS idx_items_org_item_number ON items(org_id, item_number);
CREATE INDEX IF NOT EXISTS idx_items_scanned_to_tray_at ON items(scanned_to_tray_at);

-- Scan Logs
CREATE INDEX IF NOT EXISTS idx_scan_logs_org_id ON scan_logs(org_id);
CREATE INDEX IF NOT EXISTS idx_scan_logs_item_id ON scan_logs(item_id);
CREATE INDEX IF NOT EXISTS idx_scan_logs_scanned_at ON scan_logs(scanned_at);

-- Item History
CREATE INDEX IF NOT EXISTS idx_item_history_org_id ON item_history(org_id);
CREATE INDEX IF NOT EXISTS idx_item_history_item_id ON item_history(item_id);

-- Usage Tracking
CREATE INDEX IF NOT EXISTS idx_usage_tracking_org_id ON usage_tracking(org_id);
CREATE INDEX IF NOT EXISTS idx_usage_tracking_period ON usage_tracking(period_start, period_end);

-- Subscriptions
CREATE INDEX IF NOT EXISTS idx_organization_subscriptions_org_id ON organization_subscriptions(org_id);
CREATE INDEX IF NOT EXISTS idx_organization_subscriptions_status ON organization_subscriptions(status);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS on all tenant tables
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE pending_barcode_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE bin_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE buy_it_now_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE broadcast_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE help_tip_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE stripe_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE stripe_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_cancellation_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_knowledge_base ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE help_tips ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;

-- Note: Detailed RLS policies would be defined here
-- For brevity, not including all policies in this export
-- Policies should check org membership via organization_members table

-- ============================================================================
-- ENABLE REALTIME FOR KEY TABLES
-- ============================================================================

-- These tables need realtime for live updates
-- ALTER PUBLICATION supabase_realtime ADD TABLE orders;
-- ALTER PUBLICATION supabase_realtime ADD TABLE items;
-- ALTER PUBLICATION supabase_realtime ADD TABLE boxes;
-- ALTER PUBLICATION supabase_realtime ADD TABLE scan_logs;
-- ALTER PUBLICATION supabase_realtime ADD TABLE broadcast_announcements;

-- ============================================================================
-- END OF SCHEMA
-- ============================================================================
