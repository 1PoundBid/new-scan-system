-- ============================================
-- SCAN2TRAY DATABASE SCHEMA
-- Run this FIRST before importing any data
-- ============================================

-- This creates all the tables in the correct order
-- No data is inserted, just the structure

-- Note: Some tables may already exist from migrations
-- The "IF NOT EXISTS" clauses prevent errors

-- ============================================
-- 1. CORE ORGANIZATION TABLES
-- ============================================

-- Organizations table (must exist first)
CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  industry text,
  company_size text,
  owner_id uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  is_legacy boolean DEFAULT false
);

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- Organization members
CREATE TABLE IF NOT EXISTS organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) NOT NULL,
  user_id uuid REFERENCES auth.users(id) NOT NULL,
  role text DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  invited_by uuid REFERENCES auth.users(id),
  invited_at timestamptz DEFAULT now(),
  joined_at timestamptz,
  status text DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended')),
  UNIQUE(org_id, user_id)
);

ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 2. SUBSCRIPTION & BILLING TABLES
-- ============================================

-- Subscription plans
CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text NOT NULL,
  price_monthly numeric DEFAULT 0,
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

ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;

-- Organization subscriptions
CREATE TABLE IF NOT EXISTS organization_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) UNIQUE NOT NULL,
  plan_id uuid REFERENCES subscription_plans(id) NOT NULL,
  status text DEFAULT 'active' CHECK (status IN ('active', 'canceled', 'past_due', 'trialing', 'incomplete')),
  billing_cycle text DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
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

ALTER TABLE organization_subscriptions ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 3. CORE WAREHOUSE TABLES
-- ============================================

-- Orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  customer_number integer NOT NULL,
  box_size text NOT NULL,
  tray_location text NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_tray', 'ready_to_box', 'packing', 'complete')),
  tracking_number text,
  shipping_name text,
  notes text,
  priority text DEFAULT 'normal' CHECK (priority IN ('normal', 'high', 'urgent')),
  hold_reason text,
  assigned_box text,
  org_id uuid REFERENCES organizations(id),
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Create unique index for customer_number per org
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_org_customer_number 
ON orders(org_id, customer_number);

-- Items table
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id) NOT NULL,
  item_number text NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_tray', 'packed', 'on_floor')),
  item_type text DEFAULT 'auction' CHECK (item_type IN ('auction', 'buy_it_now')),
  generated_code boolean DEFAULT false,
  shipping_name text,
  customer_initials text,
  location text,
  is_floor_item boolean DEFAULT false,
  condition text DEFAULT 'good' CHECK (condition IN ('good', 'damaged', 'missing', 'hold')),
  notes text,
  last_modified_by text,
  org_id uuid REFERENCES organizations(id),
  scanned_to_tray_at timestamptz,
  scanned_to_box_at timestamptz,
  last_moved_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE items ENABLE ROW LEVEL SECURITY;

-- Create unique index for item_number per org
CREATE UNIQUE INDEX IF NOT EXISTS idx_items_org_item_number 
ON items(org_id, item_number);

-- Boxes table
CREATE TABLE IF NOT EXISTS boxes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  box_number text UNIQUE NOT NULL,
  box_type text DEFAULT 'medium' CHECK (box_type IN ('small', 'medium', 'large', 'custom')),
  order_id uuid REFERENCES orders(id),
  status text DEFAULT 'packing' CHECK (status IN ('packing', 'sealed', 'shipped')),
  notes text,
  org_id uuid REFERENCES organizations(id),
  created_at timestamptz DEFAULT now(),
  sealed_at timestamptz,
  shipped_at timestamptz
);

ALTER TABLE boxes ENABLE ROW LEVEL SECURITY;

