-- ============================================================================
-- SCAN2TRAY RLS-PROTECTED TABLES EXPORT
-- Exported from OLD database (hpuierheanowsoqecryb)
-- Date: 2025-11-20
--
-- These tables were not accessible via anon key due to RLS policies
-- Exported using service-level access
--
-- Tables included:
-- - organization_members (8 rows)
-- - user_profiles (8 rows)
-- - user_preferences (8 rows)
-- - bin_counters (4 rows)
-- - help_tips (14 rows)
-- ============================================================================

SET session_replication_role = 'replica';

-- ============================================================================
-- ORGANIZATION_MEMBERS (8 rows)
-- ============================================================================

INSERT INTO organization_members (id, org_id, user_id, role, invited_by, invited_at, joined_at, status) VALUES
('58609dd5-d57c-43f7-8868-59c648475f80', '67d08b75-5467-4a39-88e7-0d98e0c336fd', '71dca93b-056e-4eb6-b35a-084fbcc86d7d', 'owner', NULL, '2025-11-13 21:13:59.755886+00', '2025-11-13 21:15:16.91973+00', 'active'),
('732796b9-aad1-4188-88e8-8ec2d2f5f145', '3b88ad8a-f485-428c-852a-9e0a98338cad', '9b8f06ac-d43d-4b53-b652-d64ac8f13823', 'owner', NULL, '2025-11-14 14:18:40.207978+00', '2025-11-14 14:18:40.207978+00', 'active'),
('1c2d17cc-cc68-4d86-a773-80138064a8ab', 'c7e73982-9716-46c1-9bda-7b53397c87d4', '2f4715ca-b282-4c04-9be9-f7d051b2b763', 'owner', NULL, '2025-11-14 14:31:57.650385+00', '2025-11-14 14:31:57.650385+00', 'active'),
('11de1631-e622-4ae3-a14d-b9d298ab8354', '9e5bf639-c027-4b45-b791-e840b87c5c8d', '825dc1da-668b-4a1d-b360-8989c3e8e58a', 'owner', NULL, '2025-11-18 17:26:59.644671+00', '2025-11-18 17:26:59.644671+00', 'active'),
('9a4e2d79-c641-4d2b-bc9f-6862b48b95d5', '2d54b7e5-df7c-42ee-b45e-c4d9bae2be63', '4a925c01-3ee1-4284-840d-c974b6f8d095', 'owner', NULL, '2025-11-19 10:59:38.55988+00', '2025-11-19 10:59:38.55988+00', 'active'),
('070326cf-b74b-49e5-a2e0-38022cd1740a', '14013c77-1193-4ce6-884c-783f6ea6cd6c', 'fe0edef5-a3ab-4f7c-86f6-af06cf735c34', 'owner', NULL, '2025-11-19 11:16:31.08409+00', '2025-11-19 11:16:31.08409+00', 'active'),
('af225b6d-6aea-4fd9-8a5f-bdf7f56ea105', '49062d6e-dbac-4fc4-924f-dd6523e548b3', '2eb23613-e0ac-48c2-989e-4eb6cd89974b', 'owner', NULL, '2025-11-19 11:40:44.32458+00', '2025-11-19 11:40:44.32458+00', 'active'),
('2f9ef557-ee95-4aa1-a112-1bae88882d0f', '3c8d2599-b640-4343-8fe4-4e6102a4589e', '761531db-77d7-4346-9916-9de270cb48a1', 'owner', NULL, '2025-11-19 11:50:21.741391+00', '2025-11-19 11:50:21.741391+00', 'active');

-- ============================================================================
-- USER_PROFILES (8 rows)
-- ============================================================================

