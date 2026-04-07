# Thermal Printer One-Click Setup Guide

## Overview

Your barcode printing system now supports **one-click printing** directly to thermal printers using QZ Tray. No more manual file downloads and command prompt commands!

## What Changed

### Before
1. Click "Print Barcode Labels"
2. Download `.prn` file
3. Open Command Prompt
4. Type complex commands
5. Hope it works

### After
1. Click "Print Barcode Labels"
2. Labels print automatically
3. Done!

## Setup Instructions

### Step 1: Install QZ Tray (One-time setup)

1. Go to https://qz.io/download
2. Download QZ Tray for your operating system (Windows/Mac/Linux)
3. Run the installer
4. Start QZ Tray application (it will run in the background)

### Step 2: Configure Your Printer

1. Log in to Scan2Tray
2. Click your profile icon → **Settings**
3. Scroll down to **Thermal Printer Settings**
4. Click **Discover Printers** button
5. Your Rollo (or other thermal printer) should appear in the list
6. Click **Test** to verify it works
7. Click **Set as Default** to use it for all printing

### Step 3: Start Printing

1. Go to **Barcode Numbers** page
2. Generate your labels as usual
3. Click **Print Barcode Labels**
4. Labels print instantly to your thermal printer!

## Features

### Smart Detection
- System automatically detects if QZ Tray is installed and running
- Shows helpful messages if setup is needed
- Displays current printer status (ready/not configured)

### Fallback Mode
- If QZ Tray is not installed, files are downloaded as before
- You can always use the manual method if needed
- No functionality is lost

### Multi-User Support
- Each user configures their own printer
- Different workstations can have different printers
- Settings are saved per user, not per organization

### Print Status Notifications
- Success messages show when labels print successfully
- Error messages explain what went wrong (printer offline, not found, etc.)
- Loading indicators show when printing is in progress

## Troubleshooting

### QZ Tray Not Detected

**Problem:** Banner says "QZ Tray Not Detected"

**Solution:**
1. Check if QZ Tray is running (look for icon in system tray)
2. If not running, start QZ Tray application
3. Refresh the page
4. If still not working, reinstall QZ Tray

### Printer Not Found

**Problem:** Error says printer not found

**Solution:**
1. Make sure your thermal printer is turned on
2. Check USB/network connection
3. Go to Settings and click "Discover Printers" again
4. Select the correct printer from the list

### Printer Offline

**Problem:** Error says printer is offline

**Solution:**
1. Check printer power and connections
2. Try printing a test page from your computer's printer settings
3. Restart the printer
4. Try again in Scan2Tray

### Print Quality Issues

**Problem:** Barcodes are too light or too dark

**Solution:**
1. Go to Settings → Thermal Printer Settings
2. Adjust the **Print Density** setting (0-30)
3. Higher numbers = darker print
4. Click "Test Print" to verify
5. Save settings when satisfied

## Technical Details

### Database Changes
- New `printer_settings` table stores printer configuration per user
- Multi-tenant isolation ensures users only see their own printers
- RLS policies protect printer settings from unauthorized access

### Print Flow
1. Generate ZPL commands (same as before)
2. If QZ Tray available and printer configured:
   - Send ZPL directly to printer via QZ Tray
   - Show success/error notification
3. If QZ Tray not available:
   - Download `.prn` file (fallback mode)
   - Show manual printing instructions

### Supported Printers
- Rollo thermal printers (tested)
- Zebra ZPL printers
- Any printer that supports ZPL commands
- TSPL and EPL printers (configurable in settings)

## Support

If you encounter issues not covered in this guide:

1. Check the browser console for error messages
2. Verify QZ Tray is running and up to date
3. Test your printer works from other applications
4. Check printer settings in your operating system

## Benefits

### For Users
- **Faster workflow:** Print with one click instead of multiple steps
- **Fewer errors:** No more typing command prompt commands
- **Better experience:** Instant feedback on print success/failure
- **Flexibility:** Works with or without QZ Tray

### For Organizations
- **Increased productivity:** Spend less time on printing mechanics
- **Fewer support requests:** Clear status indicators guide users
- **Multi-user friendly:** Each workstation configures independently
- **Professional quality:** Same barcode quality as EasierSoft

## Next Steps

1. Install QZ Tray now
2. Configure your printer in Settings
3. Test print a few labels
4. Enjoy one-click printing!

---

**Note:** This system maintains the same high-quality ZPL output as before. Only the delivery method changed from file download to direct printing.