-- Warehouse locations
CREATE TABLE IF NOT EXISTS warehouse_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_code text UNIQUE NOT NULL,
  location_type text DEFAULT 'tray' CHECK (location_type IN ('tray', 'floor', 'shelf', 'other')),
  capacity integer DEFAULT 100,
  current_count integer DEFAULT 0,
  reserved_for text,
  notes text,
  is_active boolean DEFAULT true,
  org_id uuid REFERENCES organizations(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE warehouse_locations ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 4. TRACKING & HISTORY TABLES
-- ============================================

-- Scan logs
CREATE TABLE IF NOT EXISTS scan_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id),
  order_id uuid REFERENCES orders(id),
  scan_type text NOT NULL CHECK (scan_type IN ('to_tray', 'to_box')),
  result text NOT NULL CHECK (result IN ('success', 'duplicate', 'wrong_customer', 'not_found')),
  org_id uuid REFERENCES organizations(id),
  scanned_at timestamptz DEFAULT now()
);

ALTER TABLE scan_logs ENABLE ROW LEVEL SECURITY;

-- Item history
CREATE TABLE IF NOT EXISTS item_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id),
  order_id uuid REFERENCES orders(id),
  action text NOT NULL,
  old_value jsonb,
  new_value jsonb,
  notes text,
  org_id uuid REFERENCES organizations(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE item_history ENABLE ROW LEVEL SECURITY;

-- Usage tracking
CREATE TABLE IF NOT EXISTS usage_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) NOT NULL,
  metric_name text NOT NULL,
  metric_value integer DEFAULT 0,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE usage_tracking ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 5. USER & PROFILE TABLES
-- ============================================

-- User profiles
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) UNIQUE NOT NULL,
  is_super_admin boolean DEFAULT false,
  email text,
  full_name text,
  last_login_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- User preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) UNIQUE NOT NULL,
  org_id uuid REFERENCES organizations(id),
  help_tips_enabled boolean DEFAULT true,
  tutorial_completed boolean DEFAULT false,
  last_help_shown_at timestamptz,
  dismissed_tips text[] DEFAULT ARRAY[]::text[],
  preferences jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 6. BUY IT NOW & COUNTERS
-- ============================================

-- BIN counters (per org)
CREATE TABLE IF NOT EXISTS bin_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) UNIQUE NOT NULL,
  counter integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE bin_counters ENABLE ROW LEVEL SECURITY;

-- Buy it now counters (per customer per org)
CREATE TABLE IF NOT EXISTS buy_it_now_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_username text NOT NULL,
  customer_shipping_name text,
  counter integer DEFAULT 0,
  item_description text DEFAULT '',
  org_id uuid REFERENCES organizations(id),
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE buy_it_now_counters ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 7. SUPPORT & CHATBOT TABLES
-- ============================================

-- Support conversations
CREATE TABLE IF NOT EXISTS support_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id),
  session_id text NOT NULL,
  user_name text,
  user_email text,
  status text DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'escalated')),
  sentiment text CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  org_id uuid REFERENCES organizations(id),
  metadata jsonb DEFAULT '{}'::jsonb,
  started_at timestamptz DEFAULT now(),
  last_message_at timestamptz DEFAULT now(),
  message_count integer DEFAULT 0
);

ALTER TABLE support_conversations ENABLE ROW LEVEL SECURITY;

-- Support messages
CREATE TABLE IF NOT EXISTS support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES support_conversations(id) NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  tokens_used integer DEFAULT 0,
  response_time_ms integer DEFAULT 0,
  metadata jsonb DEFAULT '{}'::jsonb,
  timestamp timestamptz DEFAULT now()
);

ALTER TABLE support_messages ENABLE ROW LEVEL SECURITY;

-- Chatbot knowledge base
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

ALTER TABLE chatbot_knowledge_base ENABLE ROW LEVEL SECURITY;

-- Chatbot settings
CREATE TABLE IF NOT EXISTS chatbot_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  is_enabled boolean DEFAULT true,
  openai_api_key text,
  openai_model text DEFAULT 'gpt-4o-mini',
  temperature numeric DEFAULT 0.7 CHECK (temperature >= 0 AND temperature <= 2),
  system_prompt text DEFAULT 'You are a helpful customer service assistant for Scan2Tray, a Whatnot order management system. Help customers with features, troubleshooting, and questions about the platform.',
  max_tokens integer DEFAULT 1000,
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE chatbot_settings ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 8. HELP TIPS SYSTEM
-- ============================================

-- Help tips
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

ALTER TABLE help_tips ENABLE ROW LEVEL SECURITY;