INSERT INTO user_profiles (id, user_id, is_super_admin, email, full_name, last_login_at, created_at, updated_at) VALUES
('6eed0b59-2425-4c2c-a873-261810a377a8', '71dca93b-056e-4eb6-b35a-084fbcc86d7d', true, 'neilsen4tools@hotmail.co.uk', NULL, '2025-11-19 16:44:40.249449+00', '2025-11-13 21:13:59.755886+00', '2025-11-19 16:44:40.246364+00'),
('e10d227e-ac50-45db-98ad-c7a3b0ef711a', '9b8f06ac-d43d-4b53-b652-d64ac8f13823', false, 'rb@hiltonhall.co.uk', NULL, '2025-11-19 10:55:56.031141+00', '2025-11-14 14:18:40.207978+00', '2025-11-19 10:55:56.030919+00'),
('ef9d55f8-a5f2-4a91-a702-33f951ff1a4b', '2f4715ca-b282-4c04-9be9-f7d051b2b763', false, 'd.butlin26@gmail.com', NULL, '2025-11-18 16:57:14.69767+00', '2025-11-14 14:31:57.650385+00', '2025-11-18 16:57:14.696864+00'),
('8a3a629e-5825-4d83-a6f4-10a5ca680f3d', '825dc1da-668b-4a1d-b360-8989c3e8e58a', false, 'oddlysatisfyingvideos@outlook.com', NULL, '2025-11-18 17:26:59.740667+00', '2025-11-18 17:26:59.644671+00', '2025-11-18 17:26:59.739883+00'),
('cb74caa4-ef76-490c-8d93-953297526ce9', '4a925c01-3ee1-4284-840d-c974b6f8d095', false, 'paul@floordepot.co.uk', NULL, '2025-11-19 10:59:38.640103+00', '2025-11-19 10:59:38.55988+00', '2025-11-19 10:59:38.639908+00'),
('da09de0e-826a-4a66-ba5c-f6442514f17d', 'fe0edef5-a3ab-4f7c-86f6-af06cf735c34', false, 'paul@ukcreativedesigns.com', NULL, '2025-11-19 11:16:31.156319+00', '2025-11-19 11:16:31.08409+00', '2025-11-19 11:16:31.156188+00'),
('5a1a80bf-3ac5-41ac-847c-bd5c65a4f2b8', '2eb23613-e0ac-48c2-989e-4eb6cd89974b', false, 'phinett10@gmail.com', NULL, '2025-11-19 13:46:56.273+00', '2025-11-19 11:40:44.32458+00', '2025-11-19 13:46:56.272766+00'),
('a6364de7-20c6-49f6-9fe5-5048e0787686', '761531db-77d7-4346-9916-9de270cb48a1', false, 'defiph10@gmail.com', NULL, '2025-11-19 11:50:21.946384+00', '2025-11-19 11:50:21.741391+00', '2025-11-19 11:50:21.946224+00');

-- ============================================================================
-- USER_PREFERENCES (8 rows)
-- ============================================================================

