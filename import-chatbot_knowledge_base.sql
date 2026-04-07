INSERT INTO chatbot_knowledge_base (id, category, question, answer, keywords, priority, is_active, created_at, updated_at) VALUES ('58164441-b322-4940-9a35-1e68dc98047e', 'getting-started', 'How do I get started with Scan2Tray?', 'Getting started is easy!

1. Sign up for a free 1-month trial at scan2tray.com
2. Log in to your dashboard
3. Upload your Whatnot postage labels (PDF or CSV file)
4. The system will automatically process and sort your orders
5. Start scanning items to trays - the AI will guide you
6. When ready to pack, use Scan2Box to ensure 100% accuracy

The whole setup takes less than 5 minutes, and our AI guides you through every step!', '["getting started","setup","onboarding","how to start","begin"]', 10, true, '2025-11-16T10:14:15.967342+00:00', '2025-11-16T10:14:15.967342+00:00') ON CONFLICT (id) DO NOTHING;
INSERT INTO chatbot_knowledge_base (id, category, question, answer, keywords, priority, is_active, created_at, updated_at) VALUES ('17fca37f-4c9b-4fd9-ae9f-09c475c14819', 'pricing', 'How much does Scan2Tray cost?', 'Scan2Tray has simple, transparent pricing:

**Pro Plan: £39.99/month**
- 1 month free trial (no credit card needed for trial)
- Everything included:
  - Scan2Tray & Scan2Box
  - Unlimited orders and team members
  - All Whatnot integrations
  - Reports & analytics
  - Mobile access
  - Priority email support
- Cancel anytime, no long-term commitment

Start your free trial today and see how much time and money you save!', '["pricing","cost","price","how much","subscription","plan"]', 10, true, '2025-11-16T10:14:15.967342+00:00', '2025-11-16T10:14:15.967342+00:00') ON CONFLICT (id) DO NOTHING;
INSERT INTO chatbot_knowledge_base (id, category, question, answer, keywords, priority, is_active, created_at, updated_at) VALUES ('5d7196d2-23cc-41da-93d1-e5451376ce8e', 'features', 'What is Scan2Tray and how does it work?', 'Scan2Tray is the smart sorting feature that organizes your items by customer:

1. Upload your Whatnot orders (PDF or CSV)
2. AI processes and sorts orders by customer
3. Scan each item''s barcode
4. AI instantly tells you which tray number to place it in
5. Voice and visual feedback confirm each scan
6. System tracks everything in real-time

This eliminates manual sorting and ensures every item goes to the right customer. Most sellers save 3-5 hours per day!', '["scan2tray","scan to tray","sorting","organize","tray system"]', 9, true, '2025-11-16T10:14:15.967342+00:00', '2025-11-16T10:14:15.967342+00:00') ON CONFLICT (id) DO NOTHING;
INSERT INTO chatbot_knowledge_base (id, category, question, answer, keywords, priority, is_active, created_at, updated_at) VALUES ('185f2178-fdc5-4251-8f99-5b1539049c75', 'features', 'What is Scan2Box and how does it prevent mistakes?', 'Scan2Box provides 100% accuracy verification when packing:

1. Select a tray to pack (e.g., Tray 1)
2. Scan each item from that tray into the shipping box
3. AI verifies in real-time that each item belongs to this order
4. Instant alerts if you pick up a wrong item
5. When complete, scan the postage label barcode
6. AI confirms you''re using the correct label for this box
7. Ship with confidence!

**Result:** Zero wrong orders, no mistakes, no bad reviews. The AI acts as your quality control assistant.', '["scan2box","scan to box","packing","shipping","accuracy","verification"]', 9, true, '2025-11-16T10:14:15.967342+00:00', '2025-11-16T10:14:15.967342+00:00') ON CONFLICT (id) DO NOTHING;
INSERT INTO chatbot_knowledge_base (id, category, question, answer, keywords, priority, is_active, created_at, updated_at) VALUES ('658eecb8-8db7-4b3f-95d6-7c878ed28d02', 'troubleshooting', 'Barcode scanner is not working', 'If your barcode scanner isn''t working, try these steps:

**For Camera Scanning:**
1. Ensure you''re using HTTPS (camera requires secure connection)
2. Check browser permissions - allow camera access
3. Try Chrome or Edge (best compatibility)
4. Ensure good lighting on the barcode
5. Hold barcode steady and centered in frame

**For Manual Entry:**
- You can always type barcodes manually if scanning doesn''t work
- Look for the input field and enter the barcode numbers

**Mobile Issues:**
- Use the dedicated mobile interface at /mobile
- Ensure camera permissions are enabled in phone settings
- Try restarting the app

Still having issues? Contact support with your device and browser details.', '["barcode","scanner","not working","camera","scanning issues"]', 8, true, '2025-11-16T10:14:15.967342+00:00', '2025-11-16T10:14:15.967342+00:00') ON CONFLICT (id) DO NOTHING;
INSERT INTO chatbot_knowledge_base (id, category, question, answer, keywords, priority, is_active, created_at, updated_at) VALUES ('0e1441c3-a88a-416b-9d99-09a2d6f073ae', 'account', 'How do I cancel my subscription?', 'We make it easy to cancel anytime:

1. Log in to your Scan2Tray account
2. Click your profile icon (top right)
3. Select "Subscription" from the menu
4. Click "Manage Subscription"
5. Select "Cancel Subscription"
6. Confirm cancellation

Your access continues until the end of your billing period. No questions asked, no cancellation fees.

If you''re having issues or want to provide feedback, we''d love to hear from you at support@scan2tray.com', '["cancel","cancellation","subscription","stop","refund"]', 8, true, '2025-11-16T10:14:15.967342+00:00', '2025-11-16T10:14:15.967342+00:00') ON CONFLICT (id) DO NOTHING;
