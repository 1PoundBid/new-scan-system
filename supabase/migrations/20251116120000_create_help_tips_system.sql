/*
  # Create Help Tips and User Preferences System

  ## Overview
  This migration creates a comprehensive help tips system that provides
  contextual guidance to users throughout the application.

  ## New Tables

  ### 1. user_preferences
  Stores user-specific preferences including help tips settings
    - `id` (uuid, primary key)
    - `user_id` (uuid, unique) - References auth.users
    - `org_id` (uuid) - References organizations
    - `help_tips_enabled` (boolean, default true) - Master toggle for help tips
    - `tutorial_completed` (boolean, default false) - Has user completed initial tutorial
    - `last_help_shown_at` (timestamptz) - Last time a help tip was shown
    - `dismissed_tips` (text[]) - Array of tip IDs that user dismissed forever
    - `preferences` (jsonb) - Additional user preferences as JSON
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 2. help_tips
  Stores help tip content for different pages and workflows
    - `id` (uuid, primary key)
    - `tip_code` (text, unique) - Unique identifier for the tip
    - `page_name` (text) - Which page this tip appears on
    - `element_selector` (text) - CSS selector for target element
    - `tip_title` (text) - Title of the help tip
    - `tip_content` (text) - Main content of the tip
    - `tip_priority` (integer) - Priority order (1 = highest)
    - `display_after_seconds` (integer, default 60) - Seconds of inactivity before showing
    - `position` (text) - Preferred position (top, bottom, left, right, center)
    - `tip_type` (text) - Type of tip (info, warning, tutorial, feature)
    - `is_active` (boolean, default true) - Whether tip is currently active
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ### 3. help_tip_analytics
  Tracks help tip interactions for analytics
    - `id` (uuid, primary key)
    - `user_id` (uuid) - References auth.users
    - `org_id` (uuid) - References organizations
    - `tip_id` (uuid) - References help_tips
    - `shown_at` (timestamptz) - When tip was displayed
    - `dismissed` (boolean) - Was tip dismissed (temporary)
    - `dismissed_forever` (boolean) - Was tip dismissed permanently
    - `interaction_time_seconds` (integer) - How long user viewed tip

  ## Security
  - Enable RLS on all tables
  - Users can only read/update their own preferences
  - Help tips are readable by all authenticated users
  - Analytics are only accessible to super admins

  ## Important Notes
  - Help tips are enabled by default for new users
  - Tips show after 60 seconds of inactivity by default
  - Users have full control to disable or dismiss tips
*/

-- Create user_preferences table
CREATE TABLE IF NOT EXISTS user_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  help_tips_enabled boolean DEFAULT true,
  tutorial_completed boolean DEFAULT false,
  last_help_shown_at timestamptz,
  dismissed_tips text[] DEFAULT ARRAY[]::text[],
  preferences jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create help_tips table
CREATE TABLE IF NOT EXISTS help_tips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tip_code text UNIQUE NOT NULL,
  page_name text NOT NULL,
  element_selector text,
  tip_title text NOT NULL,
  tip_content text NOT NULL,
  tip_priority integer DEFAULT 10,
  display_after_seconds integer DEFAULT 60,
  position text DEFAULT 'center',
  tip_type text DEFAULT 'info',
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT valid_position CHECK (position IN ('top', 'bottom', 'left', 'right', 'center')),
  CONSTRAINT valid_tip_type CHECK (tip_type IN ('info', 'warning', 'tutorial', 'feature'))
);