INSERT INTO user_preferences (id, user_id, org_id, help_tips_enabled, tutorial_completed, last_help_shown_at, dismissed_tips, preferences, created_at, updated_at) VALUES
('af20247b-1736-451d-9b1e-8334b160cd58', '2f4715ca-b282-4c04-9be9-f7d051b2b763', 'c7e73982-9716-46c1-9bda-7b53397c87d4', false, false, NULL, ARRAY[]::text[], '{}'::jsonb, '2025-11-16 14:42:28.336436+00', '2025-11-17 08:35:55.283849+00'),
('c8a5a122-ae64-4e1d-bb3e-ce88330eb99a', '9b8f06ac-d43d-4b53-b652-d64ac8f13823', '3b88ad8a-f485-428c-852a-9e0a98338cad', false, false, NULL, ARRAY[]::text[], '{}'::jsonb, '2025-11-16 14:42:28.336436+00', '2025-11-17 08:36:33.621805+00'),
('06f48d88-d90b-4629-8569-961ef24e97cd', '71dca93b-056e-4eb6-b35a-084fbcc86d7d', '67d08b75-5467-4a39-88e7-0d98e0c336fd', false, false, NULL, ARRAY[]::text[], '{}'::jsonb, '2025-11-16 14:42:28.336436+00', '2025-11-17 19:14:15.115985+00'),
('d3fa73e4-9c49-4d31-b1d7-1d422e50bdf8', '825dc1da-668b-4a1d-b360-8989c3e8e58a', NULL, true, false, NULL, ARRAY[]::text[], '{}'::jsonb, '2025-11-18 17:27:00.143028+00', '2025-11-18 17:27:00.143028+00'),
('8e3cfc61-0163-426c-8eb8-1d32d5ece6d5', '4a925c01-3ee1-4284-840d-c974b6f8d095', NULL, true, false, NULL, ARRAY[]::text[], '{}'::jsonb, '2025-11-19 10:59:39.061619+00', '2025-11-19 10:59:39.061619+00'),
('c0a17dd4-259b-4a65-abf7-816244c8e4e1', 'fe0edef5-a3ab-4f7c-86f6-af06cf735c34', NULL, true, false, NULL, ARRAY[]::text[], '{}'::jsonb, '2025-11-19 11:16:31.488214+00', '2025-11-19 11:16:31.488214+00'),
('c526fe13-ddff-49cd-bb99-89ac85801d3f', '2eb23613-e0ac-48c2-989e-4eb6cd89974b', NULL, false, false, NULL, ARRAY[]::text[], '{}'::jsonb, '2025-11-19 11:40:44.739507+00', '2025-11-19 11:41:58.514117+00'),
('405f2a8b-4ff6-42d9-a2ee-6875a1b553ab', '761531db-77d7-4346-9916-9de270cb48a1', NULL, true, false, NULL, ARRAY[]::text[], '{}'::jsonb, '2025-11-19 11:50:22.781842+00', '2025-11-19 11:50:22.781842+00');

-- ============================================================================
-- BIN_COUNTERS (4 rows)
-- ============================================================================

INSERT INTO bin_counters (id, org_id, counter, created_at, updated_at) VALUES
('4c474f3a-f612-49a0-9b64-6c986bb932f3', '67d08b75-5467-4a39-88e7-0d98e0c336fd', 0, '2025-11-14 09:11:27.415637+00', '2025-11-20 09:56:30.800673+00'),
('9718c745-5505-469e-916c-001960d21060', '3b88ad8a-f485-428c-852a-9e0a98338cad', 1, '2025-11-14 14:20:03.769975+00', '2025-11-14 14:25:24.096265+00'),
('44da9f6e-426f-4aca-bc9a-94083f67ce92', 'c7e73982-9716-46c1-9bda-7b53397c87d4', 0, '2025-11-14 14:32:11.691484+00', '2025-11-17 13:56:11.282674+00'),
('9139a367-d8bf-44d6-aba6-43d3663e3ba4', '9e5bf639-c027-4b45-b791-e840b87c5c8d', 0, '2025-11-18 17:28:00.836764+00', '2025-11-18 17:45:34.517212+00');

-- ============================================================================
-- HELP_TIPS (14 rows) - Content truncated for brevity in INSERTs
-- ============================================================================

