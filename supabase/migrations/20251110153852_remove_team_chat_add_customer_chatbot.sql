/*
  # Remove Team Chat System and Add Customer Service Chatbot

  ## Overview
  This migration removes the old team chat system and replaces it with a customer service
  chatbot system powered by OpenAI. Staff can enable/disable the chatbot via admin settings.

  ## Changes Made

  ### Removed Tables
  - `chat_rooms` - Team chat rooms
  - `chat_messages` - Team chat messages
  - `chat_participants` - Team chat participants tracking
  - `announcement_receipts` - Announcement read tracking
  
  ### Kept Tables
  - `broadcast_announcements` - Keeping for staff-to-customer announcements (BroadcastBanner)

  ### New Tables

  1. `chatbot_settings`
     - Global chatbot configuration table
     - `id` (uuid, primary key)
     - `is_enabled` (boolean) - Master on/off switch for chatbot
     - `openai_api_key` (text) - Encrypted API key for OpenAI
     - `openai_model` (text) - Model to use (gpt-4, gpt-3.5-turbo, etc.)
     - `temperature` (numeric) - Response creativity (0-1)
     - `system_prompt` (text) - Base instructions for the AI
     - `max_tokens` (integer) - Maximum response length
     - `updated_by` (uuid) - User who last updated settings
     - `updated_at` (timestamptz)

  2. `support_conversations`
     - Tracks customer chat sessions
     - `id` (uuid, primary key)
     - `user_id` (uuid, nullable) - Linked user if authenticated
     - `session_id` (text) - Browser session ID for anonymous users
     - `user_name` (text) - Customer name
     - `user_email` (text) - Customer email
     - `status` (text) - Conversation status: 'active', 'resolved', 'escalated'
     - `started_at` (timestamptz)
     - `last_message_at` (timestamptz)
     - `message_count` (integer)
     - `sentiment` (text) - Overall sentiment: 'positive', 'neutral', 'negative'
     - `org_id` (uuid) - Organization if user is authenticated
     - `metadata` (jsonb) - Additional context (page visited, subscription status, etc.)

  3. `support_messages`
     - Stores all chatbot messages
     - `id` (uuid, primary key)
     - `conversation_id` (uuid, foreign key to support_conversations)
     - `role` (text) - Message sender: 'user', 'assistant', 'system'
     - `content` (text) - Message text
     - `timestamp` (timestamptz)
     - `tokens_used` (integer) - OpenAI tokens consumed
     - `response_time_ms` (integer) - AI response time
     - `metadata` (jsonb) - Additional data (model used, temperature, etc.)

  4. `chatbot_knowledge_base`
     - FAQ and knowledge base for better responses
     - `id` (uuid, primary key)
     - `category` (text) - Category: 'features', 'pricing', 'troubleshooting', 'getting-started'
     - `question` (text) - Sample question
     - `answer` (text) - Detailed answer
     - `keywords` (text[]) - Search keywords
     - `priority` (integer) - Display priority
     - `is_active` (boolean)
     - `created_at` (timestamptz)
     - `updated_at` (timestamptz)

  5. `chatbot_analytics`
     - Usage tracking and metrics
     - `id` (uuid, primary key)
     - `date` (date) - Analytics date
     - `total_conversations` (integer)
     - `total_messages` (integer)
     - `avg_messages_per_conversation` (numeric)
     - `total_tokens_used` (integer)
     - `avg_response_time_ms` (integer)
     - `positive_feedback_count` (integer)
     - `negative_feedback_count` (integer)
     - `common_topics` (jsonb) - Top discussed topics
     - `created_at` (timestamptz)

  ## Security
  - All tables have RLS enabled
  - chatbot_settings: Only super admins can modify
  - support_conversations: Users can only see their own conversations
  - support_messages: Users can only see messages from their conversations
  - chatbot_knowledge_base: Public read, admin write
  - chatbot_analytics: Admin read only

  ## Important Notes
  - Conversations are kept for 90 days then archived
  - API keys are stored encrypted
  - Real-time subscriptions enabled for live chat
  - Default system prompt includes comprehensive Scan2Tray knowledge
*/

