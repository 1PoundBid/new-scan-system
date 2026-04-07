# QUICK FIX: Rollo Printing Garbled Labels

## What Was Done (November 28, 2025)

Enhanced the barcode pre-rendering system to fix garbled thermal printer output.

**File Changed:** `src/components/BarcodeNumbers.tsx`

## Test It Now

1. **Open** the Barcode Numbers page in your app
2. **Create** 2-3 test labels (Small #01-03)
3. **Click** "Print Labels"
4. **Watch** the console: You should see "Pre-rendering 3 barcode labels..."
5. **Print** and check output

## Expected Result

✅ Clean CODE128 barcodes
✅ Sharp black bars
✅ Readable text
✅ No dithering or garbled patterns

## If Still Garbled

### Quick Checks (1 minute each)

**Check 1: Browser**
- Try different browser (Chrome vs Edge vs Firefox)
- Clear cache (Ctrl+Shift+Delete)

**Check 2: Print Settings**
- Scale: 100% (not "Fit to page")
- Color: Black and white
- Background graphics: ON

**Check 3: Rollo Settings**
- Darkness: Try adjusting (Start with 10-12)
- Paper size: 2" x 1" (50mm x 25mm)

### What Changed Last Week?

**Most likely causes:**
1. ❌ Browser auto-updated
2. ❌ Windows/Mac updated
3. ❌ Rollo driver updated
4. ❌ Code was changed

**Check:**
- Windows: Settings → Update & Security → View update history
- Browser: chrome://version (check version vs 1 week ago)
- Driver: Check driver date in Printers settings

## Browser Print Settings

### Chrome/Edge (Windows)
```
✓ Destination: Rollo Printer
✓ Scale: Actual size (100%)
✓ Color: Black and white
✓ Background graphics: ON
```

### Safari/Chrome (Mac)
```
✓ Printer: Rollo
✓ Paper: 2" x 1"
✓ Scale: 100%
✓ Print backgrounds: ON
```

## Technical Explanation (30 seconds)

**Old way (broken):**
Browser → HTML+CSS → Rollo tries to render → Applies dithering → Garbled

**New way (fixed):**
Browser → Pre-renders to images → Rollo just prints pixels → Clean output

## Console Debugging

Open DevTools (F12), look for:
```
✓ Pre-rendering 10 barcode labels...
✓ Pre-rendered 10 labels, creating print document...
```

If you see errors instead, copy them and we'll investigate.

## Emergency Alternative

If nothing works, try printing to PDF first:
1. Change print destination to "Save as PDF"
2. Open PDF in Adobe Reader
3. Print from Adobe to Rollo

This adds an extra rendering layer that might bypass the issue.

## Success Criteria

Your labels should look like your "perfect" reference image:
- Clean barcodes that scan correctly
- Sharp black bars (not fuzzy or dithered)
- Readable text
- Pure black on white

## Need More Help?

See detailed guides:
- `ROLLO_PRINTING_TROUBLESHOOTING.md` - Complete troubleshooting
- `THERMAL_PRINTER_PRE_RENDERING_FIX.md` - Technical details

Provide if asking for help:
- Screenshot of garbled label
- Console logs from browser
- Browser version
- Rollo driver version
- What changed in the last week

---

**Bottom Line:** The code now pre-renders everything before sending to printer. Test with 2-3 labels first. If perfect, scale up to your full batch. If still garbled, check browser/driver/settings above.
