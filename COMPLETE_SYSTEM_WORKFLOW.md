# Complete System Workflow & Component Reference Guide

**Version:** 1.0  
**Last Updated:** November 2024  
**System:** Whatnot Scanning System (Scan2Tray)

---

## Table of Contents

1. [Executive Overview](#executive-overview)
2. [System Architecture](#system-architecture)
3. [Complete User Workflow](#complete-user-workflow)
4. [Component Reference](#component-reference)
5. [Backend Architecture](#backend-architecture)
6. [Data Flow Diagrams](#data-flow-diagrams)
7. [Integration Details](#integration-details)
8. [Technical Reference](#technical-reference)

---

## Executive Overview

### What is Scan2Tray?

Scan2Tray is a comprehensive warehouse management and order fulfillment system specifically designed for Whatnot sellers. It streamlines the entire process from receiving orders to shipping them, with advanced features like barcode scanning, AI-powered product listing, auto-responder messaging, and real-time team collaboration.

### Target Users

- **Whatnot Sellers**: Primary users who need efficient warehouse operations
- **Warehouse Staff**: Team members performing scanning and packing operations
- **Managers/Owners**: Oversight of operations, analytics, and team management
- **Mobile Users**: On-the-go warehouse workers using mobile devices

### Business Value

- **Time Savings**: Reduces order processing time by 60-70%
- **Error Reduction**: Eliminates packing mistakes through verification scanning
- **Scalability**: Handles from small operations to large warehouses
- **Customer Service**: Automated Whatnot message responses during off-hours
- **Analytics**: Real-time insights into warehouse performance

---

## System Architecture

### Technology Stack

#### Frontend Layer
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite (fast development and optimized production builds)
- **Styling**: Tailwind CSS (utility-first CSS framework)
- **Routing**: React Router v7
- **Icons**: Lucide React (clean, customizable icons)
- **State Management**: React Context API (Auth, Organization, Subscription)

#### Backend Layer
- **Database**: Supabase PostgreSQL (cloud-hosted, fully managed)
- **Authentication**: Supabase Auth (email/password, magic links)
- **Real-time**: Supabase Realtime (WebSocket subscriptions)
- **Serverless Functions**: 35 Supabase Edge Functions (Deno runtime)
- **Storage**: Supabase Storage (file uploads, images)

#### External Integrations
- **AI**: OpenAI GPT-4 (product descriptions, message categorization)
- **Payments**: Stripe (subscription billing, customer portal)
- **Email**: Resend (transactional emails, notifications)
- **SMS** (Optional): Twilio (order notifications)
- **Barcode**: html5-qrcode (camera scanning), jsbarcode (generation)

#### Infrastructure
- **Hosting**: Vercel (configured via vercel.json)
- **Domain**: 3 custom domains supported
- **CDN**: Vercel Edge Network
- **Environment**: Production, Staging, Development

### Multi-Tenant Architecture

The system uses a **multi-organization architecture**:
- Each business is an "Organization"
- Users belong to organizations via memberships
- All data is isolated by `org_id`
- Row Level Security (RLS) enforces data access
- Supports teams with role-based permissions (Owner, Admin, Member, Viewer)

---

## Complete User Workflow

### Phase 1: Account Setup & Authentication

#### 1.1 User Registration
**URL**: `/signup`

**Process**:
1. User visits landing page (`/`)
2. Clicks "Sign Up" button
3. Fills out registration form:
   - Email address
   - Password (minimum 8 characters)
   - Organization name (auto-created)
4. System creates:
   - User account via Supabase Auth
   - New organization with user as owner
   - Organization membership record
   - Default subscription (trial or free tier)
5. Welcome email sent via `send-welcome-email` Edge Function
6. User redirected to `/dashboard`

**Components Involved**:
- `pages/Signup.tsx`: Registration form
- `contexts/AuthContext.tsx`: Authentication management
- `contexts/OrganizationContext.tsx`: Organization creation
- `supabase/functions/send-welcome-email`: Email notification

**Database Tables**:
- `auth.users`: Supabase auth user
- `organizations`: Organization record
- `organization_members`: Membership linking user to org
- `organization_subscriptions`: Subscription record

#### 1.2 User Login
**URL**: `/login`

**Process**:
1. User enters email and password
2. `AuthContext.signIn()` calls Supabase Auth
3. Supabase returns session token
4. System loads organization membership
5. Session stored in local storage
6. User redirected to `/dashboard`

**Security Features**:
- Passwords hashed with bcrypt
- Session tokens expire after 24 hours
- Optional 2FA via Supabase Auth
- Device tracking for security

#### 1.3 Password Reset
**URLs**: `/forgot-password`, `/reset-password`

**Process**:
1. User clicks "Forgot Password"
2. Enters email address
3. Supabase sends password reset link
4. User clicks link (contains token)
5. Sets new password
6. Redirected to login

---

### Phase 2: Order Upload & Processing

#### 2.1 Upload Orders from CSV/PDF
**View**: `upload`  
**Component**: `components/UploadOrders.tsx`

**Business Purpose**: Import customer orders from Whatnot's export files

**Process**:

**Step 1: File Selection**
- User clicks "Upload Orders" from dashboard
- Selects file: CSV or PDF format accepted
- File validation:
  - CSV: Must have specific Whatnot columns
  - PDF: Max 10MB size, parsed for order data

**Step 2: CSV Processing** (`utils/csvParser.ts`)
```
Input CSV Columns:
- User ID (customer username)
- Item Number (barcode/SKU)
- Box Size (Small/Medium/Large)
- Tracking Number (optional)

Processing:
1. Parse CSV rows
2. Group items by customer (User ID)
3. Create one order per customer
4. Attach all items to order
5. Detect duplicates within upload
```

**Step 3: PDF Processing** (`supabase/functions/extract-whatnot-pdf`)
```
PDF Structure:
- Whatnot export PDFs contain:
  - Customer information
  - Item details
  - Shipping addresses
  - Postage labels

Processing:
1. Upload PDF to Supabase Storage
2. Call extract-whatnot-pdf Edge Function
3. Function extracts text and structured data
4. Parse customer orders and items
5. Store extraction log
6. Return structured data
```

**Step 4: Duplicate Detection** (`utils/duplicateDetector.ts`)
- Checks for duplicate item numbers within upload
- Warns user if duplicates found
- User can choose to:
  - Continue with duplicates (legitimate multi-item orders)
  - Cancel and fix file

**Step 5: Usage Limit Check** (`hooks/useUsageLimits.ts`)
- Checks current monthly order count
- Compares against subscription plan limit
- If over limit:
  - Shows upgrade prompt
  - Prevents upload
  - Links to subscription page
- If within limit: Proceeds

**Step 6: Database Insert**
```sql
Transaction:
1. Insert orders (one per customer)
   - customer_number: Whatnot username
   - box_size: Small/Medium/Large
   - status: 'pending'
   - org_id: Current organization ID
   - tracking_number: If provided

2. Insert items (all items for order)
   - item_number: Barcode/SKU
   - order_id: Parent order
   - status: 'pending'
   - org_id: Current organization ID

3. Update usage tracking
   - Increment orders_scanned metric
   - Update monthly usage counter
```

**Step 7: Success Confirmation**
- Display upload summary:
  - Number of orders created
  - Number of items created
  - Any warnings or duplicates
- Option to preview uploaded data
- Button to start scanning process

**Database Tables Created**:
- `orders`: One record per customer
- `items`: Multiple records per order
- `usage_tracking`: Updated order count
- `pdf_uploads`: (if PDF) Upload record
- `pdf_extraction_logs`: (if PDF) Extraction details

**Real-Time Updates**:
- Broadcast to all connected users
- Dashboard stats refresh automatically
- Mobile devices receive sync notification

---

#### 2.2 Order Status Lifecycle

Orders progress through five status stages:

```
1. PENDING
   - Order just uploaded
   - Items not yet scanned
   - Visible in dashboard pending count
   
2. IN_TRAY
   - At least one item scanned to tray
   - Items assigned to warehouse locations
   - Order in progress
   
3. READY_TO_BOX
   - All items scanned to tray locations
   - Order ready for packing
   - Appears in "Pack Orders" queue
   
4. PACKING
   - User started scanning items into box
   - At least one item packed
   - Box assignment in progress
   
5. COMPLETE
   - All items packed into box
   - Tracking number verified (if required)
   - Ready to ship
   - Archived after data retention period
```

**Status Flow**:
```
PENDING → IN_TRAY → READY_TO_BOX → PACKING → COMPLETE
   ↓         ↓            ↓            ↓           ↓
 Upload   First Scan   All Scanned  First Pack  All Packed
```

---

### Phase 3: Scan to Tray (Warehouse Location Assignment)

#### 3.1 Scan to Tray Interface
**View**: `scan-tray`  
**Component**: `components/ScanToTray.tsx`

**Business Purpose**: Assign physical warehouse locations to items as they're received

**User Interface Elements**:
- Barcode input field (auto-focus)
- Camera scanner button
- Tray location heat map (visual warehouse)
- Recent scans timeline
- Progress statistics
- Volume control for audio feedback
- Contextual tips and achievements

**Scanning Process**:

**Step 1: Scan Item Barcode**
```
Input Methods:
1. USB Barcode Scanner
   - Automatically fills input field
   - Triggers on Enter key
   - Fastest method for warehouse

2. Camera Scanner
   - Opens camera modal
   - Uses html5-qrcode library
   - Supports various barcode formats:
     - UPC-A, UPC-E
     - EAN-13, EAN-8
     - Code 128, Code 39
     - QR codes
   - Auto-detects and closes

3. Manual Entry
   - Type barcode manually
   - Press Enter to submit
   - Useful for damaged barcodes
```

**Step 2: Item Lookup** (`utils/barcodeNormalizer.ts`)
```
Process:
1. Normalize barcode format
   - Remove spaces, dashes
   - Convert to uppercase
   - Handle UPC-E to UPC-A conversion
   - Zero-pad if needed

2. Search database
   - Query items table by item_number
   - Filter by org_id (security)
   - Status must be 'pending' or 'on_floor'

3. Validation
   - Item must exist
   - Item must belong to active order
   - Item not already in tray (duplicate check)
   - Order must be in correct status
```

**Step 3: Assign Tray Location**
```
Auto-Assignment Logic:
1. Check order's assigned tray_location
2. If order has location → Use same location
3. If new order → Assign next available tray
4. Tray format: Letters or Numbers (A1, B2, etc.)

Manual Override:
- User can specify custom location
- Useful for oversized items
- Floor items marked separately
```

**Step 4: Update Database**
```sql
Transaction:
1. Update item
   SET status = 'in_tray'
   SET location = tray_location
   SET scanned_to_tray_at = NOW()
   SET last_modified_by = current_user_id

2. Update order
   IF all items scanned THEN
     SET status = 'ready_to_box'
   ELSE IF first item scanned THEN
     SET status = 'in_tray'

3. Insert scan_log
   INSERT scan_type = 'to_tray'
   INSERT result = 'success'
   INSERT scanned_at = NOW()

4. Insert item_history
   INSERT action = 'scanned_to_tray'
   INSERT previous_status = 'pending'
   INSERT new_status = 'in_tray'
```

**Step 5: Feedback & Confirmation**

**Audio Feedback** (`utils/audioFeedbackService.ts`):
- Success: Pleasant beep sound
- Duplicate: Warning buzzer
- Error: Alert tone
- Volume adjustable 0-100%

**Visual Feedback** (`utils/visualFeedbackService.ts`):
- Success: Green flash overlay
- Duplicate: Yellow pulse
- Error: Red shake animation
- Item number displayed 2 seconds

**Voice Feedback** (`utils/voiceService.ts`):
- Text-to-speech announcements
- "Item [number] scanned to tray [location]"
- Configurable language and voice

**Contextual Tips** (`utils/contextAwareFeedback.ts`):
- Analyzes scan patterns
- Suggests efficiency improvements
- Examples:
  - "You're on a roll! 15 items in 5 minutes"
  - "Tip: Group items by tray to save time"
  - "Customer ABC has 3 more items"

**Achievements** (`utils/achievementSystem.ts`):
- Milestone unlocks
- Speed records
- Accuracy streaks
- Examples:
  - "Speed Demon: 50 scans in under 10 min"
  - "Perfect Day: 0 errors in session"
  - "Century Club: 100 items scanned"

**Step 6: Real-Time Updates**
```
Supabase Realtime Subscriptions:
- Orders channel: Broadcasts status changes
- Items channel: Broadcasts location updates
- Scan logs channel: Updates recent scans

Connected Clients Receive:
- Dashboard stat refresh
- Mobile device notifications
- Warehouse heat map updates
- Team member activity feed
```

**Special Cases**:

**Floor Items**:
- Items too large for tray
- Marked with `is_floor_item = true`
- Location recorded separately
- Visual indicator on dashboard

**Damaged Items**:
- Condition field set to 'damaged'
- Notes added for customer service
- Flagged for special handling
- Reports track damage rates

**Wrong Customer Scan**:
- Attempt to scan item from different order
- While packing specific customer
- Audio alert: "Wrong customer"
- Scan rejected, must scan correct item

---

### Phase 4: Pack to Box (Order Fulfillment)

#### 4.1 Scan to Box Interface
**View**: `scan-box`  
**Component**: `components/ScanToBox.tsx`

**Business Purpose**: Pack orders into boxes with verification to prevent shipping errors

**Selection Process**:

**Step 1: Choose Order to Pack**
```
Display:
- List of orders with status 'ready_to_box'
- Sorted by:
  - Priority (can be set)
  - Box size (group similar sizes)
  - Tray location (minimize walking)
  - Customer name

Information Shown:
- Customer number/name
- Number of items in order
- Box size required
- Tray location(s) where items are stored
- Special notes or flags

Action:
- Click "Pack This Order" button
- System sets order status to 'packing'
- Locks order to prevent double-packing
```

**Step 2: Retrieve Items from Tray**
```
Display:
- Highlighted tray location on heat map
- List of items needed for this order
- Item numbers to scan
- Visual progress bar (0/5 items packed)

Warehouse Worker:
- Walks to tray location(s)
- Gathers all items for customer
- Returns to packing station
- Has box ready
```

**Step 3: Verify Items by Scanning**
```
Scanning Process:
1. Scan first item barcode
   - System checks item belongs to this order
   - Visual/audio confirmation
   - Item marked as 'packed'
   - Progress updates (1/5 complete)

2. Repeat for each item
   - Must scan ALL items
   - System rejects wrong items immediately
   - Prevents packing mix-ups

3. Complete when all scanned
   - Visual celebration
   - Order marked complete
   - Prompts for tracking number (optional)
```

**Verification Logic** (`components/ScanToBox.tsx`):
```javascript
On Barcode Scan:
1. Find item by barcode
2. Check item.order_id === current_packing_order_id
   
   IF MATCH:
     - Item belongs to this customer ✓
     - Update status to 'packed'
     - Success feedback
     
   IF NO MATCH:
     - Wrong customer item ✗
     - Audio alert: "Wrong customer"
     - Visual red flash
     - Scan rejected
     - Prompt to scan correct item
     
3. Check if all order items packed
   IF complete:
     - Show tracking number prompt
     - Order status → 'complete'
     - Celebration animation
```

**Step 4: Enter Tracking Number (Optional)**
```
Tracking Number Entry:
- Required/optional based on settings
- Can scan from shipping label
- Can type manually
- Validates format (varies by carrier)
- Stored in orders.tracking_number
- Used for customer notifications

Carriers Supported:
- USPS
- UPS
- FedEx
- DHL
- Regional carriers
```

**Step 5: Box Management** (`components/BoxManagement.tsx`)
```
Box Assignment:
- Auto-assign next box number
- Or manually create box ID
- Format: BOX-001, BOX-002, etc.

Box Record Created:
- box_number: Unique identifier
- status: 'open' while packing
- Items linked to box
- Closed when order complete

Box Closing:
- Automatic on order completion
- Or manual close in box management
- Closed boxes ready to ship
- Cannot be modified after closing
```

**Step 6: Complete Order**
```sql
Transaction:
1. Update all items
   SET status = 'packed'
   SET scanned_to_box_at = NOW()
   SET box_id = assigned_box_id

2. Update order
   SET status = 'complete'
   SET completed_at = NOW()
   SET tracking_number = entered_tracking

3. Update box
   SET status = 'closed'
   SET closed_at = NOW()

4. Insert scan_logs
   FOR EACH item scanned
   INSERT result = 'success'

5. Insert item_history
   FOR EACH item
   INSERT action = 'packed_to_box'
```

**Step 7: Post-Completion Actions**
```
Automatic:
- Remove order from ready_to_box queue
- Update dashboard statistics
- Broadcast to team members
- Log completion metrics

Optional Integrations:
- Send customer notification email
- Update Whatnot platform
- Generate shipping label
- Print packing slip
```

**Error Prevention**:
- Cannot pack items from different customers
- Cannot close box without all items
- Cannot modify completed orders
- Duplicate scans rejected
- Real-time inventory tracking

---

### Phase 5: Warehouse Management

#### 5.1 Warehouse Locations
**View**: `warehouse`  
**Component**: `components/WarehouseLocations.tsx`

**Purpose**: Visualize and manage physical warehouse layout

**Features**:
```
Heat Map Visualization:
- Color-coded tray locations
- Gradient based on item density
- Red = Most items
- Green = Available space
- Gray = Empty

Interactive Elements:
- Click tray to see contents
- Shows all items in location
- Customer information
- Item counts
- Time in tray

Management:
- Create custom tray names
- Set location capacities
- Mark locations as offline
- Reorganize warehouse layout
- Export warehouse map
```

**Database**: `warehouse_locations` table
- location_name
- capacity
- current_count
- last_used_at
- org_id

#### 5.2 Item Management
**View**: `items`  
**Component**: `components/ItemManagement.tsx`

**Purpose**: Search, edit, and track individual items

**Features**:
```
Search & Filter:
- By item number
- By customer
- By status
- By location
- By condition
- By date range

Actions:
- Edit item details
- Move to different location
- Mark as damaged
- Add notes
- View history
- Delete item (with confirmation)

Bulk Operations:
- Select multiple items
- Bulk move to location
- Bulk status change
- Bulk export to CSV
```

**Item History** (`item_history` table):
- Tracks every status change
- Audit trail for compliance
- Shows who made changes
- Timestamp of each action

#### 5.3 Box Management
**View**: `boxes`  
**Component**: `components/BoxManagement.tsx`

**Purpose**: Manage packed boxes ready for shipment

**Features**:
```
Box List:
- All open and closed boxes
- Box number
- Number of items
- Customer information
- Date packed
- Status

Box Details:
- Contents list
- Packing user
- Tracking numbers
- Shipping carrier
- Weight and dimensions
- Print shipping label

Actions:
- Reopen closed box (with permissions)
- Add tracking number retroactively
- Print packing slip
- Mark as shipped
- Archive old boxes
```

---

### Phase 6: Reporting & Analytics

#### 6.1 Reports & Analytics
**View**: `reports`  
**Component**: `components/ReportsAnalytics.tsx`

**Purpose**: Business intelligence and performance metrics

**Report Types**:

**1. Performance Metrics**
```
Daily/Weekly/Monthly:
- Orders processed
- Items scanned
- Average processing time
- Completion rate
- Error rate

User Performance:
- Scans per hour per user
- Accuracy percentage
- Speed metrics
- Efficiency score
```

**2. Inventory Reports**
```
- Items by status
- Items by location
- Items by condition
- Time in warehouse
- Slow-moving items
- Damaged items report
```

**3. Custom Reports** (`components/CustomReportBuilder.tsx`)
```
Build Your Own:
- Select date range
- Choose metrics
- Add filters
- Group by dimensions
- Schedule delivery

Export Formats:
- CSV
- Excel
- PDF
- JSON API
```

**4. Real-Time Dashboard** (`components/EnhancedDashboard.tsx`)
```
Live Metrics:
- Current pending orders
- Items in progress
- Completed today
- Active scanners
- Warehouse capacity

Visual Charts:
- Order status distribution
- Hourly throughput
- Location heat map
- Trend lines
- Forecasting
```

#### 6.2 Report Export
**Function**: `supabase/functions/generate-report-export`

**Process**:
```
1. User selects report parameters
2. Clicks "Export Report"
3. Edge Function generates file:
   - Queries relevant data
   - Applies filters and sorting
   - Formats as CSV/Excel/PDF
   - Stores in Supabase Storage
4. Download link provided
5. Optional: Email report
```

---

### Phase 7: Whatnot Integration Features

#### 7.1 Auto-Responder for Customer Messages
**Component**: `components/WhatnotMessageCard.tsx`  
**Edge Function**: `supabase/functions/whatnot-check-messages`

**Business Purpose**: Automatically respond to Whatnot customer messages during off-hours

**Setup** (`components/WhatnotSettings.tsx`):
```
Configuration:
1. Whatnot Credentials
   - Username
   - Password/API token
   - Store ID

2. Operating Hours
   - Business hours (9 AM - 5 PM)
   - Time zone
   - Closed days

3. Response Templates
   - Greeting message
   - After-hours message
   - Shipping updates
   - Custom responses

4. AI Settings
   - OpenAI API key
   - Response tone (friendly/professional)
   - Auto-categorization enabled
   - Language preference
```

**Message Processing Flow**:
```
1. Check Messages (runs every 5 minutes)
   Edge Function: whatnot-check-messages
   - Connects to Whatnot API
   - Fetches new messages
   - Stores in whatnot_messages table

2. Categorize Message
   Edge Function: whatnot-categorize-message
   - Sends message to OpenAI
   - GPT categorizes:
     * Shipping inquiry
     * Product question
     * Complaint
     * General
   - Stores category in database

3. Generate Response
   - If outside business hours:
     * Use after-hours template
     * Add estimated response time
   - If within hours:
     * Notify staff via notification
     * Optional: AI-suggested response

4. Send Reply
   Edge Function: whatnot-send-reply
   - Posts message to Whatnot
   - Marks message as replied
   - Logs in whatnot_messages

5. Manual Override
   - Staff can edit AI response
   - Send custom reply
   - Mark as handled
```

**Database**: `whatnot_messages`
- message_id: Whatnot message ID
- customer_username
- message_text
- category: AI-determined
- replied: boolean
- reply_text
- replied_at
- org_id

**Dashboard View**:
- Unread message count
- Message categories
- Response time metrics
- Customer list
- Message history

#### 7.2 Product Lister (AI Descriptions)
**View**: `product-lister`  
**Component**: `components/WhatnotProductLister.tsx`  
**Edge Function**: `supabase/functions/generate-product-listing`

**Business Purpose**: Generate professional product listings with AI

**Process**:

**Step 1: Capture Product Info**
```
Input Methods:
1. Scan Barcode
   - Lookup product in database
   - Or create new product

2. Take Photo
   - Open camera on desktop
   - Or use mobile device
   - Multiple photos supported
   - Auto-upload to storage

3. Mobile Photo Sync
   - Generate QR code with session ID
   - Scan with phone
   - Take photos on mobile
   - Real-time sync to desktop
   - View in product lister
```

**Step 2: Generate AI Description**
```
Edge Function: generate-product-listing
Input:
- Barcode/SKU
- Product images (optional)
- Manual notes (optional)

OpenAI GPT-4 Generates:
1. Product Title
   - SEO-optimized
   - Brand + Model + Key Feature
   - Character limit compliant
   
2. Product Description
   - Detailed paragraph
   - Highlights benefits
   - Professional tone
   - Compelling copy
   
3. Bullet Points (5-7)
   - Key features
   - Specifications
   - Condition notes
   - Shipping info

4. Keywords/Tags
   - Relevant search terms
   - Category suggestions
```

**Step 3: Copy to Whatnot**
```
User Interface:
- Display generated content
- Edit as needed
- One-click copy buttons:
  * Copy Title
  * Copy Description
  * Copy Bullets
  * Copy All
  
Clipboard Integration:
- Copies formatted text
- Paste directly to Whatnot listing
- Maintains formatting
```

**Step 4: Save for Later**
```
Database: product_listings
- Store generated listings
- Reuse for similar products
- Search previous listings
- Export to spreadsheet
- Version history
```

**Mobile Component**: `components/MobileProductPhoto.tsx`
```
Mobile Experience:
1. Scan QR code from desktop
2. Opens camera interface
3. Take multiple photos
4. Auto-upload via Supabase Storage
5. Real-time sync to desktop
6. No manual file transfer needed

Table: product_image_sync
- session_id: Links mobile to desktop
- image_data: Base64 or URL
- uploaded_at
- expires after 1 hour
```

#### 7.3 Postage Label Extraction
**View**: `postage`  
**Component**: `components/WhatnotPostage.tsx`  
**Edge Function**: `supabase/functions/extract-whatnot-pdf`

**Business Purpose**: Extract shipping labels from Whatnot PDFs

**Process**:
```
1. Upload Whatnot Shipping PDF
   - Bulk export from Whatnot
   - Contains multiple labels
   - Max 10MB file size

2. Extract Labels
   Edge Function parses:
   - Customer names
   - Addresses
   - Tracking numbers
   - Item references
   - Postage amounts

3. Match to Orders
   - Auto-match by customer name
   - Or manual matching
   - Update tracking numbers
   - Link to orders

4. Download Individual Labels
   - Split PDF by page
   - Download per customer
   - Print directly
   - Bulk print queue

5. Track Extraction
   Database: pdf_uploads, pdf_extraction_logs
   - Upload history
   - Extraction success rate
   - Error logs
```

---

### Phase 8: Team Collaboration

#### 8.1 Real-Time Chat System
**Component**: `components/ChatPanel.tsx`

**Purpose**: Team communication without leaving the app

**Features**:
```
Chat Rooms:
- General room (all team members)
- Department rooms (warehouse, packing, etc.)
- Direct messages
- Customer-specific rooms

Messages:
- Text messages
- @mentions
- File attachments
- Message reactions
- Read receipts

Real-Time:
- Supabase Realtime subscriptions
- Instant delivery
- Typing indicators
- Online status
- Mobile push notifications
```

**Database Tables**:
- `chat_rooms`: Room definitions
- `chat_messages`: Message history
- `chat_participants`: Room memberships

#### 8.2 Broadcast Announcements
**View**: `broadcast`  
**Component**: `components/BroadcastManager.tsx`  
**Display**: `components/BroadcastBanner.tsx`

**Purpose**: Important announcements to all users

**Features**:
```
Create Announcement:
- Title and message
- Priority levels:
  * Low: FYI (blue)
  * Medium: Important (yellow)
  * High: Urgent (red)
  * Critical: Emergency (flashing red)
  
- Target audience:
  * All users
  * Specific roles
  * Specific locations
  
- Schedule:
  * Immediate
  * Scheduled time
  * Recurring

Display:
- Banner at top of all pages
- Dismissible by user
- Tracks who viewed
- Counts acknowledgments

Expiration:
- Auto-expire after time period
- Manual deactivation
- Archive old announcements
```

**Use Cases**:
- "Warehouse closing early today"
- "New tray section opened: D1-D20"
- "System maintenance in 10 minutes"
- "Record day: 500 orders completed!"

**Database**: `broadcast_announcements`, `announcement_receipts`

---

### Phase 9: Subscription & Billing

#### 9.1 Subscription Plans
**Component**: `components/PricingPlans.tsx`

**Plans Available**:
```
1. Free Tier (Trial)
   - 50 orders/month
   - 1 user
   - 30-day data retention
   - Basic features
   - No credit card required

2. Starter Plan
   - 500 orders/month
   - 5 users
   - 90-day data retention
   - All features
   - Email support
   - $29/month

3. Professional Plan
   - 2,000 orders/month
   - 15 users
   - 365-day data retention
   - All features + API access
   - Priority support
   - $79/month

4. Enterprise Plan
   - Unlimited orders
   - Unlimited users
   - Unlimited retention
   - Custom features
   - Dedicated support
   - Custom pricing
```

**Subscription Management** (`components/SubscriptionManager.tsx`):
```
User Actions:
- View current plan
- Compare plans
- Upgrade/downgrade
- Change billing cycle (monthly/yearly)
- Update payment method
- View invoices
- Cancel subscription

Stripe Integration:
- Secure checkout
- Customer portal
- Automatic renewals
- Failed payment handling
- Prorations
- Tax calculations
```

#### 9.2 Usage Tracking & Limits
**Hook**: `hooks/useUsageLimits.ts`  
**Utility**: `utils/usageTracking.ts`

**Metrics Tracked**:
```
Monthly:
- orders_scanned: Number of orders uploaded
- items_tracked: Number of items processed

Daily:
- api_calls: External API usage

Continuous:
- active_users: Concurrent users
- storage_used: File storage GB
```

**Limit Enforcement**:
```
Before Action:
1. Check current usage
2. Compare to plan limit
3. If over limit:
   - Block action
   - Show upgrade prompt
   - Suggest appropriate plan
4. If near limit (75%+):
   - Show warning banner
   - Suggest upgrade proactively

After Action:
- Increment usage counter
- Update real-time stats
- Trigger notifications if thresholds crossed
```

**Edge Functions**:
- `reset-monthly-usage`: Runs 1st of each month
- `process-subscription-renewals`: Handles renewals
- `retry-failed-payments`: Retries failed charges
- `send-trial-reminders`: Notifies trial expiration

---

### Phase 10: Mobile Operations

#### 10.1 Mobile Dashboard
**URL**: `/mobile`  
**Component**: `components/MobileDashboard.tsx`

**Purpose**: Full warehouse operations on smartphones/tablets

**Features**:
```
Optimized Interface:
- Large touch targets
- Simplified navigation
- Swipe gestures
- Pull-to-refresh
- Offline support (PWA)

Quick Actions:
- Start scanning
- Pack orders
- View items
- Check boxes
- Take product photos
- Read messages
```

#### 10.2 Mobile Scanning
**Component**: `components/MobileScanToBox.tsx`

**Optimizations**:
```
Camera:
- Auto-focus enabled
- Torch/flashlight toggle
- Continuous scan mode
- Haptic feedback on scan

Performance:
- Lazy loading
- Image optimization
- Reduced data transfer
- Cache frequently used data

Voice:
- Voice feedback on scan
- Hands-free operation
- Customizable volume
```

#### 10.3 Mobile Features
```
Available on Mobile:
✓ Dashboard with stats
✓ Scan to tray
✓ Pack to box
✓ Item management
✓ Box management
✓ Product photos
✓ Chat system
✓ Notifications

Desktop Only:
✗ Full reports/analytics
✗ Subscription management
✗ User management
✗ Advanced settings
```

**Progressive Web App (PWA)**:
- Install to home screen
- Offline caching
- Push notifications
- Background sync
- Service worker (`public/sw.js`)

---

## Component Reference

### Page Components (`src/pages/`)

#### Landing Page
**File**: `pages/LandingPage.tsx`  
**Route**: `/`  
**Purpose**: Marketing page for non-authenticated users

**Features**:
- Hero section with value proposition
- Feature showcase
- Pricing table
- Call-to-action buttons
- Customer testimonials
- FAQ section
- Footer with links

#### Login
**File**: `pages/Login.tsx`  
**Route**: `/login`  
**Purpose**: User authentication

**Features**:
- Email/password form
- Remember me checkbox
- Forgot password link
- Sign up link
- Social login (optional)
- Error handling
- Loading states

#### Signup
**File**: `pages/Signup.tsx`  
**Route**: `/signup`  
**Purpose**: New user registration

**Features**:
- Email/password form
- Organization name input
- Password strength indicator
- Terms of service acceptance
- Email verification
- Auto-login after signup
- Welcome flow

#### Forgot Password
**File**: `pages/ForgotPassword.tsx`  
**Route**: `/forgot-password`  
**Purpose**: Initiate password reset

#### Reset Password
**File**: `pages/ResetPassword.tsx`  
**Route**: `/reset-password`  
**Purpose**: Complete password reset

#### Subscription Page
**File**: `pages/SubscriptionPage.tsx`  
**Route**: `/subscription`  
**Purpose**: Manage subscription

#### Admin Dashboard
**File**: `pages/AdminDashboard.tsx`  
**Purpose**: System administration (owner/admin only)

**Features**:
- User management
- Organization settings
- Billing overview
- System health
- Usage statistics
- Audit logs

#### Legal Pages
**Files**: 
- `pages/PrivacyPolicy.tsx`: `/privacy-policy`
- `pages/TermsOfService.tsx`: `/terms`
- `pages/RefundPolicy.tsx`: `/refund-policy`

---

### Core Application Components (`src/components/`)

#### EnhancedDashboard
**File**: `components/EnhancedDashboard.tsx`  
**Purpose**: Main control center

**Data Displayed**:
- Total orders (all statuses)
- Pending orders count
- In tray orders count
- Ready to box count
- Packing in progress count
- Completed orders count
- Total items
- Items in tray
- Items packed
- Damaged items count
- Total boxes
- Recent scan activity (last 10)

**Actions**:
- Start Scanning (→ scan-tray)
- Start Packing (→ scan-box)
- Upload New Orders (→ upload)
- View Warehouse (→ warehouse)
- Manage Items (→ items)
- Manage Boxes (→ boxes)
- View Reports (→ reports)
- Broadcast Manager (→ broadcast)
- Whatnot Postage (→ postage)
- Barcode Generator (→ barcodes)
- Product Lister (→ product-lister)

**Real-Time Updates**:
- Subscribes to: orders, items, boxes, scan_logs
- Auto-refreshes stats
- Updates every scan
- Mobile sync

#### UploadOrders
**File**: `components/UploadOrders.tsx`  
**Purpose**: Import orders from files

**Supported Formats**:
- CSV (Whatnot export)
- PDF (Whatnot postage)

**Process**:
1. File selection
2. Validation
3. Preview data
4. Duplicate detection
5. Usage limit check
6. Database insert
7. Success confirmation

**Error Handling**:
- Invalid file format
- Missing required columns
- Duplicate items
- Usage limit exceeded
- Network errors
- Database errors

#### ScanToTray
**File**: `components/ScanToTray.tsx`  
**Purpose**: Assign warehouse locations

**State Management**:
- All orders with items
- Current scan input
- Recent scans (last 10)
- Volume level
- Last scanned item ID
- Scan result overlay
- Contextual tips
- Achievements

**Scanning Methods**:
- USB scanner input
- Camera modal
- Manual entry

**Feedback Systems**:
- Audio (beeps, tones)
- Visual (overlays, flashes)
- Voice (text-to-speech)
- Haptic (mobile vibration)

**Features**:
- Tray heat map
- Progress visualization
- Undo last scan
- Achievement system
- Tips and suggestions
- Real-time sync

#### ScanToBox
**File**: `components/ScanToBox.tsx`  
**Purpose**: Pack orders with verification

**Workflow**:
1. Select order to pack
2. Order status → 'packing'
3. Display items needed
4. Scan each item
5. Verify item belongs to order
6. All items scanned → complete
7. Optional tracking number
8. Order status → 'complete'

**Verification**:
- Item must belong to current order
- Wrong item rejected immediately
- Audio/visual alerts
- Progress tracking
- Cannot skip items

**Special Handling**:
- Tracking number prompt
- Multiple box support
- Damaged item notes
- Customer notes

#### WarehouseLocations
**File**: `components/WarehouseLocations.tsx`  
**Purpose**: Visualize warehouse layout

**Visualization**:
- Heat map by item density
- Color gradients
- Interactive locations
- Click for details

**Management**:
- Create locations
- Edit capacities
- Disable locations
- View contents
- Export map

#### ItemManagement
**File**: `components/ItemManagement.tsx`  
**Purpose**: Search and manage items

**Features**:
- Search by multiple criteria
- Filter by status, location, condition
- Sort by any column
- Edit item details
- View item history
- Bulk operations
- Export to CSV

**Actions**:
- Move item
- Change status
- Add notes
- Mark damaged
- Delete item
- View order

#### BoxManagement
**File**: `components/BoxManagement.tsx`  
**Purpose**: Manage packed boxes

**Features**:
- List all boxes
- Filter by status
- View contents
- Add tracking number
- Print shipping label
- Reopen box (with permissions)
- Archive old boxes

#### ReportsAnalytics
**File**: `components/ReportsAnalytics.tsx`  
**Purpose**: Business intelligence

**Report Types**:
- Performance metrics
- Inventory reports
- User productivity
- Time analysis
- Error rates
- Forecasting

**Export Formats**:
- CSV
- Excel
- PDF
- JSON

#### ChatPanel
**File**: `components/ChatPanel.tsx`  
**Purpose**: Team communication

**Features**:
- Multiple chat rooms
- Direct messages
- @mentions
- File attachments
- Typing indicators
- Read receipts
- Online status
- Message history

**Real-Time**:
- Supabase Realtime
- Instant delivery
- Presence tracking
- Mobile notifications

#### BroadcastManager
**File**: `components/BroadcastManager.tsx`  
**Purpose**: Create announcements

#### BroadcastBanner
**File**: `components/BroadcastBanner.tsx`  
**Purpose**: Display announcements

**Priority Levels**:
- Low (blue)
- Medium (yellow)
- High (red)
- Critical (flashing)

#### WhatnotProductLister
**File**: `components/WhatnotProductLister.tsx`  
**Purpose**: AI product descriptions

**Process**:
1. Scan/enter barcode
2. Take photos (optional)
3. Generate with AI
4. Edit content
5. Copy to clipboard
6. Paste to Whatnot

#### WhatnotPostage
**File**: `components/WhatnotPostage.tsx`  
**Purpose**: Extract shipping labels

#### WhatnotSettings
**File**: `components/WhatnotSettings.tsx`  
**Purpose**: Configure Whatnot integration

#### WhatnotMessageCard
**File**: `components/WhatnotMessageCard.tsx`  
**Purpose**: Display customer messages

---

### Mobile Components

#### MobileDashboard
**File**: `components/MobileDashboard.tsx`  
**Purpose**: Mobile home screen

#### MobileScanToBox
**File**: `components/MobileScanToBox.tsx`  
**Purpose**: Mobile packing interface

#### MobileItemList
**File**: `components/MobileItemList.tsx`  
**Purpose**: Browse items on mobile

#### MobileBoxManagement
**File**: `components/MobileBoxManagement.tsx`  
**Purpose**: Manage boxes on mobile

#### MobileProductPhoto
**File**: `components/MobileProductPhoto.tsx`  
**Purpose**: Take product photos

**Features**:
- Camera access
- Multiple photos
- Real-time upload
- Session sync
- QR code linking

---

### Utility Components

#### CameraScannerModal
**File**: `components/CameraScannerModal.tsx`  
**Purpose**: Camera barcode scanning

**Library**: html5-qrcode

**Features**:
- Auto-focus
- Torch/flash control
- Barcode format detection
- Continuous scan mode
- Error handling

#### ScanResultOverlay
**File**: `components/ScanResultOverlay.tsx`  
**Purpose**: Visual scan feedback

**States**:
- Success (green)
- Error (red)
- Duplicate (yellow)
- Wrong customer (orange)

#### ProgressVisualization
**File**: `components/ProgressVisualization.tsx`  
**Purpose**: Visual progress bars

#### TrayHeatMap
**File**: `components/TrayHeatMap.tsx`  
**Purpose**: Warehouse visualization

#### AchievementBadge
**File**: `components/AchievementBadge.tsx`  
**Purpose**: Display achievements

#### UndoScanModal
**File**: `components/UndoScanModal.tsx`  
**Purpose**: Undo last scan

#### UsageLimitWarning
**File**: `components/UsageLimitWarning.tsx`  
**Purpose**: Warn about limits

#### UpgradePromptModal
**File**: `components/UpgradePromptModal.tsx`  
**Purpose**: Prompt to upgrade plan

#### UserProfileMenu
**File**: `components/UserProfileMenu.tsx`  
**Purpose**: User account menu

**Features**:
- User info display
- Navigation to subscription
- Settings link
- Logout button

#### CookieConsent
**File**: `components/CookieConsent.tsx`  
**Purpose**: GDPR cookie consent

#### ConsentManagement
**File**: `components/ConsentManagement.tsx`  
**Purpose**: Manage privacy preferences

#### BarcodeNumbers (Component)
**File**: `components/BarcodeNumbers.tsx`  
**Purpose**: Generate custom barcodes

**Features**:
- Generate sequential numbers
- Multiple barcode formats
- Bulk generation
- Print labels
- Export as images

---

## Backend Architecture

### Database Schema (48 Tables)

#### Core Tables

**organizations**
```sql
Purpose: Multi-tenant organization records
Columns:
- id (uuid, primary key)
- name (text) - Organization name
- slug (text, unique) - URL-friendly identifier
- industry (text) - Business type
- company_size (text) - Employee count
- owner_id (uuid) - References auth.users
- created_at (timestamp)
- updated_at (timestamp)
- is_legacy (boolean) - Migrated data flag

Indexes:
- idx_organizations_slug
- idx_organizations_owner_id

RLS Policies:
- Members can read own organization
- Owners can update own organization
```

**organization_members**
```sql
Purpose: User membership in organizations
Columns:
- id (uuid, primary key)
- org_id (uuid) - References organizations
- user_id (uuid) - References auth.users
- role (text) - owner/admin/member/viewer
- invited_by (uuid) - References auth.users
- invited_at (timestamp)
- joined_at (timestamp)
- status (text) - invited/active/suspended

Indexes:
- idx_org_members_org_id
- idx_org_members_user_id
- unique(org_id, user_id)

RLS Policies:
- Members can read own org memberships
- Admins can manage memberships
```

**orders**
```sql
Purpose: Customer orders
Columns:
- id (uuid, primary key)
- org_id (uuid) - References organizations
- user_id (uuid) - References auth.users (uploader)
- customer_number (text) - Whatnot username
- box_size (text) - Small/Medium/Large
- tray_location (text) - Warehouse location
- tracking_number (text) - Shipping tracking
- tracking_scanned_at (timestamp) - When verified
- status (text) - pending/in_tray/ready_to_box/packing/complete
- created_at (timestamp)
- completed_at (timestamp)

Indexes:
- idx_orders_org_id
- idx_orders_status
- idx_orders_customer_number
- idx_orders_tray_location

RLS Policies:
- Authenticated users can CRUD own org orders
- Public read access (for unauthenticated scanning)
```

**items**
```sql
Purpose: Individual items in orders
Columns:
- id (uuid, primary key)
- org_id (uuid) - References organizations
- order_id (uuid) - References orders
- item_number (text) - Barcode/SKU
- status (text) - pending/in_tray/packed/on_floor
- condition (text) - new/used/damaged
- location (text) - Current warehouse location
- notes (text) - Free-form notes
- scanned_to_tray_at (timestamp)
- scanned_to_box_at (timestamp)
- is_floor_item (boolean) - Too large for tray
- last_moved_at (timestamp)
- last_modified_by (uuid) - References auth.users
- created_at (timestamp)

Indexes:
- idx_items_org_id
- idx_items_order_id
- idx_items_item_number
- idx_items_status
- idx_items_location

RLS Policies:
- Authenticated users can CRUD own org items
- Public read/update access
```

**scan_logs**
```sql
Purpose: Audit trail of all scans
Columns:
- id (uuid, primary key)
- org_id (uuid) - References organizations
- item_id (uuid) - References items
- order_id (uuid) - References orders
- user_id (uuid) - References auth.users (scanner)
- scan_type (text) - to_tray/to_box
- result (text) - success/duplicate/wrong_customer/not_found
- scanned_at (timestamp)

Indexes:
- idx_scan_logs_org_id
- idx_scan_logs_scanned_at
- idx_scan_logs_user_id

RLS Policies:
- Public insert access (for scanning)
- Authenticated users can read own org logs
```

**boxes**
```sql
Purpose: Packed boxes ready to ship
Columns:
- id (uuid, primary key)
- org_id (uuid) - References organizations
- box_number (text) - Unique box identifier
- status (text) - open/closed
- created_at (timestamp)
- closed_at (timestamp)

Indexes:
- idx_boxes_org_id
- idx_boxes_status

RLS Policies:
- Authenticated users can CRUD own org boxes
```

**item_history**
```sql
Purpose: Audit trail for item changes
Columns:
- id (uuid, primary key)
- org_id (uuid)
- item_id (uuid) - References items
- user_id (uuid) - References auth.users
- action (text) - scanned_to_tray/packed_to_box/moved/etc
- previous_status (text)
- new_status (text)
- previous_location (text)
- new_location (text)
- notes (text)
- created_at (timestamp)

Indexes:
- idx_item_history_item_id
- idx_item_history_created_at
```

**warehouse_locations**
```sql
Purpose: Physical warehouse layout
Columns:
- id (uuid, primary key)
- org_id (uuid)
- location_name (text) - A1, B2, etc.
- capacity (integer) - Max items
- current_count (integer) - Items currently stored
- is_active (boolean)
- last_used_at (timestamp)
- created_at (timestamp)

Indexes:
- idx_warehouse_locations_org_id
- unique(org_id, location_name)
```

#### Subscription & Billing Tables

**subscription_plans**
```sql
Purpose: Available subscription tiers
Columns:
- id (uuid, primary key)
- name (text) - Plan name
- slug (text, unique) - free/starter/pro/enterprise
- description (text)
- price_monthly (decimal) - Monthly price
- price_yearly (decimal) - Yearly price
- is_active (boolean)
- sort_order (integer) - Display order
- features (jsonb) - Feature list
- limits (jsonb) - Usage limits:
  * orders_per_month (integer, -1 = unlimited)
  * users (integer)
  * data_retention_days (integer)
  * api_calls_per_day (integer)
- created_at (timestamp)
- updated_at (timestamp)

Default Plans:
1. Free Tier (slug: free)
   - 50 orders/month
   - 1 user
   - 30-day retention
   
2. Starter (slug: starter)
   - 500 orders/month
   - 5 users
   - 90-day retention
   
3. Professional (slug: pro)
   - 2000 orders/month
   - 15 users
   - 365-day retention
   
4. Enterprise (slug: enterprise)
   - Unlimited (-1)
   - Unlimited users
   - Unlimited retention
```

**organization_subscriptions**
```sql
Purpose: Active subscriptions
Columns:
- id (uuid, primary key)
- org_id (uuid) - References organizations
- plan_id (uuid) - References subscription_plans
- status (text) - active/canceled/past_due/trialing/incomplete
- billing_cycle (text) - monthly/yearly
- current_period_start (timestamp)
- current_period_end (timestamp)
- cancel_at_period_end (boolean)
- canceled_at (timestamp)
- trial_start (timestamp)
- trial_end (timestamp)
- stripe_customer_id (text) - Stripe customer ID
- stripe_subscription_id (text) - Stripe subscription ID
- created_at (timestamp)
- updated_at (timestamp)

Indexes:
- idx_org_subscriptions_org_id
- idx_org_subscriptions_plan_id
- idx_org_subscriptions_status
```

**usage_tracking**
```sql
Purpose: Track usage metrics
Columns:
- id (uuid, primary key)
- org_id (uuid)
- metric_name (text) - orders_scanned/items_tracked/api_calls
- metric_value (integer) - Current count
- period_start (timestamp)
- period_end (timestamp)
- created_at (timestamp)
- updated_at (timestamp)

Indexes:
- idx_usage_tracking_org_id
- idx_usage_tracking_period
- unique(org_id, metric_name, period_start)

Metrics:
- orders_scanned: Monthly count
- items_tracked: Monthly count
- api_calls: Daily count
```

**stripe_events**
```sql
Purpose: Webhook event log
Columns:
- id (uuid, primary key)
- stripe_event_id (text, unique)
- event_type (text) - customer.created, invoice.paid, etc.
- processed (boolean)
- error (text)
- raw_event (jsonb)
- created_at (timestamp)
```

**invoices**
```sql
Purpose: Billing history
Columns:
- id (uuid, primary key)
- org_id (uuid)
- stripe_invoice_id (text)
- amount (decimal)
- currency (text)
- status (text) - paid/unpaid/void
- invoice_date (timestamp)
- due_date (timestamp)
- paid_at (timestamp)
- invoice_pdf_url (text)
- created_at (timestamp)
```

#### Whatnot Integration Tables

**whatnot_messages**
```sql
Purpose: Customer messages from Whatnot
Columns:
- id (uuid, primary key)
- org_id (uuid)
- message_id (text, unique) - Whatnot message ID
- customer_username (text)
- message_text (text)
- category (text) - shipping/product/complaint/general
- replied (boolean)
- reply_text (text)
- replied_at (timestamp)
- created_at (timestamp)

Indexes:
- idx_whatnot_messages_org_id
- idx_whatnot_messages_customer
- idx_whatnot_messages_replied
```

**whatnot_settings**
```sql
Purpose: Whatnot integration config
Columns:
- id (uuid, primary key)
- org_id (uuid, unique)
- whatnot_username (text)
- whatnot_password_encrypted (text)
- openai_api_key_encrypted (text)
- operating_hours_start (time)
- operating_hours_end (time)
- timezone (text)
- auto_reply_enabled (boolean)
- notification_email (text)
- created_at (timestamp)
- updated_at (timestamp)
```

**product_listings**
```sql
Purpose: AI-generated product listings
Columns:
- id (uuid, primary key)
- org_id (uuid)
- user_id (uuid)
- barcode (text)
- product_title (text)
- product_description (text)
- bullet_points (jsonb) - Array of strings
- image_urls (jsonb) - Array of image URLs
- raw_ai_response (jsonb)
- created_at (timestamp)

Indexes:
- idx_product_listings_org_id
- idx_product_listings_barcode

RLS: Public read/insert (for unauthenticated use)
```

**product_image_sync**
```sql
Purpose: Mobile-to-desktop photo sync
Columns:
- id (uuid, primary key)
- session_id (text) - Links mobile to desktop
- image_data (text) - Base64 or storage URL
- uploaded_at (timestamp)
- expires_at (timestamp) - Auto-delete after 1 hour

Indexes:
- idx_product_image_sync_session_id

RLS: Public insert/read
```

**pdf_uploads**
```sql
Purpose: Track PDF uploads
Columns:
- id (uuid, primary key)
- org_id (uuid)
- user_id (uuid)
- filename (text)
- file_path (text) - Supabase Storage path
- file_size (integer)
- upload_type (text) - orders/postage
- processed (boolean)
- orders_extracted (integer)
- items_extracted (integer)
- error_message (text)
- uploaded_at (timestamp)
- processed_at (timestamp)
```

**pdf_extraction_logs**
```sql
Purpose: PDF parsing logs
Columns:
- id (uuid, primary key)
- org_id (uuid)
- upload_id (uuid) - References pdf_uploads
- page_number (integer)
- extracted_data (jsonb)
- success (boolean)
- error_details (text)
- created_at (timestamp)
```

#### Communication Tables

**chat_rooms**
```sql
Purpose: Team chat rooms
Columns:
- id (uuid, primary key)
- org_id (uuid)
- name (text)
- room_type (text) - general/department/direct/customer
- is_active (boolean)
- created_by (uuid)
- created_at (timestamp)
```

**chat_messages**
```sql
Purpose: Chat message history
Columns:
- id (uuid, primary key)
- org_id (uuid)
- room_id (uuid) - References chat_rooms
- user_id (uuid) - References auth.users
- message_text (text)
- attachment_url (text)
- is_edited (boolean)
- edited_at (timestamp)
- created_at (timestamp)

Indexes:
- idx_chat_messages_room_id
- idx_chat_messages_created_at
```

**chat_participants**
```sql
Purpose: Chat room membership
Columns:
- id (uuid, primary key)
- room_id (uuid)
- user_id (uuid)
- last_read_at (timestamp)
- joined_at (timestamp)
```

**broadcast_announcements**
```sql
Purpose: System announcements
Columns:
- id (uuid, primary key)
- org_id (uuid)
- created_by (uuid)
- title (text)
- message (text)
- priority (text) - low/medium/high/critical
- target_roles (jsonb) - Array of roles
- is_active (boolean)
- expires_at (timestamp)
- created_at (timestamp)

Indexes:
- idx_broadcast_announcements_org_id
- idx_broadcast_announcements_is_active
```

**announcement_receipts**
```sql
Purpose: Track who viewed announcements
Columns:
- id (uuid, primary key)
- announcement_id (uuid)
- user_id (uuid)
- viewed_at (timestamp)
- acknowledged (boolean)
```

#### Security & Analytics Tables

**security_events**
```sql
Purpose: Security audit log
Columns:
- id (uuid, primary key)
- org_id (uuid)
- user_id (uuid)
- event_type (text) - login/logout/permission_change/etc
- ip_address (text)
- user_agent (text)
- success (boolean)
- details (jsonb)
- created_at (timestamp)
```

**user_sessions**
```sql
Purpose: Active session tracking
Columns:
- id (uuid, primary key)
- user_id (uuid)
- session_token (text)
- ip_address (text)
- device_info (text)
- last_activity (timestamp)
- created_at (timestamp)
- expires_at (timestamp)
```

**analytics_events**
```sql
Purpose: Feature usage tracking
Columns:
- id (uuid, primary key)
- org_id (uuid)
- user_id (uuid)
- event_name (text) - scan_completed/order_packed/etc
- event_data (jsonb)
- created_at (timestamp)

Indexes:
- idx_analytics_events_org_id
- idx_analytics_events_event_name
- idx_analytics_events_created_at
```

**report_schedules**
```sql
Purpose: Scheduled report generation
Columns:
- id (uuid, primary key)
- org_id (uuid)
- created_by (uuid)
- report_type (text)
- schedule (text) - daily/weekly/monthly
- recipients (jsonb) - Array of emails
- is_active (boolean)
- last_run (timestamp)
- next_run (timestamp)
```

#### Email System Tables

**email_queue**
```sql
Purpose: Outgoing email queue
Columns:
- id (uuid, primary key)
- org_id (uuid)
- to_email (text)
- from_email (text)
- subject (text)
- body_html (text)
- body_text (text)
- template_name (text)
- template_data (jsonb)
- status (text) - pending/sent/failed
- sent_at (timestamp)
- error_message (text)
- created_at (timestamp)
```

**email_templates**
```sql
Purpose: Reusable email templates
Columns:
- id (uuid, primary key)
- template_name (text, unique)
- subject (text)
- body_html (text)
- body_text (text)
- variables (jsonb) - Template variable definitions
- is_active (boolean)
```

**email_preferences**
```sql
Purpose: User email settings
Columns:
- id (uuid, primary key)
- user_id (uuid, unique)
- marketing_emails (boolean)
- order_notifications (boolean)
- weekly_reports (boolean)
- system_alerts (boolean)
- updated_at (timestamp)
```

#### Consent & Privacy Tables

**user_consents**
```sql
Purpose: GDPR consent tracking
Columns:
- id (uuid, primary key)
- user_id (uuid)
- consent_type (text) - cookies/analytics/marketing
- granted (boolean)
- ip_address (text)
- user_agent (text)
- granted_at (timestamp)
- revoked_at (timestamp)
```

**data_deletion_requests**
```sql
Purpose: GDPR data deletion
Columns:
- id (uuid, primary key)
- user_id (uuid)
- requested_at (timestamp)
- processed (boolean)
- processed_at (timestamp)
- processed_by (uuid)
```

#### Configuration Tables

**barcode_configs**
```sql
Purpose: Barcode generation settings
Columns:
- id (uuid, primary key)
- org_id (uuid)
- barcode_format (text) - CODE128/UPC/EAN/etc
- prefix (text)
- next_number (integer)
- length (integer)
- created_at (timestamp)
- updated_at (timestamp)
```

**system_settings**
```sql
Purpose: Global system configuration
Columns:
- id (uuid, primary key)
- setting_key (text, unique)
- setting_value (jsonb)
- description (text)
- updated_at (timestamp)
```

---

### Edge Functions (35 Functions)

#### Authentication & User Management

**send-welcome-email**
```typescript
Purpose: Send welcome email to new users
Trigger: After user signup
Input:
  - user_id
  - email
  - name
Process:
  1. Load email template
  2. Populate with user data
  3. Send via Resend API
  4. Log in email_queue
```

**send-team-invitation**
```typescript
Purpose: Invite team members
Trigger: Admin invites user
Input:
  - email
  - org_id
  - role
  - invited_by
Process:
  1. Create invitation record
  2. Generate invitation token
  3. Send invitation email
  4. Set expiration (7 days)
```

#### Order Processing

**extract-whatnot-pdf**
```typescript
Purpose: Extract orders from Whatnot PDFs
Trigger: PDF upload
Input:
  - pdf_file (binary)
  - org_id
Process:
  1. Parse PDF with pdf-parse library
  2. Extract text content
  3. Identify order patterns
  4. Parse customer names, items, tracking
  5. Structure data as JSON
  6. Store in pdf_extraction_logs
Output:
  - orders_array[]
  - items_array[]
  - extraction_metadata
```

**clear-all-orders**
```typescript
Purpose: Delete all orders (with confirmation)
Trigger: User request
Input:
  - org_id
  - confirmation_code
Process:
  1. Verify user is admin/owner
  2. Check confirmation code
  3. Delete in order:
     - scan_logs
     - item_history
     - items
     - boxes
     - orders
  4. Reset usage counters
Security: Requires elevated permissions
```

#### Subscription & Billing

**stripe-checkout**
```typescript
Purpose: Create Stripe checkout session
Trigger: User clicks subscribe
Input:
  - org_id
  - plan_id
  - billing_cycle
Process:
  1. Get plan details
  2. Create/retrieve Stripe customer
  3. Create checkout session
  4. Return checkout URL
Output:
  - checkout_session_url
```

**stripe-customer-portal**
```typescript
Purpose: Access Stripe billing portal
Trigger: User clicks manage billing
Input:
  - org_id
Process:
  1. Get Stripe customer ID
  2. Create portal session
  3. Return portal URL
Output:
  - portal_url
```

**stripe-update-subscription**
```typescript
Purpose: Change subscription plan
Trigger: User upgrades/downgrades
Input:
  - org_id
  - new_plan_id
  - proration (boolean)
Process:
  1. Get current subscription
  2. Calculate proration
  3. Update Stripe subscription
  4. Update local database
```

**stripe-webhook**
```typescript
Purpose: Handle Stripe events
Trigger: Stripe webhook
Input:
  - stripe_event (webhook payload)
Process:
  1. Verify webhook signature
  2. Log event in stripe_events
  3. Handle event type:
     - customer.subscription.created
     - customer.subscription.updated
     - customer.subscription.deleted
     - invoice.paid
     - invoice.payment_failed
     - etc.
  4. Update org_subscriptions
  5. Send notifications
Security: Webhook secret verification
```

**process-subscription-renewals**
```typescript
Purpose: Handle subscription renewals
Trigger: Cron (daily)
Process:
  1. Find expiring subscriptions
  2. Attempt to charge via Stripe
  3. If success: Extend period
  4. If failed: Mark past_due
  5. Send notifications
```

**retry-failed-payments**
```typescript
Purpose: Retry failed charges
Trigger: Cron (daily)
Process:
  1. Find past_due subscriptions
  2. Retry Stripe charge
  3. Update status
  4. Notify customer
```

**reset-monthly-usage**
```typescript
Purpose: Reset usage counters
Trigger: Cron (1st of month)
Process:
  1. Archive previous month's usage
  2. Create new usage_tracking records
  3. Set metric_value to 0
  4. Update period dates
```

**send-trial-reminders**
```typescript
Purpose: Notify trial expiration
Trigger: Cron (daily)
Process:
  1. Find trials expiring in 3/1 days
  2. Send reminder emails
  3. Suggest upgrade
```

#### Whatnot Integration

**whatnot-check-messages**
```typescript
Purpose: Fetch new Whatnot messages
Trigger: Cron (every 5 minutes)
Process:
  1. For each org with Whatnot enabled:
  2. Connect to Whatnot API
  3. Fetch messages since last check
  4. Store in whatnot_messages
  5. If outside hours → auto-respond
  6. If inside hours → notify staff
```

**whatnot-categorize-message**
```typescript
Purpose: AI message categorization
Trigger: New message received
Input:
  - message_id
  - message_text
Process:
  1. Send message to OpenAI
  2. GPT-4 categorizes:
     - Shipping inquiry
     - Product question
     - Complaint
     - General
  3. Update message.category
  4. Return suggested response
```

**whatnot-send-reply**
```typescript
Purpose: Send reply to Whatnot
Trigger: User sends reply
Input:
  - message_id
  - reply_text
Process:
  1. Get Whatnot credentials
  2. Post reply via Whatnot API
  3. Update message.replied = true
  4. Store reply_text
  5. Log in scan_logs
```

**whatnot-notify**
```typescript
Purpose: Notify staff of messages
Trigger: Message needs attention
Input:
  - message_id
  - org_id
Process:
  1. Get notification preferences
  2. Send email/SMS to staff
  3. Include message content
  4. Link to respond
```

**process-message**
```typescript
Purpose: Process message queue
Trigger: Cron (every minute)
Process:
  1. Dequeue pending messages
  2. Categorize with AI
  3. Auto-respond if needed
  4. Notify if needed
```

#### Product Management

**generate-product-listing**
```typescript
Purpose: AI product descriptions
Trigger: User requests listing
Input:
  - barcode
  - images[] (optional)
  - notes (optional)
Process:
  1. Analyze barcode (lookup product DB)
  2. Analyze images with GPT-4 Vision
  3. Generate:
     - Product title
     - Description paragraph
     - Bullet points (5-7)
     - Keywords
  4. Store in product_listings
Output:
  - product_title
  - product_description
  - bullet_points[]
  - keywords[]
```

#### Reporting & Analytics

**generate-report-export**
```typescript
Purpose: Generate downloadable reports
Trigger: User requests export
Input:
  - report_type
  - date_range
  - filters
  - format (csv/excel/pdf)
Process:
  1. Query relevant data
  2. Apply filters
  3. Format as requested
  4. Upload to Supabase Storage
  5. Return download URL
```

**run-custom-report**
```typescript
Purpose: Execute custom reports
Trigger: User runs custom report
Input:
  - sql_query (validated)
  - parameters
Process:
  1. Validate SQL (prevent injection)
  2. Execute query
  3. Return results
  4. Cache for reuse
Security: Strict SQL validation
```

**send-scheduled-reports**
```typescript
Purpose: Email scheduled reports
Trigger: Cron (daily/weekly/monthly)
Process:
  1. Find due report_schedules
  2. Generate report
  3. Email to recipients
  4. Update last_run
```

#### Email System

**send-email**
```typescript
Purpose: Generic email sender
Trigger: Various (transactional emails)
Input:
  - to_email
  - subject
  - body_html
  - body_text
  - template_name (optional)
Process:
  1. If template: Load and populate
  2. Send via Resend API
  3. Log in email_queue
  4. Handle delivery status
```

**send-broadcast-email**
```typescript
Purpose: Bulk email to team
Trigger: Admin sends broadcast
Input:
  - org_id
  - subject
  - message
  - recipients[]
Process:
  1. For each recipient:
  2. Queue email
  3. Track delivery
  4. Log failures
```

**process-email-queue**
```typescript
Purpose: Process email queue
Trigger: Cron (every minute)
Process:
  1. Get pending emails
  2. Send via Resend
  3. Update status
  4. Retry failed (max 3 times)
```

#### Background Jobs

**jobs-next**
```typescript
Purpose: Get next queued job
Trigger: Worker poll
Process:
  1. Get oldest pending job
  2. Mark as processing
  3. Return job details
```

**jobs-ack**
```typescript
Purpose: Acknowledge job completion
Trigger: Worker finishes job
Input:
  - job_id
  - result (success/error)
Process:
  1. Update job status
  2. Log result
  3. Trigger dependent jobs
```

#### Maintenance & Monitoring

**backup-database**
```typescript
Purpose: Create database backup
Trigger: Cron (daily)
Process:
  1. Export database to SQL
  2. Compress with gzip
  3. Upload to Supabase Storage
  4. Rotate old backups (keep 30 days)
  5. Notify admin
```

**system-health-check**
```typescript
Purpose: Monitor system health
Trigger: Cron (every 5 minutes)
Process:
  1. Check database connection
  2. Check external APIs
  3. Check disk space
  4. Check error rates
  5. Alert if issues
```

**enforce-data-retention**
```typescript
Purpose: Delete old data per plan limits
Trigger: Cron (daily)
Process:
  1. For each org:
  2. Get data_retention_days from plan
  3. Delete data older than limit:
     - scan_logs
     - item_history
     - completed orders (optional)
  4. Archive before deletion
```

#### Webhooks

**webhooks-inbound**
```typescript
Purpose: Receive external webhooks
Trigger: External service posts
Input:
  - service_name
  - payload
Process:
  1. Verify signature
  2. Parse payload
  3. Route to handler
  4. Log event
Supported Services:
  - Stripe
  - Twilio
  - Zapier
  - Custom integrations
```

**manual-send**
```typescript
Purpose: Manual API calls
Trigger: Admin tools
Input: Various
Process: Depends on function
Use Case: Testing, debugging
```

**outbound-send-reply**
```typescript
Purpose: Send outbound API calls
Trigger: Various (Whatnot replies, etc.)
Input:
  - service
  - endpoint
  - payload
Process:
  1. Format request
  2. Send to external API
  3. Handle response
  4. Log result
```

---

### Row Level Security (RLS) Policies

**Philosophy**: Multi-tenant data isolation with performance

**Policy Structure**:
```sql
1. Public Policies (for backward compatibility)
   - Allow public INSERT/UPDATE on core tables
   - Enable unauthenticated scanning
   - Temporary for migration period

2. Organization Policies (primary security)
   - authenticated users can access own org data
   - Filters by org_id automatically
   - Enforced on all queries

3. Role-Based Policies
   - Owner: Full access to org
   - Admin: Management access
   - Member: Standard operations
   - Viewer: Read-only access

4. Performance Indexes
   - Index on every org_id column
   - Composite indexes for common queries
   - Optimized for RLS filtering
```

**Example Policy**:
```sql
-- Allow members to read their org's orders
CREATE POLICY "Members can read own org orders"
ON orders
FOR SELECT
TO authenticated
USING (
  org_id IN (
    SELECT org_id
    FROM organization_members
    WHERE user_id = auth.uid()
    AND status = 'active'
  )
);

-- Allow members to insert orders
CREATE POLICY "Members can insert org orders"
ON orders
FOR INSERT
TO authenticated
WITH CHECK (
  org_id IN (
    SELECT org_id
    FROM organization_members
    WHERE user_id = auth.uid()
    AND status = 'active'
  )
);
```

---

### Real-Time Subscriptions

**Supabase Realtime** enables live updates via WebSockets

**Subscribed Tables**:
- orders
- items
- boxes
- scan_logs
- chat_messages
- broadcast_announcements
- whatnot_messages

**Example Subscription** (`components/EnhancedDashboard.tsx`):
```typescript
const ordersSubscription = supabase
  .channel('orders_realtime')
  .on('postgres_changes', {
    event: '*',  // INSERT/UPDATE/DELETE
    schema: 'public',
    table: 'orders'
  }, (payload) => {
    // Reload stats when orders change
    loadStats();
  })
  .subscribe();
```

**Benefits**:
- No polling required
- Instant updates across devices
- Desktop ↔ Mobile sync
- Team collaboration
- Live dashboard metrics

**Performance**:
- Filter subscriptions by org_id
- Unsubscribe on component unmount
- Debounce rapid updates
- Handle reconnection automatically

---

## Data Flow Diagrams

### Order Lifecycle Flow

```
User Action                Database Changes              UI Updates
───────────              ─────────────────             ─────────────

1. Upload CSV
   └─> Parse CSV          CREATE orders (status: pending)     Dashboard
       Extract items  →   CREATE items (status: pending)  →   stats refresh
       Check limits       UPDATE usage_tracking              Show success

2. Scan to Tray
   └─> Scan barcode      UPDATE items.status = 'in_tray'     Visual
       Lookup item   →   UPDATE items.location           →   feedback
       Assign tray       UPDATE orders.status = 'in_tray'    Overlay
       Voice feedback    INSERT scan_logs                   Audio beep

3. All Items Scanned
   └─> Check order       UPDATE orders.status                Dashboard
       completeness  →     = 'ready_to_box'              →   updates
                          INSERT item_history                Queue shows

4. Pack to Box
   └─> Select order      UPDATE orders.status = 'packing'    Progress
       Scan items    →   UPDATE items.status = 'packed'  →   bar
       Verify each       UPDATE items.scanned_to_box_at     increases
       Complete          INSERT scan_logs                   Feedback

5. Order Complete
   └─> Enter tracking    UPDATE orders.status = 'complete'   Celebration
       Close box     →   UPDATE orders.completed_at      →   animation
       Archive           UPDATE boxes.status = 'closed'     Dashboard
                          INSERT item_history                refreshes
```

### Authentication Flow

```
User Action              Backend Process               Database/Session
───────────              ───────────────              ─────────────────

1. Visit /signup
   └─> Enter email       Validate email format         (none)
       Enter password    Check password strength       (none)
       Enter org name    (client-side validation)      (none)
       Submit form   →

2. Create Account
   └─> POST to           Call Supabase Auth        →   CREATE auth.users
       AuthContext       Generate user ID              CREATE organizations
       signUp()          Hash password                 CREATE org_members
                         Create org record             CREATE org_subscriptions
                         Assign owner role             (default: Free plan)

3. Send Welcome Email
   └─> Trigger           Call Edge Function        →   INSERT email_queue
       Edge Function     Load email template           (queued)
       Async process     Send via Resend API           UPDATE sent_at

4. Set Session
   └─> Supabase          Generate JWT token        →   localStorage: set
       returns session   24-hour expiration            supabase.auth.token
       Store locally     Refresh token (30 days)       cookie: set

5. Load Dashboard
   └─> GET session       Verify JWT                →   Query organizations
       Load org data     Query org_members             Query org_subscriptions
       Check membership  Load subscription             Query usage_tracking
       Redirect          Set context                   (Ready)
```

### Subscription & Usage Flow

```
User Action              System Check                 Response
───────────              ────────────                ────────

1. Upload Orders (100 orders)
   └─> Click upload      GET current usage        →   Current: 450/500
       Select file       Calculate new: 450+100=550   Projected: 550/500
       Preview           Compare to limit             BLOCK: Over limit

2. Show Upgrade Prompt
   └─> Display modal     Suggest appropriate plan →   "Upgrade to Pro"
       Compare plans     Show pricing                 (2000 orders/month)
       Click upgrade     Redirect                     Navigate /subscription

3. Select Plan
   └─> Choose Pro plan   GET plan details         →   $79/month
       Monthly billing   Calculate proration          (No current subscription)
       Click subscribe   Create checkout session      Generate Stripe URL
       Redirect      →

4. Stripe Checkout
   └─> Enter card        Stripe processes payment →   stripe_customer_id
       Confirm           Webhook: subscription.created  stripe_subscription_id
       Success           CREATE org_subscription      status: active
       Return to app     UPDATE usage limit           limits: Pro plan

5. Retry Upload
   └─> Click upload      GET current usage        →   Current: 450/2000
       Same file         Calculate new: 450+100=550   Projected: 550/2000
       Process           Within limit ✓               ALLOW: Upload
       Success           INCREMENT usage_tracking     New: 550/2000
```

### Real-Time Sync Flow

```
Device A (Desktop)       Supabase Realtime           Device B (Mobile)
──────────────          ─────────────────           ─────────────────

1. User scans item
   Scan barcode         
   UPDATE items     →   Broadcast change        →   (subscribed)
   status='in_tray'     via WebSocket              Receive payload
                        to all clients             Extract item data

2. Mobile UI updates
   (waiting)            (transmitting)              Parse payload
   (waiting)            (transmitting)          →   Update local state
   (waiting)            (transmitting)              Re-render component
                                                    Show item as scanned

3. Dashboard refreshes
   Realtime update      Broadcast continues     →   Dashboard also updates
   loadStats()          (all subscribers)          Stats increment
   Stats refresh        (fan-out)                   Progress bar updates

4. Bidirectional sync
   Desktop scans        
   item #001        →   WebSocket pub/sub       →   Mobile shows item
   
   Mobile scans
   item #002        ←   WebSocket pub/sub       ←   Desktop updates
   
   Both in sync         (real-time)                Both show same data
```

### Barcode Scanning Flow

```
Input Method            Processing                   Result
────────────           ──────────                   ──────

1. USB Scanner
   Scan physical   →   Input field receives      →  Barcode: "123456789"
   barcode             text automatically           Auto-submit on Enter
   (hardware)          Focus maintained             Fastest method

2. Camera Scanner
   Click camera    →   Open camera modal         →  Camera activates
   button              Request camera permission    html5-qrcode starts
   Point at label      Detect barcode format        Auto-detect
   Auto-capture        Decode barcode           →   Barcode: "123456789"
   Close modal         Close modal                  Submit automatically

3. Manual Entry
   Type barcode    →   Input field               →  Barcode: "123456789"
   Press Enter         Keyboard entry               Manual submit
   (backup method)     For damaged labels           Slower but works

4. Barcode Normalization
   Raw input       →   Remove spaces/dashes      →  Normalized value
   "123-456-789"       Convert to uppercase         "123456789"
   Various formats     Zero-pad if needed           Standard format
   UPC-E               Convert UPC-E to UPC-A       Consistent lookup

5. Database Lookup
   Normalized      →   Query items table         →  Find match
   barcode             WHERE item_number =          item_id: uuid
   "123456789"         AND org_id =                 order_id: uuid
                        AND status IN (...)          Validation ✓

6. Process Scan
   Valid item      →   UPDATE item                → Success feedback
   Belongs to org      INSERT scan_log              Visual overlay
   Correct status      INSERT item_history          Audio beep
   Not duplicate       Broadcast realtime           Voice announce
```

---

## Integration Details

### Supabase Integration

**Setup**:
```typescript
// src/lib/supabase.ts
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

**Features Used**:
- **Database**: PostgreSQL with RLS
- **Auth**: Email/password, magic links
- **Storage**: File uploads (PDFs, images)
- **Realtime**: WebSocket subscriptions
- **Edge Functions**: 35 serverless functions
- **Webhooks**: Incoming webhook handler

**Best Practices**:
- Use RLS for security
- Index org_id on all tables
- Subscribe to specific channels
- Unsubscribe on unmount
- Handle connection errors
- Use transactions for complex operations

### OpenAI Integration

**Used For**:
1. Product listing generation
2. Whatnot message categorization
3. Auto-response generation
4. Image analysis (GPT-4 Vision)

**API Calls** (`supabase/functions/`):
```typescript
// generate-product-listing
const completion = await openai.chat.completions.create({
  model: "gpt-4",
  messages: [
    {
      role: "system",
      content: "You are a product description expert..."
    },
    {
      role: "user",
      content: `Generate a product listing for barcode ${barcode}`
    }
  ],
  temperature: 0.7,
  max_tokens: 500
});
```

**Cost Optimization**:
- Cache generated listings
- Use GPT-3.5 for categorization (cheaper)
- Use GPT-4 only for complex descriptions
- Set max_tokens limits
- Track API usage

### Stripe Integration

**Purpose**: Subscription billing

**Flow**:
1. User selects plan → `stripe-checkout` function
2. Creates checkout session
3. Redirects to Stripe hosted page
4. User enters payment
5. Stripe webhook → `stripe-webhook` function
6. Updates `organization_subscriptions`
7. Redirects back to app

**Customer Portal**:
- Managed by Stripe
- Update payment methods
- View invoices
- Cancel subscription
- All handled by Stripe

**Webhook Events**:
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`
- `payment_method.attached`

### Resend Integration

**Purpose**: Transactional emails

**Email Types**:
- Welcome email (new user)
- Team invitation
- Password reset
- Order notifications
- Weekly reports
- Trial reminders
- Broadcast emails

**API Call**:
```typescript
// supabase/functions/send-email
await resend.emails.send({
  from: 'Scan2Tray <noreply@scan2tray.com>',
  to: toEmail,
  subject: subject,
  html: bodyHtml,
  text: bodyText
});
```

**Templates**:
- Stored in `email_templates` table
- Supports variables: {{name}}, {{link}}, etc.
- HTML and plain text versions
- Responsive design

### html5-qrcode (Barcode Scanning)

**Library**: html5-qrcode v2.3.8

**Usage** (`components/CameraScannerModal.tsx`):
```typescript
import { Html5Qrcode } from 'html5-qrcode';

const scanner = new Html5Qrcode("reader");

await scanner.start(
  { facingMode: "environment" },
  { fps: 10, qrbox: { width: 250, height: 250 } },
  (decodedText) => {
    // Barcode detected
    onScan(decodedText);
    scanner.stop();
  }
);
```

**Supported Formats**:
- UPC-A, UPC-E
- EAN-13, EAN-8
- Code 128
- Code 39
- QR Code
- DataMatrix

**Mobile Optimization**:
- Use rear camera by default
- Torch/flashlight control
- Auto-stop on success
- Error handling
- Permission requests

### jsbarcode (Barcode Generation)

**Library**: jsbarcode v3.12.1

**Usage** (`src/lib/barcodes.ts`):
```typescript
import JsBarcode from 'jsbarcode';

JsBarcode("#barcode-svg", barcodeValue, {
  format: "CODE128",
  width: 2,
  height: 100,
  displayValue: true
});
```

**Use Cases**:
- Generate custom barcodes
- Print location labels
- Create item labels
- Bulk barcode generation

---

## Technical Reference

### Context Providers

#### AuthContext
**File**: `src/contexts/AuthContext.tsx`

**Purpose**: Global authentication state

**Provides**:
- `user`: Current user object
- `session`: Supabase session
- `loading`: Auth loading state
- `signIn(email, password)`: Login function
- `signUp(email, password)`: Register function
- `signOut()`: Logout function

**Usage**:
```typescript
const { user, signOut } = useAuth();

if (!user) return <Navigate to="/login" />;
```

#### OrganizationContext
**File**: `src/contexts/OrganizationContext.tsx`

**Purpose**: Current organization state

**Provides**:
- `organization`: Organization object
- `membership`: User's membership
- `loading`: Org loading state
- `refreshOrganization()`: Reload function
- `isOwner`: Boolean role check
- `isAdmin`: Boolean role check
- `canManage`: Boolean permission check

**Usage**:
```typescript
const { organization, canManage } = useOrganization();

if (!organization) return <div>No org</div>;
```

#### SubscriptionContext
**File**: `src/contexts/SubscriptionContext.tsx`

**Purpose**: Subscription and usage state

**Provides**:
- `subscription`: Current subscription
- `plan`: Subscription plan details
- `usage`: Current usage metrics
- `limits`: Plan limits
- `canPerformAction(action)`: Limit check
- `loading`: Loading state

**Usage**:
```typescript
const { canPerformAction } = useSubscription();

const canScan = await canPerformAction('scanOrder');
if (!canScan) {
  showUpgradePrompt();
  return;
}
```

### Custom Hooks

#### useUsageLimits
**File**: `src/hooks/useUsageLimits.ts`

**Purpose**: Check and enforce usage limits

**Returns**:
```typescript
{
  orders: { current: number, limit: number, percentage: number },
  users: { current: number, limit: number, percentage: number },
  apiCalls: { current: number, limit: number, percentage: number },
  loading: boolean,
  refresh: () => void
}
```

**Usage**:
```typescript
const { orders, refresh } = useUsageLimits();

if (orders.percentage > 90) {
  showWarning("Approaching limit");
}
```

#### useOrderLimitCheck
**File**: `src/hooks/useUsageLimits.ts`

**Purpose**: Check before uploading orders

**Returns**:
```typescript
{
  checkLimit: () => Promise<{
    allowed: boolean,
    current_usage: number,
    limit: number,
    unlimited: boolean
  }>,
  checking: boolean
}
```

**Usage**:
```typescript
const { checkLimit } = useOrderLimitCheck();

const result = await checkLimit();
if (!result.allowed) {
  alert("Limit reached");
  return;
}
```

### Utility Services

#### voiceService
**File**: `src/utils/voiceService.ts`

**Purpose**: Text-to-speech announcements

**Functions**:
```typescript
speak(text: string): void
setVolume(volume: number): void
setVoice(voiceIndex: number): void
getAvailableVoices(): SpeechSynthesisVoice[]
```

**Usage**:
```typescript
voiceService.speak("Item 12345 scanned to tray A1");
```

#### audioFeedbackService
**File**: `src/utils/audioFeedbackService.ts`

**Purpose**: Audio notifications

**Functions**:
```typescript
playSuccessSound(): void
playErrorSound(): void
playDuplicateSound(): void
playCelebrationSound(): void
setVolume(volume: number): void
```

**Sounds**:
- Success: Pleasant beep (440 Hz)
- Error: Alert tone (220 Hz, repeated)
- Duplicate: Warning buzz (330 Hz)
- Celebration: Ascending tones

#### visualFeedbackService
**File**: `src/utils/visualFeedbackService.ts`

**Purpose**: Visual effects

**Functions**:
```typescript
showSuccessOverlay(itemNumber: string): void
showErrorOverlay(message: string): void
flashColor(color: string): void
createConfetti(): void
cleanup(): void
```

**Effects**:
- Full-screen color overlays
- Fade in/out animations
- Confetti particles (celebrations)
- Shake animations (errors)

#### contextAwareFeedback
**File**: `src/utils/contextAwareFeedback.ts`

**Purpose**: Smart tips based on behavior

**Functions**:
```typescript
getContextualTip(): Promise<string | null>
recordAction(action: string): void
analyzeBehavior(): Promise<Insight>
```

**Tip Examples**:
- "Great pace! You're scanning faster than average"
- "Consider grouping items by tray location"
- "You've been scanning for 2 hours. Take a break?"

#### achievementSystem
**File**: `src/utils/achievementSystem.ts`

**Purpose**: Gamification and motivation

**Functions**:
```typescript
checkAchievements(): Promise<Achievement[]>
unlockAchievement(id: string): void
onAchievementUnlocked(callback): void
getUserAchievements(): Achievement[]
```

**Achievements**:
- Speed Demon: 50 scans in 10 minutes
- Perfect Day: Zero errors in session
- Century Club: 100 items scanned
- Marathon: 8 hours of scanning
- Team Player: 1000 team scans

#### barcodeNormalizer
**File**: `src/utils/barcodeNormalizer.ts`

**Purpose**: Standardize barcode formats

**Functions**:
```typescript
normalizeBarcode(rawBarcode: string): string
findItemByBarcode(barcode: string, orgId: string): Promise<Item | null>
convertUPCEtoUPCA(upcE: string): string
```

**Normalizations**:
- Remove spaces, dashes, special chars
- Convert to uppercase
- Zero-pad to standard length
- UPC-E → UPC-A conversion
- EAN-8 → EAN-13 conversion

#### duplicateDetector
**File**: `src/utils/duplicateDetector.ts`

**Purpose**: Detect duplicate items in uploads

**Functions**:
```typescript
detectDuplicatesInUpload(items: Item[]): DuplicateResult
findExistingDuplicates(items: Item[], orgId: string): Promise<DuplicateResult>
```

**Returns**:
```typescript
{
  hasDuplicates: boolean,
  totalDuplicates: number,
  duplicates: Array<{
    item_number: string,
    count: number,
    occurrences: number[]
  }>
}
```

#### csvParser
**File**: `src/utils/csvParser.ts`

**Purpose**: Parse Whatnot CSV exports

**Functions**:
```typescript
parseWhatnotCSV(csvText: string): ParsedRow[]
processCSVData(rows: ParsedRow[]): ProcessedOrder[]
```

**Expected CSV Columns**:
- User ID (customer)
- Item Number (barcode)
- Box Size
- Tracking Number (optional)

#### pdfParser
**File**: `src/utils/pdfParser.ts`

**Purpose**: Extract data from PDFs

**Functions**:
```typescript
extractWhatnotPDF(pdfFile: File): Promise<ExtractionResult>
parsePostageLabels(pdfFile: File): Promise<Label[]>
```

**Note**: Heavy lifting done in Edge Function

#### reportExport
**File**: `src/utils/reportExport.ts`

**Purpose**: Export data to files

**Functions**:
```typescript
exportToCSV(data: any[], filename: string): void
exportToExcel(data: any[], filename: string): void
exportToPDF(data: any[], filename: string): void
```

#### usageTracking
**File**: `src/utils/usageTracking.ts`

**Purpose**: Track usage metrics

**Functions**:
```typescript
incrementUsage(orgId: string, metric: string, value: number): Promise<boolean>
getOrganizationUsage(orgId: string): Promise<UsageStatus>
checkLimitBeforeAction(orgId: string, action: string): Promise<{ allowed: boolean }>
```

**Metrics Tracked**:
- orders_scanned (monthly)
- items_tracked (monthly)
- api_calls (daily)

### Environment Variables

**Required** (`.env`):
```bash
# Supabase
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key

# OpenAI (for AI features)
OPENAI_API_KEY=sk-your-api-key

# Stripe (for billing)
STRIPE_SECRET_KEY=sk_test_your-key
STRIPE_PUBLISHABLE_KEY=pk_test_your-key
STRIPE_WEBHOOK_SECRET=whsec_your-secret

# Email (Resend)
RESEND_API_KEY=re_your-api-key

# Optional
TWILIO_ACCOUNT_SID=your-sid
TWILIO_AUTH_TOKEN=your-token
TWILIO_PHONE_NUMBER=+1234567890
```

**Build-Time Variables**:
All `VITE_*` variables are embedded in the build
Server-side variables (in Edge Functions) are configured in Supabase Dashboard

### Performance Optimizations

**Code Splitting**:
```typescript
// src/App.tsx
const EnhancedDashboard = lazy(() => import('./components/EnhancedDashboard'));
const ScanToTray = lazy(() => import('./components/ScanToTray'));
// etc.
```

**Benefits**:
- Smaller initial bundle
- Faster first paint
- Load components on demand

**Database Indexes**:
```sql
CREATE INDEX idx_orders_org_id ON orders(org_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_items_item_number ON items(item_number);
-- etc.
```

**Real-Time Optimization**:
- Filter subscriptions by org_id
- Debounce rapid updates
- Unsubscribe on unmount
- Handle reconnection

**Image Optimization**:
- Lazy load images
- Compress before upload
- Use appropriate sizes
- Cache in Supabase Storage

**Mobile Optimization**:
- Touch-friendly UI (44px minimum)
- Reduce network requests
- Offline caching (PWA)
- Optimize camera performance

### Security Features

**Authentication**:
- Bcrypt password hashing
- JWT session tokens
- Refresh tokens (30 days)
- Session expiration (24 hours)
- Optional 2FA

**Authorization**:
- Row Level Security (RLS)
- Role-based access control
- Org-level data isolation
- Action permissions

**Data Protection**:
- HTTPS only
- Encrypted at rest (Supabase)
- Encrypted in transit (TLS 1.3)
- Regular backups
- GDPR compliant

**API Security**:
- Rate limiting
- Webhook signature verification
- SQL injection prevention
- XSS protection
- CSRF tokens

**Audit Trail**:
- Security events logged
- User actions tracked
- Failed login attempts
- Permission changes
- Data exports

---

## Troubleshooting

### Common Issues

**Camera Not Working**:
- Requires HTTPS (not HTTP)
- Check browser permissions
- Try different browser (Chrome/Edge best)
- Check camera in use by other app

**Barcode Not Scanning**:
- Ensure good lighting
- Hold barcode steady
- Try manual entry
- Check barcode format supported

**Database Connection Error**:
- Verify VITE_SUPABASE_URL correct
- Check VITE_SUPABASE_ANON_KEY valid
- Test Supabase project status
- Review RLS policies allow access

**Upload Limit Reached**:
- Check current usage in dashboard
- Review subscription plan
- Upgrade plan if needed
- Wait for monthly reset

**Real-Time Not Working**:
- Check network connection
- Verify Supabase Realtime enabled
- Check browser console for errors
- Refresh page to reconnect

**Stripe Integration Issues**:
- Verify API keys (test vs live)
- Check webhook endpoint configured
- Review Stripe dashboard events
- Ensure webhook secret correct

**Email Not Sending**:
- Check Resend API key valid
- Verify domain verified in Resend
- Review email_queue table
- Check spam folder

---

## Glossary

**Terms**:

- **Order**: A customer's purchase (one per customer)
- **Item**: Individual product in an order (multiple per order)
- **Tray**: Physical warehouse location (shelf, bin, etc.)
- **Box**: Shipping box for packing orders
- **Scan**: Reading a barcode with scanner or camera
- **Organization**: Business entity using the system
- **Member**: User belonging to an organization
- **Subscription**: Paid plan for organization
- **Usage**: Tracked metrics (orders, items, API calls)
- **Edge Function**: Serverless function (Supabase)
- **RLS**: Row Level Security (database security)
- **Real-time**: Live updates via WebSocket

**Status Values**:

Orders:
- pending: Just uploaded
- in_tray: At least one item scanned
- ready_to_box: All items scanned to tray
- packing: Started packing into box
- complete: All items packed, ready to ship

Items:
- pending: Not yet scanned
- in_tray: Scanned to warehouse location
- packed: Packed into shipping box
- on_floor: Floor item (too large for tray)

**Roles**:
- Owner: Organization owner (full access)
- Admin: Administrator (management access)
- Member: Standard user (operations)
- Viewer: Read-only access

---

## Appendix

### File Structure

```
project/
├── src/
│   ├── components/          # 60+ React components
│   │   ├── EnhancedDashboard.tsx
│   │   ├── ScanToTray.tsx
│   │   ├── ScanToBox.tsx
│   │   ├── Whatnot*.tsx     # Whatnot integration
│   │   ├── Mobile*.tsx      # Mobile components
│   │   ├── auth/            # Auth components
│   │   └── ...
│   ├── contexts/            # React contexts
│   │   ├── AuthContext.tsx
│   │   ├── OrganizationContext.tsx
│   │   └── SubscriptionContext.tsx
│   ├── hooks/               # Custom hooks
│   │   └── useUsageLimits.ts
│   ├── lib/                 # Core libraries
│   │   ├── supabase.ts      # Supabase client
│   │   ├── barcodes.ts      # Barcode utilities
│   │   ├── clipboard.ts     # Clipboard helpers
│   │   └── shipping.ts      # Shipping calculations
│   ├── pages/               # Page components
│   │   ├── LandingPage.tsx
│   │   ├── Login.tsx
│   │   ├── Signup.tsx
│   │   ├── AdminDashboard.tsx
│   │   └── ...
│   ├── types/               # TypeScript types
│   │   ├── organization.ts
│   │   └── whatnot.ts
│   ├── utils/               # Utility functions
│   │   ├── voiceService.ts
│   │   ├── audioFeedbackService.ts
│   │   ├── csvParser.ts
│   │   ├── pdfParser.ts
│   │   ├── usageTracking.ts
│   │   └── ...
│   ├── config/              # Configuration
│   │   └── shippingRules.ts
│   ├── data/                # Static data
│   ├── App.tsx              # Main app component
│   ├── main.tsx             # Entry point
│   └── index.css            # Global styles
│
├── supabase/
│   ├── migrations/          # 48+ SQL migrations
│   │   ├── 20251103120000_create_organizations_system.sql
│   │   ├── 20251103130000_add_org_id_to_all_tables.sql
│   │   ├── 20251103140000_create_subscription_plans.sql
│   │   └── ...
│   └── functions/           # 35 Edge Functions
│       ├── _shared/         # Shared utilities
│       ├── stripe-checkout/
│       ├── stripe-webhook/
│       ├── generate-product-listing/
│       ├── whatnot-check-messages/
│       └── ...
│
├── public/                  # Static assets
│   ├── sw.js                # Service worker (PWA)
│   ├── manifest.json        # PWA manifest
│   └── ...
│
├── .env                     # Environment variables
├── .env.example             # Example env file
├── package.json             # Dependencies
├── tsconfig.json            # TypeScript config
├── tailwind.config.js       # Tailwind config
├── vite.config.ts           # Vite config
├── vercel.json              # Vercel deployment
└── README.md                # Project documentation
```

### Documentation Files

```
Existing Guides:
- README.md                       - Main readme
- QUICK_START.md                  - Getting started
- SETUP_INSTRUCTIONS.md           - Detailed setup
- SAAS_HANDOVER_GUIDE.md          - Transfer guide
- DEPLOYMENT_CHECKLIST.md         - Deploy steps
- BACKEND_FUNCTIONS.md            - Edge functions
- STRIPE_INTEGRATION_GUIDE.md     - Stripe setup
- USAGE_LIMITS_GUIDE.md           - Usage tracking
- EMAIL_SYSTEM_GUIDE.md           - Email setup
- ANALYTICS_GUIDE.md              - Analytics
- MOBILE_GUIDE.md                 - Mobile usage
- MOBILE_RESPONSIVENESS.md        - Mobile design
- MOBILE_TROUBLESHOOTING.md       - Mobile issues
- SECURITY.md                     - Security overview
- SECURITY_FEATURES.md            - Security details
- SUPABASE_AUTH_SETTINGS.md       - Auth config
- ACCOUNT_CREATION_REQUIRED.md    - Account info
- CHANGES.md                      - Changelog
- IMPROVEMENTS.md                 - Improvements
- INTEGRATION_COMPLETE.md         - Integration status
- FIXES_APPLIED.md                - Bug fixes
```

### API Reference

**Supabase Client**:
```typescript
import { supabase } from './lib/supabase';

// Query
const { data, error } = await supabase
  .from('orders')
  .select('*')
  .eq('org_id', orgId);

// Insert
const { data, error } = await supabase
  .from('orders')
  .insert({ ...orderData });

// Update
const { data, error } = await supabase
  .from('orders')
  .update({ status: 'complete' })
  .eq('id', orderId);

// Delete
const { data, error } = await supabase
  .from('orders')
  .delete()
  .eq('id', orderId);

// Realtime
const subscription = supabase
  .channel('orders')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
    console.log('Change:', payload);
  })
  .subscribe();

// Auth
const { user } = await supabase.auth.getUser();
await supabase.auth.signOut();

// Storage
const { data, error } = await supabase.storage
  .from('pdfs')
  .upload('file.pdf', file);

// Edge Function
const { data, error } = await supabase.functions.invoke('function-name', {
  body: { param: 'value' }
});
```

### Version History

**v1.0** (November 2024):
- Initial comprehensive documentation
- Full system workflow documented
- Component reference complete
- Backend architecture detailed
- Integration guides included

---

## Contact & Support

For questions or issues with this documentation:
- Create an issue in the repository
- Review existing guides in project root
- Check Supabase documentation for database questions
- Refer to README.md for quick start

---

**End of Complete System Workflow & Component Reference Guide**