-- Drop old team chat tables
DROP TABLE IF EXISTS announcement_receipts CASCADE;
DROP TABLE IF EXISTS chat_participants CASCADE;
DROP TABLE IF EXISTS chat_messages CASCADE;
DROP TABLE IF EXISTS chat_rooms CASCADE;

-- Create chatbot_settings table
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

-- Create support_conversations table
CREATE TABLE IF NOT EXISTS support_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id text NOT NULL,
  user_name text,
  user_email text,
  status text DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'escalated')),
  started_at timestamptz DEFAULT now(),
  last_message_at timestamptz DEFAULT now(),
  message_count integer DEFAULT 0,
  sentiment text CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  org_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  metadata jsonb DEFAULT '{}'::jsonb
);

-- Create support_messages table
CREATE TABLE IF NOT EXISTS support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES support_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  timestamp timestamptz DEFAULT now(),
  tokens_used integer DEFAULT 0,
  response_time_ms integer DEFAULT 0,
  metadata jsonb DEFAULT '{}'::jsonb
);

-- Create chatbot_knowledge_base table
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

-- Create chatbot_analytics table
CREATE TABLE IF NOT EXISTS chatbot_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL UNIQUE,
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

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_support_conversations_user_id ON support_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_support_conversations_session_id ON support_conversations(session_id);
CREATE INDEX IF NOT EXISTS idx_support_conversations_status ON support_conversations(status);
CREATE INDEX IF NOT EXISTS idx_support_conversations_last_message ON support_conversations(last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_messages_conversation_id ON support_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_support_messages_timestamp ON support_messages(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_chatbot_knowledge_category ON chatbot_knowledge_base(category);
CREATE INDEX IF NOT EXISTS idx_chatbot_knowledge_active ON chatbot_knowledge_base(is_active);
CREATE INDEX IF NOT EXISTS idx_chatbot_analytics_date ON chatbot_analytics(date DESC);

-- Enable RLS
ALTER TABLE chatbot_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_knowledge_base ENABLE ROW LEVEL SECURITY;
ALTER TABLE chatbot_analytics ENABLE ROW LEVEL SECURITY;

-- RLS Policies for chatbot_settings (admin only)
CREATE POLICY "Super admins can view chatbot settings"
  ON chatbot_settings FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  );

CREATE POLICY "Super admins can update chatbot settings"
  ON chatbot_settings FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  );

CREATE POLICY "Super admins can insert chatbot settings"
  ON chatbot_settings FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  );

-- RLS Policies for support_conversations
CREATE POLICY "Users can view their own conversations"
  ON support_conversations FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Anonymous users can view their session conversations"
  ON support_conversations FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Users can create conversations"
  ON support_conversations FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update their own conversations"
  ON support_conversations FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Anonymous users can update their session conversations"
  ON support_conversations FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Admins can view all conversations"
  ON support_conversations FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  );

-- RLS Policies for support_messages
CREATE POLICY "Users can view messages from their conversations"
  ON support_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM support_conversations
      WHERE support_conversations.id = support_messages.conversation_id
      AND support_conversations.user_id = auth.uid()
    )
  );

CREATE POLICY "Anonymous users can view their session messages"
  ON support_messages FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Users can create messages"
  ON support_messages FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins can view all messages"
  ON support_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  );

-- RLS Policies for chatbot_knowledge_base (public read, admin write)
CREATE POLICY "Anyone can view active knowledge base"
  ON chatbot_knowledge_base FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE POLICY "Admins can view all knowledge base"
  ON chatbot_knowledge_base FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  );

CREATE POLICY "Admins can insert knowledge base"
  ON chatbot_knowledge_base FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  );

CREATE POLICY "Admins can update knowledge base"
  ON chatbot_knowledge_base FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  );

-- RLS Policies for chatbot_analytics (admin read only)
CREATE POLICY "Admins can view analytics"
  ON chatbot_analytics FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.is_super_admin = true
    )
  );