-- Help tip analytics
CREATE TABLE IF NOT EXISTS help_tip_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) NOT NULL,
  org_id uuid REFERENCES organizations(id),
  tip_id uuid REFERENCES help_tips(id) NOT NULL,
  shown_at timestamptz DEFAULT now(),
  dismissed boolean DEFAULT false,
  dismissed_forever boolean DEFAULT false,
  interaction_time_seconds integer DEFAULT 0
);

ALTER TABLE help_tip_analytics ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 9. BARCODE & LABELS
-- ============================================

-- Pending barcode labels
CREATE TABLE IF NOT EXISTS pending_barcode_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id),
  barcode_code text NOT NULL,
  product_description text DEFAULT '',
  customer_name text NOT NULL,
  customer_initials text NOT NULL,
  upload_batch_id uuid NOT NULL,
  printed boolean DEFAULT false,
  org_id uuid REFERENCES organizations(id),
  created_at timestamptz DEFAULT now(),
  printed_at timestamptz
);

ALTER TABLE pending_barcode_labels ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 10. BROADCAST & ANNOUNCEMENTS
-- ============================================

-- Broadcast announcements
CREATE TABLE IF NOT EXISTS broadcast_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  message text NOT NULL,
  priority text DEFAULT 'info' CHECK (priority IN ('info', 'warning', 'urgent', 'critical')),
  created_by text NOT NULL,
  expires_at timestamptz NOT NULL,
  is_active boolean DEFAULT true,
  org_id uuid REFERENCES organizations(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE broadcast_announcements ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 11. STRIPE INTEGRATION
-- ============================================

-- Stripe payment methods
CREATE TABLE IF NOT EXISTS stripe_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) NOT NULL,
  stripe_payment_method_id text UNIQUE NOT NULL,
  stripe_customer_id text NOT NULL,
  type text DEFAULT 'card',
  card_brand text,
  card_last4 text,
  card_exp_month integer,
  card_exp_year integer,
  is_default boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE stripe_payment_methods ENABLE ROW LEVEL SECURITY;

-- Stripe invoices
CREATE TABLE IF NOT EXISTS stripe_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) NOT NULL,
  subscription_id uuid REFERENCES organization_subscriptions(id),
  stripe_invoice_id text UNIQUE NOT NULL,
  stripe_customer_id text NOT NULL,
  amount_due numeric DEFAULT 0,
  amount_paid numeric DEFAULT 0,
  currency text DEFAULT 'gbp',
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

ALTER TABLE stripe_invoices ENABLE ROW LEVEL SECURITY;

-- Subscription events
CREATE TABLE IF NOT EXISTS subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id),
  subscription_id uuid REFERENCES organization_subscriptions(id),
  event_type text NOT NULL,
  stripe_event_id text UNIQUE,
  event_data jsonb DEFAULT '{}'::jsonb,
  processed boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;

-- Subscription cancellation feedback
CREATE TABLE IF NOT EXISTS subscription_cancellation_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) NOT NULL,
  subscription_id uuid REFERENCES organization_subscriptions(id),
  reason text NOT NULL,
  feedback text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE subscription_cancellation_feedback ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 12. ADMIN & AUDIT
-- ============================================

-- Admin audit log
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid REFERENCES auth.users(id) NOT NULL,
  action_type text NOT NULL,
  target_user_id uuid REFERENCES auth.users(id),
  details jsonb DEFAULT '{}'::jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE admin_audit_log ENABLE ROW LEVEL SECURITY;

-- Organization invitations
CREATE TABLE IF NOT EXISTS organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) NOT NULL,
  email text NOT NULL,
  role text DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  invited_by uuid REFERENCES auth.users(id),
  token text UNIQUE DEFAULT gen_random_uuid()::text,
  expires_at timestamptz DEFAULT (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE organization_invitations ENABLE ROW LEVEL SECURITY;

-- Chatbot analytics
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

ALTER TABLE chatbot_analytics ENABLE ROW LEVEL SECURITY;

-- ============================================
-- DONE! Schema created successfully
-- Now you can import the data files
-- ============================================

SELECT 'Schema created successfully! Ready for data import.' AS status;
