-- Bootstrap new Supabase database with essential schema

-- 1. Create organizations first
CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  industry text,
  company_size text,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  is_legacy boolean DEFAULT false
);

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view organizations" ON organizations FOR SELECT TO public USING (true);
CREATE POLICY "Users can create organizations" ON organizations FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());

-- 2. Create subscription plans
CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text,
  price_monthly numeric(10,2),
  price_yearly numeric(10,2),
  is_active boolean DEFAULT true,
  sort_order integer DEFAULT 0,
  features jsonb DEFAULT '[]'::jsonb,
  limits jsonb DEFAULT '{}'::jsonb,
  trial_days integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  stripe_product_id text,
  stripe_price_id text
);

ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view active plans" ON subscription_plans FOR SELECT TO public USING (is_active = true);

-- 3. Create organization subscriptions
CREATE TABLE IF NOT EXISTS organization_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES subscription_plans(id),
  status text NOT NULL DEFAULT 'trialing',
  billing_cycle text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean DEFAULT false,
  canceled_at timestamptz,
  trial_start timestamptz,
  trial_end timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  stripe_price_id text,
  stripe_product_id text,
  last_invoice_id text,
  default_payment_method text,
  UNIQUE(org_id)
);

ALTER TABLE organization_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view subscriptions" ON organization_subscriptions FOR SELECT TO public USING (true);

-- 4. Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  customer_number integer NOT NULL,
  box_size text NOT NULL,
  tray_location text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz,
  notes text,
  priority text DEFAULT 'normal',
  hold_reason text,
  assigned_box text,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  tracking_number text,
  shipping_name text
);

CREATE INDEX idx_orders_org_id ON orders(org_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE UNIQUE INDEX idx_orders_org_customer ON orders(org_id, customer_number);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view orders" ON orders FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert orders" ON orders FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can update orders" ON orders FOR UPDATE TO public USING (true);

-- 5. Create items table
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_number text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  scanned_to_tray_at timestamptz,
  scanned_to_box_at timestamptz,
  is_floor_item boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  location text,
  last_modified_by uuid,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_items_org_id ON items(org_id);
CREATE INDEX idx_items_order_id ON items(order_id);
CREATE INDEX idx_items_status ON items(status);

ALTER TABLE items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view items" ON items FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert items" ON items FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can update items" ON items FOR UPDATE TO public USING (true);

-- 6. Create scan_logs table
CREATE TABLE IF NOT EXISTS scan_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id) ON DELETE SET NULL,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  scan_type text NOT NULL,
  result text NOT NULL,
  scanned_at timestamptz DEFAULT now(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_scan_logs_org_id ON scan_logs(org_id);
ALTER TABLE scan_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view scan logs" ON scan_logs FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert scan logs" ON scan_logs FOR INSERT TO public WITH CHECK (true);

-- 7. Create item_history table
CREATE TABLE IF NOT EXISTS item_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES items(id) ON DELETE CASCADE,
  old_status text,
  new_status text,
  old_location text,
  new_location text,
  changed_by uuid,
  created_at timestamptz DEFAULT now(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_item_history_org_id ON item_history(org_id);
ALTER TABLE item_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view item history" ON item_history FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert item history" ON item_history FOR INSERT TO public WITH CHECK (true);

-- 8. Create usage_tracking table
CREATE TABLE IF NOT EXISTS usage_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  orders_scanned integer DEFAULT 0,
  items_tracked integer DEFAULT 0,
  api_calls integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(org_id, period_start)
);

CREATE INDEX idx_usage_tracking_org_id ON usage_tracking(org_id);
ALTER TABLE usage_tracking ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view usage" ON usage_tracking FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert usage" ON usage_tracking FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can update usage" ON usage_tracking FOR UPDATE TO public USING (true);

-- 9. Support tables
CREATE TABLE IF NOT EXISTS support_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id),
  subject text,
  status text DEFAULT 'open',
  priority text DEFAULT 'normal',
  started_at timestamptz DEFAULT now(),
  closed_at timestamptz
);

CREATE TABLE IF NOT EXISTS support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES support_conversations(id) ON DELETE CASCADE,
  sender_id uuid,
  sender_type text,
  message text NOT NULL,
  timestamp timestamptz DEFAULT now()
);

ALTER TABLE support_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view conversations" ON support_conversations FOR SELECT TO public USING (true);
CREATE POLICY "Public can view messages" ON support_messages FOR SELECT TO public USING (true);

-- 10. Chatbot knowledge base
CREATE TABLE IF NOT EXISTS chatbot_knowledge_base (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  question text NOT NULL,
  answer text NOT NULL,
  keywords text[],
  priority integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE chatbot_knowledge_base ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view knowledge base" ON chatbot_knowledge_base FOR SELECT TO public USING (is_active = true);

-- Success!
SELECT 'Database schema created successfully!' as message;
