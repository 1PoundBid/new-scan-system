# Auction Classification Quick Reference
**Updated**: November 24, 2025

---

## 📋 Classification Rules (Simple)

### ✅ AUCTION Items (Green Badge)
**Only these patterns:**
- `small #XX` → stays as `small #XX`
- `medium #XX` → stays as `medium #XX`
- `large #XX` → stays as `large #XX`
- `giveaway #XX` → stays as `giveaway #XX`
- `toys #XX` → converts to `small #XX`

### ❌ BUY-IT-NOW Items (Blue Badge)
**Everything else, including:**
- `cards #05` → becomes `BIN-001`
- `clothing #12` → becomes `BIN-002`
- `books #20` → becomes `BIN-003`
- `Blue Widget` → becomes `BIN-004`
- Any other text → becomes `BIN-XXX`

---

## 🎯 What Changed

**Updated File:** `src/utils/auctionCategoryMapper.ts`

**The `isAuctionItemPattern()` function now:**
1. Extracts the category from the item pattern
2. Normalizes it (e.g., "toys" → "small")
3. Checks if normalized category is in: small, medium, large, giveaway
4. Returns true ONLY for those standard auction categories

**Result:**
- ✅ "toys #37" → Auction (normalizes to "small #37")
- ✅ "small #10" → Auction (stays "small #10")
- ❌ "cards #05" → Buy-It-Now (not in auction list)
- ❌ "clothing #12" → Buy-It-Now (not in auction list)

---

## 🧪 Quick Test Examples

### Test 1: Upload with "toys #37"
```
Preview shows:
- Type: 🟢 Auction
- Item Code: small #37
- Badge: Green "Auction"

After import:
- Database item_number: "small #37"
```

### Test 2: Upload with "cards #05"
```
Preview shows:
- Type: 🔵 Buy Now
- Item Code: cards #05
- Badge: Blue "Buy Now"

After import:
- Database item_number: "BIN-001"
- Database original_description: "cards #05"
```

### Test 3: Mixed Upload
```
Upload contains:
- small #01
- toys #37
- cards #05
- clothing #12

Preview shows:
Row 1: 🟢 Auction | small #01
Row 2: 🟢 Auction | small #37 (normalized from toys)
Row 3: 🔵 Buy Now | cards #05
Row 4: 🔵 Buy Now | clothing #12

After import:
Row 1: small #01 (auction)
Row 2: small #37 (auction)
Row 3: BIN-001 (buy-it-now, original: "cards #05")
Row 4: BIN-002 (buy-it-now, original: "clothing #12")
```

---

## 📊 Preview Table

When you upload a PDF, you'll see:

| Type | Username | Item Code | Box Size | Tracking |
|------|----------|-----------|----------|----------|
| 🟢 Auction | user1 | small #01 | Small | ... |
| 🟢 Auction | user1 | small #37 | Small | ... |
| 🔵 Buy Now | user2 | cards #05 | Small | ... |
| 🔵 Buy Now | user2 | clothing #12 | Medium | ... |

**Key Points:**
- Green badge = Auction item (keeps category format)
- Blue badge = Buy-It-Now item (will get BIN code)
- toys #37 shows as "small #37" (already normalized)

---

## 🔍 Console Logs (For Debugging)

When processing items, you'll see:

```
[isAuctionItemPattern] "toys #37": category="toys", normalized="small", isAuction=true
[pdfParser] Item: "toys #37" → AUCTION (normalized to "small #37")

[isAuctionItemPattern] "cards #05": category="cards", normalized="cards", isAuction=false
[pdfParser] Item: "cards #05" → BUY_IT_NOW (kept as "cards #05")
[processBuyItNowItems] Generated BUY-IT-NOW code: BIN-001 for "cards #05"
```

---

## ✅ Verification Checklist

After uploading a PDF:

- [ ] Auction items show green "Auction" badge
- [ ] Buy-it-now items show blue "Buy Now" badge
- [ ] toys #XX items show as "small #XX" in preview
- [ ] cards #XX items show as "cards #XX" in preview
- [ ] After confirm, auction items keep format: "small #01"
- [ ] After confirm, buy-it-now items get codes: "BIN-001"
- [ ] Console logs show correct classification decisions

---

## 🚀 Ready to Use

The system is now configured and ready. Simply:

1. Upload your Whatnot PDF
2. Check the preview table
3. Verify badges are correct (Green = Auction, Blue = Buy Now)
4. Click "Confirm and Import"
5. Items will be processed correctly

**That's it!** The classification happens automatically based on the new rules.

---

## 📝 Summary

**AUCTION** = small, medium, large, giveaway, toys (only these)
**BUY-IT-NOW** = everything else (cards, clothing, books, random text, etc.)

Simple and clear! 🎉