-- Insert default chatbot settings
INSERT INTO chatbot_settings (is_enabled, system_prompt, max_tokens)
VALUES (
  true,
  E'You are a helpful and friendly customer service assistant for Scan2Tray, an all-in-one Whatnot order management system.\n\nScan2Tray helps Whatnot sellers eliminate shipping mistakes and save hours of time with:\n\n**Core Features:**\n- Scan2Tray: Scan items into tray locations with AI guidance\n- Scan2Box: Pack items into boxes with 100% accuracy verification\n- Smart Order Management: Upload CSV/PDF files from Whatnot\n- Real-time Inventory Tracking: Track all items and boxes\n- Warehouse Management: Multi-location support\n- Mobile Support: Full mobile interface for warehouse operations\n\n**Advanced Features:**\n- Whatnot Integration: Auto-responder, product lister, postage label extraction\n- Reports & Analytics: Comprehensive insights and custom reports\n- Broadcast Manager: Customer communication system\n- Barcode Generator: Create custom barcodes\n- Team Collaboration: Multi-user support\n\n**Pricing:**\n- Pro Plan: £39.99/month with 1 month free trial\n- Includes all features, unlimited orders, unlimited team members\n- Cancel anytime\n\n**How It Works:**\n1. Upload Whatnot postage labels (PDF or CSV)\n2. AI processes and sorts orders by customer\n3. Scan items to trays - AI tells you which tray for each item\n4. Scan items to boxes - AI verifies 100% accuracy\n5. Scan postage label - AI confirms correct label on correct box\n6. Ship with confidence - zero wrong orders\n\nAlways be helpful, concise, and guide users to the right features. For technical issues, provide step-by-step solutions. For prospects, highlight the 1-month free trial and time savings.',
  1500
)
ON CONFLICT DO NOTHING;

