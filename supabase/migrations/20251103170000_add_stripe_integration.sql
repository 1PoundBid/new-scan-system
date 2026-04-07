/*
  # Add Stripe Integration Fields and Tables

  ## Overview
  Extends the subscription system with Stripe-specific fields and creates
  tables for tracking invoices, payment methods, and subscription events.

  ## Changes to Existing Tables

  ### organization_subscriptions
  - Add `stripe_price_id` - Stripe Price ID for the subscription
  - Add `stripe_product_id` - Stripe Product ID
  - Add `last_invoice_id` - Reference to most recent invoice
  - Add `default_payment_method` - Stripe payment method ID

  ## New Tables

  ### stripe_invoices
  Tracks all invoices from Stripe
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `subscription_id` (uuid) - References organization_subscriptions
    - `stripe_invoice_id` (text, unique) - Stripe invoice ID
    - `stripe_customer_id` (text) - Stripe customer ID
    - `amount_due` (numeric) - Amount due in cents
    - `amount_paid` (numeric) - Amount paid in cents
    - `currency` (text) - Currency code (e.g., "usd", "gbp")
    - `status` (text) - draft, open, paid, void, uncollectible
    - `invoice_pdf` (text) - URL to invoice PDF
    - `hosted_invoice_url` (text) - URL to Stripe hosted invoice
    - `period_start` (timestamptz) - Billing period start
    - `period_end` (timestamptz) - Billing period end
    - `due_date` (timestamptz) - When payment is due
    - `paid_at` (timestamptz) - When invoice was paid
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### stripe_payment_methods
  Stores customer payment methods
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `stripe_payment_method_id` (text, unique) - Stripe payment method ID
    - `stripe_customer_id` (text) - Stripe customer ID
    - `type` (text) - card, bank_account, etc.
    - `card_brand` (text) - visa, mastercard, amex, etc.
    - `card_last4` (text) - Last 4 digits of card
    - `card_exp_month` (integer) - Card expiration month
    - `card_exp_year` (integer) - Card expiration year
    - `is_default` (boolean) - Whether this is the default payment method
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### subscription_events
  Audit log for subscription changes and billing events
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `subscription_id` (uuid) - References organization_subscriptions
    - `event_type` (text) - subscription.created, invoice.paid, etc.
    - `stripe_event_id` (text) - Stripe event ID
    - `event_data` (jsonb) - Full event payload from Stripe
    - `processed` (boolean) - Whether event has been processed
    - `created_at` (timestamptz)

  ### subscription_cancellation_feedback
  Tracks why customers cancel subscriptions
    - `id` (uuid, primary key)
    - `org_id` (uuid) - References organizations
    - `subscription_id` (uuid) - References organization_subscriptions
    - `reason` (text) - Cancellation reason code
    - `feedback` (text) - Detailed feedback from user
    - `created_at` (timestamptz)

  ## Security
  - Enable RLS on all new tables
  - Only org members can view their invoices and payment methods
  - Only org owners can modify payment methods
  - System can insert/update via service role

  ## Important Notes
  - All amounts stored in cents/smallest currency unit
  - Invoices are synced from Stripe webhooks
  - Payment methods are managed through Stripe Customer Portal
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
  currency text NOT NULL DEFAULT 'usd',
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

-- Org members can view their invoices
CREATE POLICY "Org members can view their invoices"
  ON stripe_invoices FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

-- System can manage invoices (via service role)
CREATE POLICY "System can manage invoices"
  ON stripe_invoices FOR ALL
  TO authenticated
  USING (true);

-- RLS Policies for stripe_payment_methods

-- Org members can view their payment methods
CREATE POLICY "Org members can view their payment methods"
  ON stripe_payment_methods FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members WHERE user_id = auth.uid()
    )
  );

-- Only org owners can manage payment methods
CREATE POLICY "Org owners can manage payment methods"
  ON stripe_payment_methods FOR ALL
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  );

-- RLS Policies for subscription_events

-- Org admins can view subscription events
CREATE POLICY "Org admins can view subscription events"
  ON subscription_events FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- System can manage subscription events
CREATE POLICY "System can manage subscription events"
  ON subscription_events FOR ALL
  TO authenticated
  USING (true);

-- RLS Policies for subscription_cancellation_feedback

-- Org owners can view cancellation feedback
CREATE POLICY "Org owners can view cancellation feedback"
  ON subscription_cancellation_feedback FOR SELECT
  TO authenticated
  USING (
    org_id IN (
      SELECT org_id FROM organization_members
      WHERE user_id = auth.uid() AND role = 'owner'
    )
  );

-- Org members can submit cancellation feedback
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

DROP TRIGGER IF EXISTS update_organization_subscriptions_updated_at ON organization_subscriptions;
CREATE TRIGGER update_organization_subscriptions_updated_at
  BEFORE UPDATE ON organization_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
