# Rollo Thermal Printer - Complete Troubleshooting Guide

## Current Status

The barcode printing has been updated with enhanced pre-rendering to fix the garbled/dithered output issue.

## What Was Changed

**File Modified:** `src/components/BarcodeNumbers.tsx`

### Key Improvements

1. **Enhanced Canvas Rendering:**
   - Added explicit context options: `alpha: false`, `willReadFrequently: false`
   - Set `imageSmoothingQuality` to 'low' for sharp edges
   - Wrapped barcode drawing in `ctx.save()` / `ctx.restore()` to isolate rendering
   - Increased font sizes for better readability

2. **Improved Print CSS:**
   - Added `-webkit-optimize-contrast` for better black/white rendering
   - Added `-moz-crisp-edges` for Firefox compatibility
   - Added `print-color-adjust: exact` to preserve exact colors
   - Added `page-break-inside: avoid` to prevent label splitting

3. **Complete Pre-Rendering:**
   - All barcodes rendered at 203 DPI before sending to printer
   - Pure bitmap images (no HTML/CSS interpretation by printer)
   - No complex layouts or fonts for printer to process

## Testing Instructions

### Step 1: Test With 2 Labels First

1. Open the Barcode Numbers page
2. Configure for just 2 labels (e.g., Small #01 to Small #02)
3. Check "Include in Print"
4. Click "Print Labels"
5. Check console for: "Pre-rendering 2 barcode labels..."
6. Print and inspect output

**Expected Result:** Clean, sharp barcodes with readable text

### Step 2: Check Browser Print Settings

Before printing, verify these settings in the print dialog:

**Windows Chrome/Edge:**
- Destination: Rollo Printer
- Pages: All
- Layout: Portrait
- Color: Black and white
- Scale: Actual size (100%)
- Margins: None
- Options: Background graphics ON

**Mac Chrome/Safari:**
- Printer: Rollo Printer
- Paper Size: 2" x 1" (50mm x 25mm)
- Scale: 100%
- Print backgrounds: ON

### Step 3: Check Rollo Printer Settings

**Windows:**
1. Settings → Devices → Printers & scanners
2. Click your Rollo → Manage → Printing preferences
3. Verify:
   - Paper size: 2" x 1" (50mm x 25mm)
   - Print quality: 203 DPI
   - Darkness: Medium (adjust if needed)
   - Print speed: Normal

**Mac:**
1. System Preferences → Printers & Scanners
2. Select Rollo → Options & Supplies → Driver
3. Verify paper size and DPI settings

## If Labels Still Print Garbled

### Diagnosis Checklist

**1. Is it a browser issue?**
- Try different browsers (Chrome, Edge, Firefox)
- Clear browser cache and cookies
- Disable browser extensions
- Check if browser recently auto-updated

**2. Is it a driver issue?**
- Check Rollo driver version
- Download latest driver from Rollo website
- Uninstall old driver completely before installing new one
- Restart computer after driver installation

**3. Is it a printer setting issue?**
- Check printer darkness setting (too high causes bleeding)
- Verify paper size matches (50mm x 25mm)
- Clean printer head (use cleaning card)
- Check label alignment on roller

**4. Is it the printer itself?**
- Test with Rollo's built-in test print
- Print from different software (MS Word, etc.)
- If other software works, it's a code issue
- If other software fails too, it's a printer/driver issue

### Advanced Debugging

**Enable Console Logging:**
1. Open browser DevTools (F12)
2. Go to Console tab
3. Print labels
4. Look for:
   - "Pre-rendering X barcode labels..."
   - "Pre-rendered X labels, creating print document..."
   - Any error messages

**Check Generated Images:**
Add this temporary code after line 200 in `BarcodeNumbers.tsx`:

```javascript
// Temporary debug: show first label image
if (i === 0) {
  const debugImg = document.createElement('img');
  debugImg.src = imageData;
  debugImg.style.border = '2px solid red';
  document.body.appendChild(debugImg);
}
```

This will display the first pre-rendered label on screen so you can verify it looks correct before printing.

### Alternative Printing Methods

**Method 1: Print to PDF First**
1. Change print destination to "Save as PDF"
2. Save the PDF
3. Open PDF in Adobe Reader
4. Print from Adobe Reader to Rollo
5. This adds an extra rendering step that might help

**Method 2: Use Different Image Format**
Change line 200 and 452 from:
```javascript
const imageData = labelCanvas.toDataURL('image/png');
```
To:
```javascript
const imageData = labelCanvas.toDataURL('image/jpeg', 1.0);
```

JPEG might render differently through the printer driver.

**Method 3: Increase DPI**
Change line 137 and 359 from:
```javascript
const DPI = 203;
```
To:
```javascript
const DPI = 300;
```

Higher DPI creates larger images but might render more cleanly.

## Comparison: Working vs Not Working

### If It Worked A Week Ago

**Critical Questions:**
1. What changed in the last week?
2. Did Windows/Mac update?
3. Did browser auto-update?
4. Did Rollo driver update?
5. Was code deployed/changed?

**Restoration Steps:**
1. Check Windows Update history (Settings → Update & Security → View update history)
2. Check browser version vs 1 week ago
3. Check Rollo driver date modified
4. If driver updated, download previous version from Rollo support

### Working Label Characteristics

Your reference image (the perfect labels) show:
- Clean CODE128 barcodes with sharp bars
- Clear spacing between bars
- Readable text below
- Pure black on white (no gray/dithering)

This is what the updated code should produce.

### Not Working Label Characteristics

Your garbled labels show:
- Dense diagonal/horizontal line patterns
- Dithering/halftoning applied
- Unreadable barcodes
- Pattern artifacts throughout

This happens when printer driver applies image processing to what it thinks are "graphics."

## Technical Root Cause

**Why Thermal Printers Do This:**

Thermal printers have limited processors. When they receive complex HTML/CSS:
1. Printer driver must render the HTML
2. Driver converts to raster image
3. Driver applies dithering for "better" graphics
4. Result: Corrupted barcodes

**Why Pre-Rendering Fixes It:**

When we pre-render:
1. Browser does ALL rendering
2. Printer receives pure bitmap
3. No interpretation needed
4. No dithering applied
5. Result: Clean barcodes

## Last Resort: Direct Printing

If all else fails, consider using Rollo's direct printing API:

```javascript
// Use Rollo's ZPL language directly
const zpl = `
^XA
^FO50,50^BY2
^BCN,100,Y,N,N
^FD${barcodeData}^FS
^FO50,160^A0N,25,25^FD${labelText}^FS
^XZ
`;
// Send via USB or network to printer
```

This bypasses browser printing entirely.

## Success Criteria

After implementing fixes, labels should:
- ✓ Print clean CODE128 barcodes
- ✓ Have sharp black bars
- ✓ Show readable text
- ✓ Match your reference "perfect" labels
- ✓ Scan correctly with barcode scanner
- ✓ Print consistently (same quality every time)

## Getting Help

If issues persist, provide:
1. Screenshot of garbled label
2. Browser console logs
3. Browser version (chrome://version)
4. Rollo driver version
5. Operating system version
6. What changed in the last week

## Summary

The code now pre-renders all barcodes as complete images before sending to the Rollo. This eliminates the printer's need to interpret complex HTML/CSS and should produce clean, professional labels. Test with 2 labels first, then scale up once confirmed working.
