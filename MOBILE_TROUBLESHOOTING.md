# Mobile View Troubleshooting Guide

## Not Loading on Phone?

### Step 1: Check Network Connection
Both your PC and phone must be on the **same WiFi network**.

### Step 2: Find Your PC's IP Address

**On Windows:**
```
1. Open Command Prompt
2. Type: ipconfig
3. Look for "IPv4 Address" (e.g., 192.168.1.100)
```

**On Mac/Linux:**
```
1. Open Terminal
2. Type: ifconfig or ip addr
3. Look for "inet" address (e.g., 192.168.1.100)
```

### Step 3: Access Mobile Pages

Use your PC's IP address (not `localhost`):

- Main mobile view: `http://YOUR_PC_IP:5173/mobile`
- Box scanning: `http://YOUR_PC_IP:5173/mobile-box`
- Item list: `http://YOUR_PC_IP:5173/mobile-items`
- Box management: `http://YOUR_PC_IP:5173/mobile-boxes`

**Example:** If your PC IP is 192.168.1.100, use:
```
http://192.168.1.100:5173/mobile
```

### Step 4: Check Firewall

Make sure port 5173 is allowed through your firewall:

**Windows:**
```
1. Windows Security > Firewall & network protection
2. Allow an app through firewall
3. Add Node.js or allow port 5173
```

**Mac:**
```
1. System Preferences > Security & Privacy > Firewall
2. Firewall Options
3. Add Node or allow incoming connections
```

### Step 5: Test on PC First

Before testing on phone, verify the mobile page works on your PC:
```
http://localhost:5173/mobile
```

## Common Issues

### Blank White Screen
- Check browser console for JavaScript errors
- Verify you're using a modern mobile browser (Chrome, Safari, Firefox)
- Try clearing browser cache

### "Cannot GET /mobile" Error
- Make sure the dev server is running: `npm run dev`
- Verify you're accessing the correct port (5173)

### Slow Loading
- Check your WiFi signal strength
- The first load may take longer as assets download
- Subsequent loads should be faster

### Camera Not Working
- Grant camera permissions when prompted
- Some browsers require HTTPS for camera access (dev server uses HTTP)

## Still Not Working?

Check the browser console on your phone:
- iOS Safari: Settings > Safari > Advanced > Web Inspector
- Android Chrome: chrome://inspect on PC, connect phone via USB

The console will show specific error messages that can help diagnose the issue.
