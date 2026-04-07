# Scan to Box Page Refresh Fix

## Problem
Users experienced intermittent refreshes on the Scan to Box page that caused the system to navigate back to the dashboard unexpectedly during active scanning sessions.

## Root Causes Identified
1. **Realtime subscription reconnection** - Channel disconnections and reconnections were not properly handled
2. **Auth token refresh** - Session token refreshes triggered auth state changes without proper logging
3. **Organization context reloads** - Organization context was reloading on every user object change
4. **Aggressive cleanup** - Realtime sync cleanup was too aggressive during React re-renders

## Changes Made

### 1. Realtime Sync Service (`src/services/realtimeSync.ts`)
- Added comprehensive status logging for all Realtime channels (items, orders, scan_logs, boxes)
- Added error handling for `CHANNEL_ERROR`, `TIMED_OUT`, and `CLOSED` statuses
- Channels now log their status on every state change for debugging
- Error states are logged but don't force component unmounts

### 2. Organization Context (`src/contexts/OrganizationContext.tsx`)
- Changed useEffect dependency from `[user]` to `[user?.id]` to prevent reloads on user object changes
- Added detailed logging for organization loading process
- Tracks when membership is found, when org data is loaded, and when errors occur
- More stable context that doesn't reload unnecessarily

### 3. Auth Context (`src/contexts/AuthContext.tsx`)
- Added logging to `onAuthStateChange` to track all auth events
- Logs event type and user ID on every auth state change
- Helps identify if token refreshes are causing navigation issues

### 4. Realtime Sync Hook (`src/hooks/useRealtimeSync.ts`)
- Added 100ms delay before cleanup to prevent aggressive disconnection during React re-renders
- Added logging when initialization and cleanup are triggered
- Warns when organization ID is not available
- Prevents temporary React state changes from destroying active connections

### 5. App Component (`src/App.tsx`)
- Added navigation logging to track when view changes occur
- Logs initial view detection with path, hash, and view params
- Tracks when `handleBackToDashboard` and `handleStartPacking` are called
- Added loading state logging to track auth and org loading states
- Helps identify what triggers unwanted navigation

### 6. ScanToBox Component (`src/components/ScanToBox.tsx`)
- Added logging when component mounts with organization ID
- Added logging when cleanup/unmount is triggered
- Helps track if component is unexpectedly remounting

## How to Debug
With these changes, when the refresh issue occurs, the browser console will show:

1. **Realtime channel status changes** - Look for CHANNEL_ERROR, TIMED_OUT, or CLOSED
2. **Auth state changes** - Look for unexpected TOKEN_REFRESHED or SIGNED_OUT events
3. **Organization reloads** - Look for repeated "Loading organization" messages
4. **Component mount/unmount cycles** - Look for "Component mounted" followed immediately by "cleanup triggered"
5. **Navigation triggers** - Look for "Navigation: back to dashboard" without user action

## Expected Console Output During Normal Operation

```
[App] Initial view detection - path: /dashboard hash:  viewParam: null
[AuthContext] Auth state change: SIGNED_IN User ID: xxx-xxx-xxx
[OrganizationContext] Loading organization for user: xxx-xxx-xxx
[OrganizationContext] Found membership for org: yyy-yyy-yyy
[OrganizationContext] Loaded organization: YourOrgName
[App] Navigation: start packing (scan-box)
[ScanToBox] Component mounted, org: yyy-yyy-yyy
[useRealtimeSync] Initializing for org: yyy-yyy-yyy
[RealtimeSync] Setting up channels for org: yyy-yyy-yyy
[RealtimeSync] Items channel status: SUBSCRIBED
[RealtimeSync] Orders channel status: SUBSCRIBED
[RealtimeSync] Scan logs channel status: SUBSCRIBED
[RealtimeSync] Boxes channel status: SUBSCRIBED
```

## What to Look For If Issue Persists

1. **Unexpected cleanup** - If you see `[ScanToBox] Component unmounting/cleanup triggered` without clicking "Dashboard"
2. **Channel errors** - If you see `CHANNEL_ERROR` or `CLOSED` status repeatedly
3. **Organization becomes null** - If you see `[useRealtimeSync] No organization ID available` during scanning
4. **Auth state changes** - If you see `TOKEN_REFRESHED` followed by navigation
5. **Aggressive reloading** - If you see multiple "Loading organization" messages in quick succession

## Next Steps if Issue Continues

1. Check browser console for the patterns above
2. Note the timestamp when the refresh occurs
3. Check if it correlates with network activity (token refresh happens every ~50 minutes)
4. Check if it happens after specific actions (e.g., long idle periods, certain scan operations)
5. Monitor browser Network tab for failed API calls around the time of refresh

## Multi-Tenant Safety

All changes maintain multi-tenant isolation:
- Organization ID filtering is preserved in all queries
- Realtime channels are scoped to `org_${orgId}`
- No cross-org data leakage possible from these changes
- Logging includes org IDs for debugging without exposing other orgs' data
