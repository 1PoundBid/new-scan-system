# Mobile Scan Controls

## How to Access

### On Your Phone:
1. Open your browser
2. Go to: `http://YOUR_PC_IP:5173/mobile`
3. Bookmark this page for easy access

### Finding Your PC IP:
- **Windows**: Open Command Prompt, type `ipconfig`, look for IPv4 Address
- **Mac/Linux**: Open Terminal, type `ifconfig` or `ip addr`, look for inet address

Example: If your PC IP is `192.168.1.100`, use:
```
http://192.168.1.100:5173/mobile
```

## Features

### Real-Time Sync
- The mobile page updates instantly when you scan items on your PC
- Both pages stay in sync automatically using Supabase real-time subscriptions

### Mobile Page Shows:
1. **Large "ITEM ON FLOOR" Button**
   - Only enabled after an item is scanned
   - Marks the last scanned item as a floor item
   - Provides visual and voice feedback

2. **Last 5 Scans**
   - Shows recent scans in real-time
   - Highlights the last scanned item that can be marked
   - Shows status (Success, Floor Item, Error)
   - Displays user info and tray location

### Workflow:
1. Start scanning on your PC (Scan to Tray page)
2. Open `/mobile` on your phone
3. When you scan an item that's too large:
   - Press the "ITEM ON FLOOR" button on your phone
   - Item is marked as floor item
   - Both PC and phone update instantly

4. Continue scanning on PC while using phone to mark floor items

5. When you reach Scan to Box page, you'll see a reminder about floor items

## Network Requirements
- Both PC and phone must be on the same network
- Firewall must allow connections on port 5173

## Production Deployment
When deployed to a production server, the URL will be:
```
https://your-domain.com/mobile
```
