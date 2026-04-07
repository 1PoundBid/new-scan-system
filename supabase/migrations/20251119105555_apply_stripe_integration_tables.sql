/*
  # Apply Stripe Integration Tables and Fields
  
  This migration adds the necessary Stripe-related tables and fields for payment processing:
  
  1. **New Tables Created**:
     - stripe_invoices - Tracks all invoices from Stripe
     - stripe_payment_methods - Stores customer payment methods
     - subscription_events - Audit log for subscription changes
     - subscription_cancellation_feedback - Tracks cancellation reasons
  
  2. **Updated Tables**:
     - organization_subscriptions - Adds Stripe-specific fields
  
  3. **Security**:
     - RLS enabled on all tables
     - Proper policies for org-scoped access
  
  This enables complete Stripe webhook integration for subscription management.
*/

-- Add Stripe fields to organization_subscriptions
ALTER TABLE organization_subscriptions
ADD COLUMN IF NOT EXISTS stripe_price_id text,
ADD COLUMN IF NOT EXISTS stripe_product_id text,
ADD COLUMN IF NOT EXISTS last_invoice_id text,
ADD COLUMN IF NOT EXISTS default_payment_method text;

-- Create stripe_invoices table
CREATE TABLE IF NOT EXISTS stripe_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES organization_subscriptions(id) ON DELETE SET NULL,
  stripe_invoice_id text UNIQUE NOT NULL,
  stripe_customer_id text NOT NULL,
  amount_due numeric(10,2) NOT NULL DEFAULT 0,
  amount_paid numeric(10,2) NOT NULL DEFAULT 0,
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

-- Create stripe_payment_methods table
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
  updated_at timestamptz DEFAULT now(),
  UNIQUE(org_id, stripe_payment_method_id)
);

-- Create subscription_events table
CREATE TABLE IF NOT EXISTS subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES organization_subscriptions(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  stripe_event_id text UNIQUE,
  event_data jsonb DEFAULT '{}'::jsonb,
  processed boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create subscription_cancellation_feedback table
CREATE TABLE IF NOT EXISTS subscription_cancellation_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES organization_subscriptions(id) ON DELETE SET NULL,
  reason text NOT NULL,
  feedback text,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_stripe_invoices_org_id ON stripe_invoices(org_id);
CREATE INDEX IF NOT EXISTS idx_stripe_invoices_subscription_id ON stripe_invoices(subscription_id);
CREATE INDEX IF NOT EXISTS idx_stripe_invoices_stripe_id ON stripe_invoices(stripe_invoice_id);
CREATE INDEX IF NOT EXISTS idx_stripe_invoices_customer_id ON stripe_invoices(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_stripe_invoices_status ON stripe_invoices(status);
CREATE INDEX IF NOT EXISTS idx_stripe_payment_methods_org_id ON stripe_payment_methods(org_id);
CREATE INDEX IF NOT EXISTS idx_stripe_payment_methods_customer_id ON stripe_payment_methods(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_org_id ON subscription_events(org_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_stripe_id ON subscription_events(stripe_event_id);
CREATE INDEX IF NOT EXISTS idx_subscription_events_processed ON subscription_events(processed);
CREATE INDEX IF NOT EXISTS idx_cancellation_feedback_org_id ON subscription_cancellation_feedback(org_id);

-- Enable RLS
ALTER TABLE stripe_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE stripe_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_cancellation_feedback ENABLE ROW LEVEL SECURITY;

-- RLS Policies for stripe_invoices
DROP POLICY IF EXISTS "Org members can view their invoices" ON stripe_invoices;
CREATE POLICY "Org members can view their invoices"
  ON stripe_invoices FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "System can manage invoices" ON stripe_invoices;
CREATE POLICY "System can manage invoices"
  ON stripe_invoices FOR ALL
  TO service_role
  USING (true);

-- RLS Policies for stripe_payment_methods
DROP POLICY IF EXISTS "Org members can view their payment methods" ON stripe_payment_methods;
CREATE POLICY "Org members can view their payment methods"
  ON stripe_payment_methods FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Org owners can manage payment methods" ON stripe_payment_methods;
CREATE POLICY "Org owners can manage payment methods"
  ON stripe_payment_methods FOR ALL
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  );

DROP POLICY IF EXISTS "System can manage payment methods" ON stripe_payment_methods;
CREATE POLICY "System can manage payment methods"
  ON stripe_payment_methods FOR ALL
  TO service_role
  USING (true);

-- RLS Policies for subscription_events
DROP POLICY IF EXISTS "Org admins can view subscription events" ON subscription_events;
CREATE POLICY "Org admins can view subscription events"
  ON subscription_events FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

DROP POLICY IF EXISTS "System can manage subscription events" ON subscription_events;
CREATE POLICY "System can manage subscription events"
  ON subscription_events FOR ALL
  TO service_role
  USING (true);

-- RLS Policies for subscription_cancellation_feedback
DROP POLICY IF EXISTS "Org owners can view cancellation feedback" ON subscription_cancellation_feedback;
CREATE POLICY "Org owners can view cancellation feedback"
  ON subscription_cancellation_feedback FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  );

DROP POLICY IF EXISTS "Org members can submit cancellation feedback" ON subscription_cancellation_feedback;
CREATE POLICY "Org members can submit cancellation feedback"
  ON subscription_cancellation_feedback FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
DROP TRIGGER IF EXISTS update_stripe_invoices_updated_at ON stripe_invoices;
CREATE TRIGGER update_stripe_invoices_updated_at
  BEFORE UPDATE ON stripe_invoices
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_stripe_payment_methods_updated_at ON stripe_payment_methods;
CREATE TRIGGER update_stripe_payment_methods_updated_at
  BEFORE UPDATE ON stripe_payment_methods
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();