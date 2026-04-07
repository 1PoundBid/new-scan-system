# Setup Instructions for Lifetime Account

## Your Lifetime Account Details

**Email:** neilsen4tools@hotmail.co.uk
**Password:** Dg9803555

## Setup Steps

### 1. Create Your Account

To create your lifetime account, you have two options:

#### Option A: Sign Up Through the UI (Recommended)
1. Navigate to the signup page at `/signup`
2. Enter your email: `neilsen4tools@hotmail.co.uk`
3. Enter your password: `Dg9803555`
4. Click "Create Account"
5. You will be automatically assigned to the "Neilsen4Tools" organization with Lifetime access

#### Option B: Use Supabase Dashboard
1. Go to your Supabase project dashboard
2. Navigate to Authentication > Users
3. Click "Add User"
4. Enter email: `neilsen4tools@hotmail.co.uk`
5. Enter password: `Dg9803555`
6. Confirm the user
7. The trigger will automatically assign you to your organization

### 2. Verify Setup

After creating your account:
1. Log in at `/login` with your credentials
2. You should see:
   - Your organization name: "Neilsen4Tools"
   - A gold crown icon next to your email indicating Lifetime status
   - "Lifetime Access" badge in the subscription area
   - Unlimited usage indicators

### 3. Access Subscription Management

To view your subscription details:
1. Click on your profile picture/avatar in the top right corner
2. Click "Subscription" from the dropdown menu
3. You'll see your Lifetime plan with:
   - Unlimited orders
   - Unlimited users
   - Unlimited storage
   - Priority support

## What's Included in Your Lifetime Plan

Your lifetime account includes:
- **Unlimited orders per month** - No restrictions
- **Unlimited users** - Add as many team members as you need
- **Unlimited data retention** - All your data is kept forever
- **Unlimited API calls** - No throttling
- **24/7 Priority Support** - VIP treatment
- **Early access to new features** - Be the first to try new capabilities
- **No billing ever** - Your account never expires
- **Lifetime updates** - All future updates included free

## Database Information

Your organization has been created in the database with:
- **Organization ID:** Auto-generated UUID
- **Organization Name:** Neilsen4Tools
- **Organization Slug:** neilsen4tools
- **Subscription Plan:** Lifetime
- **Subscription Status:** Active
- **Subscription End Date:** December 31, 2100 (effectively unlimited)

## Troubleshooting

### Can't Log In
- Make sure you're using the exact email: `neilsen4tools@hotmail.co.uk`
- Password is case-sensitive: `Dg9803555`
- Check that email confirmation is disabled in Supabase settings

### Not Seeing Organization
- The trigger should automatically add you to the organization
- If not, check the `organization_members` table in Supabase
- Manually insert a record if needed:
  ```sql
  INSERT INTO organization_members (org_id, user_id, role, status, joined_at)
  SELECT
    o.id,
    u.id,
    'owner',
    'active',
    now()
  FROM organizations o, auth.users u
  WHERE o.slug = 'neilsen4tools'
  AND u.email = 'neilsen4tools@hotmail.co.uk';
  ```

### Not Seeing Lifetime Plan
- Check the `organization_subscriptions` table
- Verify the lifetime plan exists in `subscription_plans`
- The migration should have set everything up automatically

## Features Overview

Once logged in, you have access to:
1. **Dashboard** - Overview of all orders and items
2. **Upload Orders** - Import from CSV or PDF
3. **Scan to Tray** - Organize items into trays
4. **Scan to Box** - Pack items into boxes
5. **Warehouse Locations** - Manage storage locations
6. **Item Management** - View and edit all items
7. **Box Management** - Track all boxes
8. **Reports & Analytics** - View scanning statistics
9. **Broadcast Manager** - Send announcements to team
10. **Whatnot Postage** - Manage shipping
11. **Barcode Generator** - Create barcodes
12. **Product Lister** - List products with AI assistance
13. **Subscription Management** - View your lifetime plan details

## Multi-Tenant Features

Your account benefits from the multi-tenant architecture:
- **Data Isolation** - Your data is completely separate from other organizations
- **Team Members** - Invite unlimited users to your organization
- **Role-Based Access** - Assign roles (Owner, Admin, Member, Viewer)
- **Usage Tracking** - Monitor your activity (no limits for you!)
- **Realtime Sync** - Changes sync instantly across all devices

## Support

As a Lifetime member, you have priority support. If you need help:
- Your account has special VIP status
- All support requests are prioritized
- You get early access to beta features
- Direct communication channel available

Enjoy your unlimited lifetime access!
