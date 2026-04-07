-- ============================================================================
-- SCAN2TRAY DATA EXPORT
-- Exported from OLD database (hpuierheanowsoqecryb)
-- Date: 2025-11-20
-- 
-- This file contains ONLY the data (INSERT statements)
-- Run this file on a database that already has the schema created
-- Tables must be created in the correct order for foreign key constraints
-- ============================================================================

-- Disable triggers during import for performance
SET session_replication_role = 'replica';

-- ============================================================================
-- SUBSCRIPTION PLANS (2 rows)
-- ============================================================================

INSERT INTO subscription_plans (id, name, slug, description, price_monthly, price_yearly, is_active, sort_order, features, limits, trial_days, stripe_product_id, stripe_price_id, created_at, updated_at) VALUES
('4762a8e9-b22c-4009-ba65-4a862dfce196', 'Pro', 'pro', 'Complete scanning solution with everything included. Start with 1 month free trial!', 39.99, NULL, true, 1, 
'["Scan2Tray - Scan items into tray locations","Scan2Box - Pack items into shipping boxes","Item Management - Track all inventory","Box Management - Organize shipping boxes","Reports & Analytics - Comprehensive insights","Warehouse Management - Multi-location support","Upload CSV/PDF - Bulk import orders","Broadcast Manager - Customer messaging","Whatnot Postage - Generate shipping labels","Barcode Generator - Create custom barcodes","Whatnot Product Lister - Automate listings","Unlimited orders and team members","Unlimited data retention","Priority email support"]'::jsonb,
'{"users":-1,"orders_per_month":-1,"api_calls_per_day":-1,"data_retention_days":-1,"warehouse_locations":-1,"csv_uploads_per_month":-1,"pdf_uploads_per_month":-1,"broadcast_messages_per_month":-1}'::jsonb,
30, 'prod_TS3iL66n8TNAhf', 'prod_TS3iL66n8TNAhf', '2025-11-13 21:07:34.087773+00', '2025-11-19 11:38:51.402306+00'),

('41617aa0-12c4-4e65-801d-2542c9ade70b', 'Lifetime', 'lifetime', 'Unlimited lifetime access for special owner accounts', 0.00, 0.00, true, 999,
'["Unlimited orders per month","Unlimited users","Unlimited data retention","Unlimited API calls","Unlimited PDF uploads","All Professional features","All Enterprise features","24/7 Priority support","Lifetime updates","VIP status","Early access to new features"]'::jsonb,
'{"users":-1,"orders_per_month":-1,"api_calls_per_day":-1,"data_retention_days":-1,"pdf_uploads_per_month":-1}'::jsonb,
0, NULL, NULL, '2025-11-13 21:08:56.318294+00', '2025-11-13 21:08:56.318294+00');

-- ============================================================================
-- ORGANIZATIONS (9 rows)
-- ============================================================================