-- Create help_tip_analytics table
CREATE TABLE IF NOT EXISTS help_tip_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  tip_id uuid NOT NULL REFERENCES help_tips(id) ON DELETE CASCADE,
  shown_at timestamptz DEFAULT now(),
  dismissed boolean DEFAULT false,
  dismissed_forever boolean DEFAULT false,
  interaction_time_seconds integer DEFAULT 0
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_org_id ON user_preferences(org_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_help_enabled ON user_preferences(help_tips_enabled) WHERE help_tips_enabled = true;

CREATE INDEX IF NOT EXISTS idx_help_tips_page_name ON help_tips(page_name);
CREATE INDEX IF NOT EXISTS idx_help_tips_tip_code ON help_tips(tip_code);
CREATE INDEX IF NOT EXISTS idx_help_tips_priority ON help_tips(tip_priority);
CREATE INDEX IF NOT EXISTS idx_help_tips_active ON help_tips(is_active) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_help_tip_analytics_user_id ON help_tip_analytics(user_id);
CREATE INDEX IF NOT EXISTS idx_help_tip_analytics_org_id ON help_tip_analytics(org_id);
CREATE INDEX IF NOT EXISTS idx_help_tip_analytics_tip_id ON help_tip_analytics(tip_id);
CREATE INDEX IF NOT EXISTS idx_help_tip_analytics_shown_at ON help_tip_analytics(shown_at DESC);

-- Enable RLS
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE help_tips ENABLE ROW LEVEL SECURITY;
ALTER TABLE help_tip_analytics ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_preferences
CREATE POLICY "Users can read own preferences"
  ON user_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own preferences"
  ON user_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own preferences"
  ON user_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- RLS Policies for help_tips (all authenticated users can read active tips)
CREATE POLICY "Authenticated users can read active help tips"
  ON help_tips FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Super admins can manage help tips"
  ON help_tips FOR ALL
  TO authenticated
  USING (is_super_admin(auth.uid()));

-- RLS Policies for help_tip_analytics
CREATE POLICY "Users can insert own analytics"
  ON help_tip_analytics FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Super admins can read all analytics"
  ON help_tip_analytics FOR SELECT
  TO authenticated
  USING (is_super_admin(auth.uid()));

-- Create function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_user_preferences_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Create triggers
CREATE TRIGGER update_user_preferences_updated_at
  BEFORE UPDATE ON user_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_user_preferences_updated_at();

CREATE TRIGGER update_help_tips_updated_at
  BEFORE UPDATE ON help_tips
  FOR EACH ROW
  EXECUTE FUNCTION update_user_preferences_updated_at();

-- Insert initial help tips content

-- Dashboard tips
INSERT INTO help_tips (tip_code, page_name, element_selector, tip_title, tip_content, tip_priority, position, tip_type) VALUES
('dashboard_welcome', 'dashboard', '.dashboard-container', 'Welcome to Scan2Tray!', 'This is your main dashboard. From here you can upload orders, scan items to trays, pack boxes, and manage your inventory. Click on any card to get started with that workflow.', 1, 'center', 'tutorial'),
('dashboard_stats', 'dashboard', '.stats-grid', 'Understanding Your Stats', 'These statistics show your current progress. Track pending items, items in trays, ready to box, and completed orders at a glance.', 2, 'top', 'info');

-- Upload Orders tips
INSERT INTO help_tips (tip_code, page_name, element_selector, tip_title, tip_content, tip_priority, position, tip_type) VALUES
('upload_csv_format', 'upload', '.upload-section', 'CSV Upload Instructions', 'Upload your orders using a CSV file. Required columns: User ID (customer username), Item Number (barcode), and Box Size. Optional: Tracking Number. Each row represents one item.', 1, 'center', 'tutorial'),
('upload_pdf_option', 'upload', '.pdf-upload', 'PDF Postage Upload', 'You can also upload Whatnot postage PDFs to automatically extract tracking numbers and match them to orders.', 2, 'bottom', 'feature');

-- Scan to Tray tips
INSERT INTO help_tips (tip_code, page_name, element_selector, tip_title, tip_content, tip_priority, position, tip_type) VALUES
('scan_tray_basics', 'scan-tray', '.scan-input', 'How to Scan to Tray', 'Scan or type the item barcode (Lot #). The system will automatically assign a tray location or use the order''s existing tray. For large items, use the "ON FLOOR" button.', 1, 'top', 'tutorial'),
('scan_tray_voice', 'scan-tray', '.voice-toggle', 'Voice Feedback', 'Enable voice feedback to hear confirmation of each scan, including tray number and remaining items. This helps you work hands-free!', 2, 'right', 'feature'),
('scan_tray_floor', 'scan-tray', '.floor-button', 'Floor Items', 'For items too large for trays, scan the item first, then click "ON FLOOR" to mark it. You''ll be reminded to collect floor items during packing.', 3, 'bottom', 'info');

-- Scan to Box tips
INSERT INTO help_tips (tip_code, page_name, element_selector, tip_title, tip_content, tip_priority, position, tip_type) VALUES
('scan_box_basics', 'scan-box', '.scan-input', 'Packing Workflow', 'Scan each item to pack it into a box. The system tracks which order you''re currently packing and will warn you if you scan an item from a different order.', 1, 'top', 'tutorial'),
('scan_box_tracking', 'scan-box', '.tracking-section', 'Tracking Verification', 'After completing a box, you''ll be prompted to verify the customer name matches your postage label. This prevents shipping errors!', 2, 'center', 'warning'),
('scan_box_reminder', 'scan-box', '.countdown-timer', '30-Second Reminder', 'If you pause for 30 seconds while packing, the system will announce the missing item numbers to help you find remaining items quickly.', 3, 'right', 'feature');

-- Item Management tips
INSERT INTO help_tips (tip_code, page_name, element_selector, tip_title, tip_content, tip_priority, position, tip_type) VALUES
('item_mgmt_search', 'item-management', '.search-input', 'Search and Filter', 'Use the search bar to find items by item number, customer name, or location. Use the filter dropdowns to view items by status or condition.', 1, 'top', 'info'),
('item_mgmt_edit', 'item-management', '.item-row', 'Edit Items', 'Click the edit icon on any item to manually change its status, location, condition, or add notes. All changes are logged in item history.', 2, 'center', 'tutorial'),
('item_mgmt_quick_scan', 'item-management', '.quick-scan', 'Quick Scan to Box', 'You can scan items directly from the Item Management page using the "Scan to Box" section at the top. This is useful for quick corrections or late additions.', 3, 'bottom', 'feature');

-- Settings tip
INSERT INTO help_tips (tip_code, page_name, element_selector, tip_title, tip_content, tip_priority, position, tip_type) VALUES
('settings_help_toggle', 'settings', '.help-tips-toggle', 'Control Help Tips', 'You can turn off these help tips anytime using this toggle. You can also reset the tutorial to see all tips again.', 1, 'right', 'info');

-- Create initial user preferences for existing users
INSERT INTO user_preferences (user_id, org_id, help_tips_enabled, tutorial_completed)
SELECT
  u.id,
  om.organization_id,
  true,
  false
FROM auth.users u
LEFT JOIN organization_members om ON om.user_id = u.id
WHERE NOT EXISTS (
  SELECT 1 FROM user_preferences up WHERE up.user_id = u.id
)
ON CONFLICT (user_id) DO NOTHING;