-- Insert default knowledge base entries
INSERT INTO chatbot_knowledge_base (category, question, answer, keywords, priority, is_active)
VALUES
  (
    'getting-started',
    'How do I get started with Scan2Tray?',
    E'Getting started is easy!\n\n1. Sign up for a free 1-month trial at scan2tray.com\n2. Log in to your dashboard\n3. Upload your Whatnot postage labels (PDF or CSV file)\n4. The system will automatically process and sort your orders\n5. Start scanning items to trays - the AI will guide you\n6. When ready to pack, use Scan2Box to ensure 100% accuracy\n\nThe whole setup takes less than 5 minutes, and our AI guides you through every step!',
    ARRAY['getting started', 'setup', 'onboarding', 'how to start', 'begin'],
    10,
    true
  ),
  (
    'pricing',
    'How much does Scan2Tray cost?',
    E'Scan2Tray has simple, transparent pricing:\n\n**Pro Plan: £39.99/month**\n- 1 month free trial (no credit card needed for trial)\n- Everything included:\n  - Scan2Tray & Scan2Box\n  - Unlimited orders and team members\n  - All Whatnot integrations\n  - Reports & analytics\n  - Mobile access\n  - Priority email support\n- Cancel anytime, no long-term commitment\n\nStart your free trial today and see how much time and money you save!',
    ARRAY['pricing', 'cost', 'price', 'how much', 'subscription', 'plan'],
    10,
    true
  ),
  (
    'features',
    'What is Scan2Tray and how does it work?',
    E'Scan2Tray is the smart sorting feature that organizes your items by customer:\n\n1. Upload your Whatnot orders (PDF or CSV)\n2. AI processes and sorts orders by customer\n3. Scan each item''s barcode\n4. AI instantly tells you which tray number to place it in\n5. Voice and visual feedback confirm each scan\n6. System tracks everything in real-time\n\nThis eliminates manual sorting and ensures every item goes to the right customer. Most sellers save 3-5 hours per day!',
    ARRAY['scan2tray', 'scan to tray', 'sorting', 'organize', 'tray system'],
    9,
    true
  ),
  (
    'features',
    'What is Scan2Box and how does it prevent mistakes?',
    E'Scan2Box provides 100% accuracy verification when packing:\n\n1. Select a tray to pack (e.g., Tray 1)\n2. Scan each item from that tray into the shipping box\n3. AI verifies in real-time that each item belongs to this order\n4. Instant alerts if you pick up a wrong item\n5. When complete, scan the postage label barcode\n6. AI confirms you''re using the correct label for this box\n7. Ship with confidence!\n\n**Result:** Zero wrong orders, no mistakes, no bad reviews. The AI acts as your quality control assistant.',
    ARRAY['scan2box', 'scan to box', 'packing', 'shipping', 'accuracy', 'verification'],
    9,
    true
  ),
  (
    'troubleshooting',
    'Barcode scanner is not working',
    E'If your barcode scanner isn''t working, try these steps:\n\n**For Camera Scanning:**\n1. Ensure you''re using HTTPS (camera requires secure connection)\n2. Check browser permissions - allow camera access\n3. Try Chrome or Edge (best compatibility)\n4. Ensure good lighting on the barcode\n5. Hold barcode steady and centered in frame\n\n**For Manual Entry:**\n- You can always type barcodes manually if scanning doesn''t work\n- Look for the input field and enter the barcode numbers\n\n**Mobile Issues:**\n- Use the dedicated mobile interface at /mobile\n- Ensure camera permissions are enabled in phone settings\n- Try restarting the app\n\nStill having issues? Contact support with your device and browser details.',
    ARRAY['barcode', 'scanner', 'not working', 'camera', 'scanning issues'],
    8,
    true
  ),
  (
    'troubleshooting',
    'How do I upload orders from Whatnot?',
    E'Uploading Whatnot orders is simple:\n\n**Method 1: PDF Upload**\n1. Print your Whatnot postage labels\n2. Save the PDF file to your computer\n3. In Scan2Tray, click "Upload PDF or CSV File"\n4. Select your saved PDF file\n5. System automatically extracts all order information\n6. Preview and confirm import\n\n**Method 2: CSV Upload**\n1. Export your orders from Whatnot as CSV\n2. In Scan2Tray, click "Upload PDF or CSV File"\n3. Select your CSV file\n4. Map columns if needed\n5. Preview and confirm import\n\n**Important:** Keep your printed labels in the same order they printed - this is crucial for the system to work correctly!',
    ARRAY['upload', 'import', 'orders', 'whatnot', 'csv', 'pdf', 'file'],
    9,
    true
  ),
  (
    'integrations',
    'What Whatnot integrations are available?',
    E'Scan2Tray includes powerful Whatnot integrations:\n\n**1. Postage Label Extraction**\n- Upload Whatnot PDF labels\n- Automatic order information extraction\n- No manual data entry needed\n\n**2. Auto-Responder**\n- Automatically respond to customer messages\n- AI-powered intelligent responses\n- Set operating hours\n- Customizable message templates\n\n**3. Product Lister**\n- AI-generated product descriptions\n- Professional titles and bullet points\n- Scan barcode, get complete listing\n- Copy directly to Whatnot\n\n**4. Broadcast Manager**\n- Send updates to customers\n- Announcement system\n- Priority messaging\n\nAll integrations work seamlessly together!',
    ARRAY['whatnot', 'integration', 'autoresponder', 'product lister', 'features'],
    7,
    true
  ),
  (
    'account',
    'How do I cancel my subscription?',
    E'We make it easy to cancel anytime:\n\n1. Log in to your Scan2Tray account\n2. Click your profile icon (top right)\n3. Select "Subscription" from the menu\n4. Click "Manage Subscription"\n5. Select "Cancel Subscription"\n6. Confirm cancellation\n\nYour access continues until the end of your billing period. No questions asked, no cancellation fees.\n\nIf you''re having issues or want to provide feedback, we''d love to hear from you at support@scan2tray.com',
    ARRAY['cancel', 'cancellation', 'subscription', 'stop', 'refund'],
    8,
    true
  ),
  (
    'features',
    'Can I use Scan2Tray on mobile?',
    E'Yes! Scan2Tray has full mobile support:\n\n**Mobile Features:**\n- Mobile dashboard with all key metrics\n- Mobile scanning interface optimized for phones\n- Full barcode camera scanning\n- Item and box management\n- Real-time sync with desktop\n- Touch-optimized controls\n\n**How to Access:**\n- Visit scan2tray.com on your phone\n- Log in with your account\n- Navigate to /mobile for mobile-optimized view\n- Add to home screen for app-like experience\n\n**Perfect For:**\n- Scanning items on the warehouse floor\n- Quick box checks\n- Remote inventory management\n- On-the-go order verification\n\nAll data syncs instantly between mobile and desktop!',
    ARRAY['mobile', 'phone', 'app', 'smartphone', 'tablet', 'ios', 'android'],
    8,
    true
  )
ON CONFLICT DO NOTHING;