INSERT INTO organizations (id, name, slug, industry, company_size, owner_id, is_legacy, created_at, updated_at) VALUES
('1764c897-7ff4-4e16-afcf-0bdfbe04ca73', 'Legacy Organization', 'legacy', NULL, NULL, NULL, true, '2025-11-13 21:06:34.860976+00', '2025-11-13 21:06:34.860976+00'),
('67d08b75-5467-4a39-88e7-0d98e0c336fd', 'Neilsen4Tools', 'neilsen4tools', NULL, NULL, NULL, false, '2025-11-13 21:08:56.318294+00', '2025-11-13 21:08:56.318294+00'),
('3b88ad8a-f485-428c-852a-9e0a98338cad', 'Hilton Hall', 'hilton-hall', NULL, NULL, NULL, false, '2025-11-13 21:08:56.318294+00', '2025-11-13 21:08:56.318294+00'),
('c7e73982-9716-46c1-9bda-7b53397c87d4', 'Bargain Depo', 'bargain-depo', NULL, NULL, NULL, false, '2025-11-14 14:27:36.246596+00', '2025-11-14 14:27:36.246596+00'),
('9e5bf639-c027-4b45-b791-e840b87c5c8d', 'Oddlysatisfyingvideos''s Organization', 'oddlysatisfyingvideos-9fdf0f5a', NULL, NULL, '825dc1da-668b-4a1d-b360-8989c3e8e58a', false, '2025-11-18 17:26:59.644671+00', '2025-11-18 17:26:59.644671+00'),
('2d54b7e5-df7c-42ee-b45e-c4d9bae2be63', 'Paul''s Organization', 'paul-30b45d71', NULL, NULL, '4a925c01-3ee1-4284-840d-c974b6f8d095', false, '2025-11-19 10:59:38.55988+00', '2025-11-19 10:59:38.55988+00'),
('14013c77-1193-4ce6-884c-783f6ea6cd6c', 'Paul''s Organization', 'paul-ca2a21ff', NULL, NULL, 'fe0edef5-a3ab-4f7c-86f6-af06cf735c34', false, '2025-11-19 11:16:31.08409+00', '2025-11-19 11:16:31.08409+00'),
('49062d6e-dbac-4fc4-924f-dd6523e548b3', 'Phinett10''s Organization', 'phinett10-e64b0fff', NULL, NULL, '2eb23613-e0ac-48c2-989e-4eb6cd89974b', false, '2025-11-19 11:40:44.32458+00', '2025-11-19 11:40:44.32458+00'),
('3c8d2599-b640-4343-8fe4-4e6102a4589e', 'Defiph10''s Organization', 'defiph10-9140f5fc', NULL, NULL, '761531db-77d7-4346-9916-9de270cb48a1', false, '2025-11-19 11:50:21.741391+00', '2025-11-19 11:50:21.741391+00');

-- ============================================================================
-- ORGANIZATION SUBSCRIPTIONS (6 rows)
-- Note: References organizations and subscription_plans
-- ============================================================================

