-- =====================================================
-- SCAN2TRAY DATABASE MIGRATION - ESSENTIAL DATA
-- =====================================================
-- This file contains essential configuration data
-- Run AFTER schema creation (01-complete-schema.sql)
-- =====================================================

-- ====================
-- SUBSCRIPTION PLANS
-- ====================

INSERT INTO subscription_plans (id, name, slug, description, price_monthly, price_yearly, is_active, sort_order, features, limits, trial_days, stripe_product_id, stripe_price_id, created_at, updated_at) VALUES
('4762a8e9-b22c-4009-ba65-4a862dfce196'::uuid, 'Pro', 'pro', 'Complete scanning solution with everything included. Start with 1 month free trial!', 39.99, NULL, true, 1, '["Scan2Tray - Scan items into tray locations", "Scan2Box - Pack items into shipping boxes", "Item Management - Track all inventory", "Box Management - Organize shipping boxes", "Reports & Analytics - Comprehensive insights", "Warehouse Management - Multi-location support", "Upload CSV/PDF - Bulk import orders", "Broadcast Manager - Customer messaging", "Whatnot Postage - Generate shipping labels", "Barcode Generator - Create custom barcodes", "Whatnot Product Lister - Automate listings", "Unlimited orders and team members", "Unlimited data retention", "Priority email support"]'::jsonb, '{"users": -1, "orders_per_month": -1, "api_calls_per_day": -1, "data_retention_days": -1, "warehouse_locations": -1, "csv_uploads_per_month": -1, "pdf_uploads_per_month": -1, "broadcast_messages_per_month": -1}'::jsonb, 30, 'prod_TS3iL66n8TNAhf', 'prod_TS3iL66n8TNAhf', '2025-11-13 21:07:34.087773+00'::timestamptz, '2025-11-19 11:38:51.402306+00'::timestamptz),
('41617aa0-12c4-4e65-801d-2542c9ade70b'::uuid, 'Lifetime', 'lifetime', 'Unlimited lifetime access for special owner accounts', 0.00, 0.00, true, 999, '["Unlimited orders per month", "Unlimited users", "Unlimited data retention", "Unlimited API calls", "Unlimited PDF uploads", "All Professional features", "All Enterprise features", "24/7 Priority support", "Lifetime updates", "VIP status", "Early access to new features"]'::jsonb, '{"users": -1, "orders_per_month": -1, "api_calls_per_day": -1, "data_retention_days": -1, "pdf_uploads_per_month": -1}'::jsonb, 0, NULL, NULL, '2025-11-13 21:08:56.318294+00'::timestamptz, '2025-11-13 21:08:56.318294+00'::timestamptz)
ON CONFLICT (id) DO UPDATE SET updated_at = EXCLUDED.updated_at;

-- ====================
-- CHATBOT SETTINGS
-- ====================

-- Note: You'll need to add your OpenAI API key after migration
INSERT INTO chatbot_settings (id, is_enabled, openai_api_key, openai_model, temperature, system_prompt, max_tokens, updated_at) VALUES
(gen_random_uuid(), true, NULL, 'gpt-4o-mini', 0.7, 'You are a helpful customer service assistant for Scan2Tray, a Whatnot order management system. Help customers with features, troubleshooting, and questions about the platform.', 1000, now())
ON CONFLICT DO NOTHING;

-- ====================
-- CHATBOT KNOWLEDGE BASE
-- ====================

INSERT INTO chatbot_knowledge_base (id, category, question, answer, keywords, priority, is_active, created_at, updated_at) VALUES
(gen_random_uuid(), 'getting-started', 'What is Scan2Tray?', E'Scan2Tray is a comprehensive order fulfillment system designed specifically for Whatnot sellers. It helps you:\n\n- Upload orders from Whatnot (CSV or PDF)\n- Scan items into tray locations for organized storage\n- Pack items into boxes with verification\n- Generate shipping labels\n- Track inventory and manage warehouse locations\n- Automate customer communications\n- List products on Whatnot efficiently\n\nThe system streamlines your entire fulfillment workflow from order import to shipment.', ARRAY['what is', 'about', 'introduction', 'overview'], 10, true, now(), now()),

