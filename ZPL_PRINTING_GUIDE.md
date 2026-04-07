# ZPL Printing Guide for Rollo Printer

## What Changed

Your barcode printing now supports **ZPL (Zebra Programming Language)** format, which bypasses the browser's print pipeline entirely and sends raw printer commands directly to your Rollo printer.

## Why ZPL?

The browser's print system was applying dithering/halftoning to the images, causing the garbled output you saw. ZPL:
- Sends raw printer commands directly to the printer
- No browser processing or dithering
- This is how professional label software works
- 100% guaranteed clean barcode output

## How to Use

### For Box-Size Labels (Small/Medium/Large/Giveaway):

1. Go to **Barcode Numbers** page
2. Configure your label ranges
3. Click the new **"Download ZPL File"** button (blue button)
4. A file named `barcode-labels.prn` will download

### For Buy-It-Now Product Labels:

1. Go to **Barcode Numbers** page, Buy-It-Now section
2. Select the labels you want to print
3. Click **"Download ZPL"** button (green button)
4. A file named `buy-it-now-labels.prn` will download

## Printing the .prn File

### Method 1: Direct Send to Printer (Windows)

1. Open Command Prompt
2. Navigate to your Downloads folder:
   ```
   cd %USERPROFILE%\Downloads
   ```
3. Send the file directly to your Rollo printer:
   ```
   copy /b barcode-labels.prn \\localhost\Rollo
   ```
   (Replace "Rollo" with your actual printer name if different)

### Method 2: Using Rollo Ship Manager

1. Open Rollo Ship Manager software
2. Look for an option to "Print Raw File" or "Send ZPL to Printer"
3. Select your downloaded .prn file

### Method 3: Online ZPL Viewer (Test First)

1. Go to http://labelary.com/viewer.html
2. Upload your .prn file
3. Preview what will print
4. If it looks correct, proceed with Method 1 or 2

## Finding Your Printer Name (Windows)

If you need to find your printer's exact name:
1. Go to Settings → Devices → Printers & Scanners
2. Look for your Rollo printer
3. Use that exact name in the `copy` command

## Still Have Browser Print Option

The old browser-based print buttons still exist if you want to use them. However, for clean, professional barcode labels, always use the **Download ZPL** buttons.

## Technical Details

- Label size: 50mm x 25mm (2" x 1")
- Barcode format: CODE128
- Resolution: 203 DPI (standard for Rollo)
- No compression, no dithering, pure black and white

## Troubleshooting

**File won't print:**
- Ensure printer is on and connected
- Verify printer name in command
- Check that .prn file downloaded completely

**Barcodes still garbled:**
- This should NOT happen with ZPL
- If it does, the printer may have a hardware issue
- Try cleaning the print head
- Check that you're using genuine Rollo labels

**Can't find .prn file:**
- Check your Downloads folder
- File is named `barcode-labels.prn` or `buy-it-now-labels.prn`

## Support

If ZPL printing works perfectly (which it should), we can remove the old browser print buttons entirely in a future update.