INSERT INTO organization_subscriptions (id, org_id, plan_id, status, billing_cycle, current_period_start, current_period_end, cancel_at_period_end, canceled_at, trial_start, trial_end, stripe_customer_id, stripe_subscription_id, stripe_price_id, stripe_product_id, last_invoice_id, default_payment_method, created_at, updated_at) VALUES
('081fc1dc-1e56-4946-81c9-40dcaa0061ad', '67d08b75-5467-4a39-88e7-0d98e0c336fd', '41617aa0-12c4-4e65-801d-2542c9ade70b', 'active', 'yearly', '2025-11-13 21:08:56.318294+00', '2100-12-31 23:59:59+00', false, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2025-11-13 21:08:56.318294+00', '2025-11-13 21:08:56.318294+00'),
('155d83e3-d602-4ddf-8cdc-a42b877abac9', '3b88ad8a-f485-428c-852a-9e0a98338cad', '41617aa0-12c4-4e65-801d-2542c9ade70b', 'active', 'yearly', '2025-11-13 21:08:56.318294+00', '2100-12-31 23:59:59+00', false, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2025-11-13 21:08:56.318294+00', '2025-11-13 21:08:56.318294+00'),
('3df7e3a9-0fbc-4a6d-9834-07779ef9aaca', 'c7e73982-9716-46c1-9bda-7b53397c87d4', '41617aa0-12c4-4e65-801d-2542c9ade70b', 'active', 'yearly', '2025-11-14 14:27:36.246596+00', '2100-12-31 23:59:59+00', false, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2025-11-14 14:27:36.246596+00', '2025-11-14 14:27:36.246596+00'),
('fd897b2e-d21d-4a20-8c4e-dec37483e712', '9e5bf639-c027-4b45-b791-e840b87c5c8d', '4762a8e9-b22c-4009-ba65-4a862dfce196', 'trialing', 'monthly', '2025-11-18 17:26:59.644671+00', '2025-12-18 17:26:59.644671+00', false, NULL, '2025-11-18 17:26:59.644671+00', '2025-12-18 17:26:59.644671+00', NULL, NULL, NULL, NULL, NULL, NULL, '2025-11-18 17:26:59.644671+00', '2025-11-18 17:26:59.644671+00'),
('62673964-2660-432d-8690-5bf79d899545', '2d54b7e5-df7c-42ee-b45e-c4d9bae2be63', '4762a8e9-b22c-4009-ba65-4a862dfce196', 'trialing', 'monthly', '2025-11-19 10:59:38.55988+00', '2025-12-19 10:59:38.55988+00', false, NULL, '2025-11-19 10:59:38.55988+00', '2025-12-19 10:59:38.55988+00', NULL, NULL, NULL, NULL, NULL, NULL, '2025-11-19 10:59:38.55988+00', '2025-11-19 10:59:38.55988+00'),
('0c2101c9-ab13-4b23-8796-f712b2b50145', '14013c77-1193-4ce6-884c-783f6ea6cd6c', '4762a8e9-b22c-4009-ba65-4a862dfce196', 'trialing', 'monthly', '2025-11-19 11:16:31.08409+00', '2025-12-19 11:16:31.08409+00', false, NULL, '2025-11-19 11:16:31.08409+00', '2025-12-19 11:16:31.08409+00', NULL, NULL, NULL, NULL, NULL, NULL, '2025-11-19 11:16:31.08409+00', '2025-11-19 11:16:31.08409+00');

-- ============================================================================
-- CHATBOT SETTINGS (1 row)
-- ============================================================================

INSERT INTO chatbot_settings (id, is_enabled, openai_api_key, openai_model, temperature, system_prompt, max_tokens, updated_by, updated_at) VALUES
('c1d88cef-c565-473a-ba33-1590a407e1d5', true, 'OPENAI_API_KEY_REDACTED', 
'gpt-4o-mini', 0.7, 
'You are a helpful and friendly customer service assistant for Scan2Tray, an all-in-one Whatnot order management system.

Scan2Tray helps Whatnot sellers eliminate shipping mistakes and save hours of time with:

**Core Features:**
- Scan2Tray: Scan items into tray locations with AI guidance
- Scan2Box: Pack items into boxes with 100% accuracy verification
- Smart Order Management: Upload CSV/PDF files from Whatnot
- Real-time Inventory Tracking: Track all items and boxes
- Warehouse Management: Multi-location support
- Mobile Support: Full mobile interface for warehouse operations

**Advanced Features:**
- Whatnot Integration: Auto-responder, product lister, postage label extraction
- Reports & Analytics: Comprehensive insights and custom reports
- Broadcast Manager: Customer communication system
- Barcode Generator: Create custom barcodes
- Team Collaboration: Multi-user support

**Pricing:**
- Pro Plan: £39.99/month with 1 month free trial
- Includes all features, unlimited orders, unlimited team members
- Cancel anytime

**How It Works:**
1. Upload Whatnot postage labels (PDF or CSV)
2. AI processes and sorts orders by customer
3. Scan items to trays - AI tells you which tray for each item
4. Scan items to boxes - AI verifies 100% accuracy
5. Scan postage label - AI confirms correct label on correct box
6. Ship with confidence - zero wrong orders

Always be helpful, concise, and guide users to the right features. For technical issues, provide step-by-step solutions. For prospects, highlight the 1-month free trial and time savings.',
1500, NULL, '2025-11-17 10:49:40.185+00');

-- ============================================================================
-- NOTE: Large tables with many rows (orders, items, scan_logs, item_history)
-- are NOT included in this static SQL file due to size (1227 items, 221 orders)
-- 
-- To export full data, use pg_dump or custom export scripts
-- Example: pg_dump -h <host> -U postgres -d postgres -t orders --data-only
-- ============================================================================

-- Re-enable triggers
SET session_replication_role = 'origin';

-- ============================================================================
-- SUMMARY
-- Tables exported with data:
-- - subscription_plans (2 rows)
-- - organizations (9 rows) 
-- - organization_subscriptions (6 rows)
-- - chatbot_settings (1 row)
--
-- Tables with data NOT exported (too large for static SQL):
-- - orders (221 rows)
-- - items (1227 rows)
-- - scan_logs (102 rows)
-- - item_history (99 rows)
-- - organization_members (8 rows)
-- - user_profiles (8 rows)
-- - user_preferences (8 rows)
-- - help_tips (14 rows)
-- - chatbot_knowledge_base (6 rows)
-- - bin_counters (4 rows)
-- - usage_tracking (32 rows)
-- - support_conversations (2 rows)
-- - support_messages (26 rows)
-- ============================================================================