(gen_random_uuid(), 'features', 'How do I upload orders?', E'You can upload orders in two ways:\n\n1. **CSV Upload**: Click "Upload Orders" → Select your CSV file from Whatnot with columns: User ID, Item Number, Box Size, Tracking Number (optional)\n\n2. **PDF Upload**: Use "Whatnot Postage" → Upload Whatnot''s postage PDF to automatically extract orders and shipping info\n\nBoth methods will create orders and items ready for scanning into trays.', ARRAY['upload', 'orders', 'csv', 'pdf', 'import'], 9, true, now(), now()),

(gen_random_uuid(), 'features', 'How does Scan to Tray work?', E'Scan to Tray assigns items to tray locations:\n\n1. Go to "Scan to Tray" page\n2. Scan or enter an item barcode\n3. System finds the order and assigns a tray location automatically\n4. Physical put the item in that tray\n5. Repeat for all items\n\nItems from the same customer go to the same tray. Large items can be marked as "floor items" for separate storage.', ARRAY['scan', 'tray', 'scanning', 'location'], 9, true, now(), now()),

(gen_random_uuid(), 'features', 'How does Scan to Box work?', E'Scan to Box packs orders for shipping:\n\n1. Go to "Scan to Box" page\n2. Select an order that''s "Ready to Box"\n3. System shows which tray(s) contain the items\n4. Scan each item to verify it matches the order\n5. System prevents packing wrong items\n6. Enter tracking number when prompted\n7. Mark order complete\n\nThis ensures accuracy and prevents shipping errors.', ARRAY['scan', 'box', 'pack', 'shipping', 'verify'], 9, true, now(), now()),

(gen_random_uuid(), 'pricing', 'How much does Scan2Tray cost?', E'Scan2Tray costs £39.99/month with a 1-month free trial.\n\n**What''s Included:**\n- All features (no tiers or upsells)\n- Unlimited orders and items\n- Unlimited team members\n- Unlimited warehouse locations\n- Priority email support\n- All future updates included\n\n**Free Trial:**\n- Full access for 1 month\n- Credit card required\n- Cancel anytime, no questions asked\n- No charges until trial ends', ARRAY['price', 'cost', 'subscription', 'plan', 'trial'], 8, true, now(), now()),

(gen_random_uuid(), 'account', 'How do I cancel my subscription?', E'We make it easy to cancel anytime:\n\n1. Log in to your Scan2Tray account\n2. Click your profile icon (top right)\n3. Select "Subscription" from the menu\n4. Click "Manage Subscription"\n5. Select "Cancel Subscription"\n6. Confirm cancellation\n\nYour access continues until the end of your billing period. No questions asked, no cancellation fees.\n\nIf you''re having issues or want to provide feedback, we''d love to hear from you at hello@scan2tray.com', ARRAY['cancel', 'cancellation', 'subscription', 'stop', 'refund'], 8, true, now(), now())
ON CONFLICT DO NOTHING;

-- ====================
-- HELP TIPS (Sample - Add more as needed)
-- ====================

INSERT INTO help_tips (id, tip_code, page_name, element_selector, tip_title, tip_content, tip_priority, display_after_seconds, position, tip_type, is_active, created_at, updated_at) VALUES
(gen_random_uuid(), 'dashboard-welcome', 'dashboard', NULL, 'Welcome to Scan2Tray!', 'This is your dashboard. View order progress, scan items, and manage your warehouse all from here.', 1, 2, 'center', 'tutorial', true, now(), now()),
(gen_random_uuid(), 'upload-orders-intro', 'upload-orders', NULL, 'Upload Your Orders', 'Upload orders via CSV or PDF. The system will parse them and create items ready for scanning.', 2, 3, 'center', 'tutorial', true, now(), now()),
(gen_random_uuid(), 'scan-to-tray-intro', 'scan-to-tray', NULL, 'Scan Items to Trays', 'Scan item barcodes to assign them to tray locations. Items from the same customer automatically go to the same tray.', 3, 3, 'center', 'tutorial', true, now(), now())
ON CONFLICT (tip_code) DO NOTHING;

-- ====================
-- NOTES FOR MIGRATION
-- ====================

-- After running this file, you'll need to:
-- 1. Migrate auth.users (see migration guide)
-- 2. Migrate your organization data (see 04-organizations-data.sql)
-- 3. Migrate transactional data (orders, items, etc.) if needed
-- 4. Update Stripe webhook endpoints
-- 5. Redeploy Edge Functions
-- 6. Test thoroughly before switching over