INSERT INTO help_tips (id, tip_code, page_name, element_selector, tip_title, tip_content, tip_priority, display_after_seconds, position, tip_type, is_active, created_at, updated_at) VALUES
('c337457c-5e58-41a3-a7ad-dc1614281913', 'dashboard_welcome', 'dashboard', '.dashboard-container', 'Welcome to Scan2Tray!', 'This is your main dashboard. From here you can upload orders, scan items to trays, pack boxes, and manage your inventory. Click on any card to get started with that workflow.', 1, 60, 'center', 'tutorial', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('9a1b2354-e15a-49ec-8596-2d390d24101e', 'dashboard_stats', 'dashboard', '.stats-grid', 'Understanding Your Stats', 'These statistics show your current progress. Track pending items, items in trays, ready to box, and completed orders at a glance.', 2, 60, 'top', 'info', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('85038f0a-154f-484b-943a-ee60b0eddd7d', 'upload_csv_format', 'upload', '.upload-section', 'CSV Upload Instructions', 'Upload your orders using a CSV file. Required columns: User ID (customer username), Item Number (barcode), and Box Size. Optional: Tracking Number. Each row represents one item.', 1, 60, 'center', 'tutorial', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('cba052a5-438f-4d6e-874f-f263d842e9ab', 'upload_pdf_option', 'upload', '.pdf-upload', 'PDF Postage Upload', 'You can also upload Whatnot postage PDFs to automatically extract tracking numbers and match them to orders.', 2, 60, 'bottom', 'feature', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('d1b0b5ac-0b88-41a5-997a-ab1a4f2d124c', 'scan_tray_basics', 'scan-tray', '.scan-input', 'How to Scan to Tray', 'Scan or type the item barcode (Lot #). The system will automatically assign a tray location or use the order''s existing tray. For large items, use the "ON FLOOR" button.', 1, 60, 'top', 'tutorial', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('1e975277-7bdf-44f7-a632-d6ee5829a548', 'scan_tray_voice', 'scan-tray', '.voice-toggle', 'Voice Feedback', 'Enable voice feedback to hear confirmation of each scan, including tray number and remaining items. This helps you work hands-free!', 2, 60, 'right', 'feature', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('d8cecb6c-e53f-4049-9e0b-da60b2146311', 'scan_tray_floor', 'scan-tray', '.floor-button', 'Floor Items', 'For items too large for trays, scan the item first, then click "ON FLOOR" to mark it. You''ll be reminded to collect floor items during packing.', 3, 60, 'bottom', 'info', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('e03ac449-ca7c-4adb-84a4-e11aa10aea0e', 'scan_box_basics', 'scan-box', '.scan-input', 'Packing Workflow', 'Scan each item to pack it into a box. The system tracks which order you''re currently packing and will warn you if you scan an item from a different order.', 1, 60, 'top', 'tutorial', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('f86d2025-b05c-4aef-9d31-c7619693e676', 'scan_box_tracking', 'scan-box', '.tracking-section', 'Tracking Verification', 'After completing a box, you''ll be prompted to verify the customer name matches your postage label. This prevents shipping errors!', 2, 60, 'center', 'warning', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('5f2465f3-7ef3-474b-8026-7d19585dafe2', 'scan_box_reminder', 'scan-box', '.countdown-timer', '30-Second Reminder', 'If you pause for 30 seconds while packing, the system will announce the missing item numbers to help you find remaining items quickly.', 3, 60, 'right', 'feature', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('de04f3db-3952-4867-af51-77d3efcbe115', 'item_mgmt_search', 'item-management', '.search-input', 'Search and Filter', 'Use the search bar to find items by item number, customer name, or location. Use the filter dropdowns to view items by status or condition.', 1, 60, 'top', 'info', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('65adf92d-e42a-47a8-b461-bb68c82bd877', 'item_mgmt_edit', 'item-management', '.item-row', 'Edit Items', 'Click the edit icon on any item to manually change its status, location, condition, or add notes. All changes are logged in item history.', 2, 60, 'center', 'tutorial', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('d7397bfe-de44-4693-8edd-5948b79fab8e', 'item_mgmt_quick_scan', 'item-management', '.quick-scan', 'Quick Scan to Box', 'You can scan items directly from the Item Management page using the "Scan to Box" section at the top. This is useful for quick corrections or late additions.', 3, 60, 'bottom', 'feature', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00'),
('9f5e30d9-ed32-45b4-a6ae-ff5d55d7a73a', 'settings_help_toggle', 'settings', '.help-tips-toggle', 'Control Help Tips', 'You can turn off these help tips anytime using this toggle. You can also reset the tutorial to see all tips again.', 1, 60, 'right', 'info', true, '2025-11-16 14:42:28.336436+00', '2025-11-16 14:42:28.336436+00');

SET session_replication_role = 'origin';

-- ============================================================================
-- SUMMARY
-- - organization_members: 8 rows
-- - user_profiles: 8 rows
-- - user_preferences: 8 rows
-- - bin_counters: 4 rows
-- - help_tips: 14 rows
-- Total: 42 rows
-- ============================================================================
