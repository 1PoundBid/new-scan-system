INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('e364566d-4d44-4083-a2e8-e21cbc64c6b5', 'a60d9b3b-2306-4377-9f3b-dda7aee3bb57', 'user', 'hi', '2025-11-17T10:50:03.288+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('e26b03b9-f555-4438-b2b2-ab76b3332419', 'a60d9b3b-2306-4377-9f3b-dda7aee3bb57', 'assistant', 'Hello! How can I assist you today?', '2025-11-17T10:50:06.806+00:00', 1115, 2874, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('046116fc-3ae5-4379-9cd7-7b898ce9fbe4', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'hi#', '2025-11-17T10:50:09.713+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('2a855e21-a3f2-4e64-a5ef-47592e3d4775', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'Hello! How can I assist you today?', '2025-11-17T10:50:11.956+00:00', 1116, 1581, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('ab8035e5-2598-4c6e-b1b6-3baae74d3200', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'how do you use Multi-Item Bundling Simulator', '2025-11-17T10:50:33.614+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('14bd34f9-fb3b-48e7-81d9-ac86bcd94fc6', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'It looks like Multi-Item Bundling Simulator isn''t a feature we currently offer within Scan2Tray. However, if you''re looking to efficiently manage multiple items or bundles for orders, I recommend using our **Scan2Tray** and **Scan2Box** features.

With **Scan2Tray**, you can scan items into tray locations, and the AI will guide you through the process. For packing, **Scan2Box** ensures that each item is accurately packed into boxes with 100% verification.

If you have specific needs or scenarios in mind, feel free to share, and I''ll be happy to help you find the best solution!', '2025-11-17T10:50:37.816+00:00', 1260, 3783, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('f568d6df-1dca-42eb-b206-a245c3e0d87c', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'how do i scan to box', '2025-11-17T10:56:17.01+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('e3952c82-0b6b-404b-b33a-75625e751372', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'Scanning to box with Scan2Box is straightforward! Here’s how to do it step-by-step:

1. **Select a Tray to Pack:**
   - Start by selecting the tray that contains the items you want to pack. You can do this by navigating to your dashboard and choosing the appropriate tray.

2. **Scan Items from the Tray:**
   - Take each item from the selected tray and scan its barcode. The AI will verify in real-time whether each item belongs to the selected order.

3. **Real-Time Verification:**
   - If you scan an item that doesn’t match the order, the system will alert you immediately so you can correct any mistakes.

4. **Complete Packing:**
   - Once all items have been scanned into the shipping box, you’ll need to scan the postage label barcode.

5. **Confirm Label Accuracy:**
   - The AI will confirm that you''re using the correct label for the box you''re packing.

6. **Ship with Confidence:**
   - After confirming the label, you can proceed to ship the box, knowing that everything is accurate!

This process ensures zero wrong orders and takes the stress out of packing. If you have any more questions or need further assistance, feel free to ask!', '2025-11-17T10:56:24.426+00:00', 1525, 6855, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('b364e838-42b1-420f-8e0b-e65ca1c89abc', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'how do i upload orders', '2025-11-17T10:57:34.93+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('91e54589-cb38-4c7b-a776-9fca829afdae', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'Uploading orders to Scan2Tray is easy! Here’s a step-by-step guide:

1. **Log in to Your Dashboard:**
   - Go to scan2tray.com and log in to your account.

2. **Navigate to the Upload Section:**
   - On your dashboard, look for the option to upload orders. This is typically labeled as "Upload Orders" or something similar.

3. **Choose Your File Type:**
   - You can upload your Whatnot postage labels in either **PDF** or **CSV** format. Make sure your file is prepared according to the required format.

4. **Select the File:**
   - Click on the upload button and select the file you want to upload from your computer.

5. **Confirm Upload:**
   - After selecting your file, confirm the upload. The system will begin processing your orders.

6. **AI Processing:**
   - The AI will sort and organize your orders by customer automatically.

7. **Ready to Scan:**
   - Once the orders are uploaded and sorted, you can start scanning items to trays as per the AI''s guidance.

If you have any issues with the upload or need further assistance, feel free to ask!', '2025-11-17T10:57:42.231+00:00', 1783, 6850, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('fbefa126-ccc0-4122-a3c0-ff9e244ec003', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'i cant fucking do it its pissing me off', '2025-11-17T10:59:06.518+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('385079d4-6b2d-46db-b593-bcf8b4b917c8', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'I’m really sorry to hear that you’re having trouble! Let’s try to resolve this together. Here’s a more detailed breakdown to help you upload your orders:

1. **Log in to Scan2Tray:**
   - Make sure you’re logged into your account at scan2tray.com.

2. **Locate the Upload Orders Button:**
   - Look for a button or link that says “Upload Orders” on your dashboard. It might be in a menu, so check around the main page.

3. **Prepare Your File:**
   - Ensure your file is in either PDF or CSV format. If you''re using CSV, make sure it follows the correct structure that Scan2Tray expects (like having headers for each column).

4. **Click on the Upload Button:**
   - Once you’ve found the upload section, click on the button to browse your computer for the file.

5. **Select Your File:**
   - Choose the correct file from your computer and click “Open.”

6. **Confirm Upload:**
   - After selecting the file, make sure to click any confirmation button (like “Upload” or “Submit”) to start the process.

7. **Wait for Processing:**
   - Give the system a moment to process your orders. You should see a notification or message indicating that the upload was successful.

If you’re still encountering an issue, could you let me know what specific error or problem you’re facing? I''ll do my best to help!', '2025-11-17T10:59:12.744+00:00', 2101, 5741, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('085e1e07-463d-4b74-a00c-423f56098493', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'i think i put the wrong item in the wrong tray when scanning an item to tray can you help?', '2025-11-17T11:00:04.228+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('060b0c80-4f1b-4a9c-84de-f8f3a1089dc9', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'No problem! If you''ve accidentally put the wrong item in a tray, here’s how to correct it:

1. **Identify the Wrong Item:**
   - First, identify which item was incorrectly placed in the tray.

2. **Remove the Incorrect Item:**
   - If you can, take the incorrect item out of the tray. 

3. **Re-Scan the Item:**
   - With the incorrect item removed, scan the barcode of the item again. The AI will guide you to the correct tray for that item.

4. **Place the Item in the Correct Tray:**
   - Follow the AI''s instructions and place the item in the correct tray it indicates.

5. **Confirm the Scan:**
   - Ensure that the system confirms the item has been placed correctly. You should receive voice or visual feedback for the scan.

6. **Double-Check:**
   - It’s a good idea to double-check the items in each tray to ensure everything is correct.

If you need further assistance or have any other questions, feel free to ask!', '2025-11-17T11:00:10.449+00:00', 2346, 5796, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('367cd8c2-6db8-4127-8145-53bebcc00722', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'whos dan', '2025-11-17T11:01:01.725+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('725de158-6327-4bae-9371-247931dd380d', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'I''m not sure who "Dan" refers to in this context. Could you please provide a bit more detail about what you''re asking? If it’s related to Scan2Tray or your account, I''ll do my best to help!', '2025-11-17T11:01:05.222+00:00', 2402, 2630, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('e18f81f4-fde6-49c9-b92a-794ee785462c', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'how much profit do you make if i sign up', '2025-11-17T11:01:40.15+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('03606584-2985-43a7-97d4-55d273426083', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'As a customer service assistant for Scan2Tray, I don’t have access to financial specifics or profit margins. However, I can tell you that our focus is on helping you streamline your order management process and save time, which can lead to increased efficiency and potentially higher profits for your business.

When you sign up for our Pro Plan, which includes a 1-month free trial, you gain access to features that can help eliminate shipping mistakes and improve your overall workflow. Many sellers find that they save hours of time each day, which can translate to more sales and better customer satisfaction.

If you have any questions about the features or how Scan2Tray can benefit your business, feel free to ask!', '2025-11-17T11:01:45.061+00:00', 2559, 4376, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('1ce65e39-2eb6-4b91-bfbb-0da21fc8f8b8', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'what do i do first', '2025-11-17T11:31:15.961+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('1f8028b9-1799-484d-b84c-f5b07e09a8b0', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'To get started with Scan2Tray, follow these easy steps:

1. **Sign Up for a Free Trial:**
   - Go to scan2tray.com and sign up for the 1-month free trial. No credit card is needed for the trial.

2. **Log In to Your Account:**
   - Once you’ve signed up, log in to your Scan2Tray account.

3. **Upload Your Whatnot Postage Labels:**
   - Find the "Upload Orders" section on your dashboard.
   - Upload your postage labels in PDF or CSV format.

4. **Allow AI to Process Orders:**
   - The AI will automatically process your uploaded orders and sort them by customer.

5. **Start Scanning Items to Trays:**
   - Use the Scan2Tray feature to scan each item’s barcode. The AI will guide you on which tray to place each item in.

6. **Prepare to Pack with Scan2Box:**
   - When you’re ready to pack, use the Scan2Box feature to ensure 100% accuracy while scanning items into boxes.

These steps should get you started quickly. If you have any questions or need further assistance at any step, feel free to ask!', '2025-11-17T11:31:22.713+00:00', 2820, 6078, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('1999cb74-b155-439f-b99b-7f9674558310', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'i cant do it im getting pissed off', '2025-11-17T11:32:15.812+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('341daf8d-1b44-4e0d-8c52-f9655a560733', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'I’m really sorry to hear that you’re feeling frustrated! Let’s try to troubleshoot this together step by step. Can you tell me exactly where you’re getting stuck? For example:

- Are you having trouble signing up?
- Is the upload process not working?
- Are you having issues scanning items?

The more details you provide, the better I can help you resolve the issue quickly!', '2025-11-17T11:32:18.969+00:00', 2914, 2661, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('a16265cb-facb-444a-a95b-962b893a0cea', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'how do you set up the hand held scanner', '2025-11-17T11:32:53.32+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('d228b687-6fa8-4287-aa3f-95602a89fbd3', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'If you’re feeling overwhelmed, let’s break it down into smaller, manageable steps. Here’s a simplified checklist to guide you through the process:

1. **Sign Up:**
   - Have you been able to sign up for the free trial? If not, let me know what’s happening when you try.

2. **Log In:**
   - Can you log in to your account? If you’re having trouble, please tell me what error you’re seeing.

3. **Upload Orders:**
   - When you try to upload your postage labels, are you experiencing any error messages? Let me know what format you’re using (PDF or CSV) and if you’ve prepared the file correctly.

4. **Scanning Items:**
   - Are you having issues with the scanning process? If so, what specific part is causing you trouble?

Please share any specific details about the steps you’re on, and I’ll do my best to guide you through it! You’re not alone in this, and I’m here to help.', '2025-11-17T11:32:58.521+00:00', 3127, 4762, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('24369139-555d-4dcb-9528-430d43eebb21', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'user', 'can i chat to a human', '2025-11-17T12:04:03.527+00:00', 0, 0, '{}') ON CONFLICT (id) DO NOTHING;
INSERT INTO support_messages (id, conversation_id, role, content, timestamp, tokens_used, response_time_ms, metadata) VALUES ('2257843c-7a71-4077-9306-1e401ae90f51', '4c475f39-5771-4e2a-b1ef-550de5a962d2', 'assistant', 'I’m really sorry to hear that you’re feeling frustrated! Let’s try to troubleshoot this together step by step. Can you tell me exactly where you’re getting stuck? For example:

- Are you having trouble signing up?
- Is the upload process not working?
- Are you having issues scanning items?

The more details you provide, the better I can help you resolve the issue quickly!', '2025-11-17T12:04:06.573+00:00', 2996, 2305, '{}') ON CONFLICT (id) DO NOTHING;
