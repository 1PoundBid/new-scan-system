# Category Mapping - Quick Reference

## What Does It Do?

Automatically converts alternative auction category names to standard categories during PDF upload.

## Quick Examples

| You Upload | System Stores | Item Type |
|-----------|---------------|-----------|
| `toys #01` | `small #01` | Auction |
| `cards #123` | `small #123` | Auction |
| `pokemon #5` | `small #5` | Auction |
| `small #01` | `small #01` | Auction |
| `clothing #42` | `medium #42` | Auction |
| `Pokemon Card Description` | `BIN-001` | Buy-It-Now |

## Supported Categories

### Maps to "small"
toys, toy, cards, card, pokemon, yugioh, mtg, magic, books, book, dvd, cd, vinyl, collectible, collectibles, figure, figures, funko, lego

### Maps to "medium"
clothing, clothes, shirt, shirts, pants, dress

### Standard (no change)
small, medium, large, giveaway

## How To Use

1. **Upload PDF** with items like `toys #01`
2. **System automatically converts** to `small #01`
3. **Scan and pack** using the normalized barcode `small #01`

That's it! No manual editing needed.

## Add New Categories

Edit these two files:
1. `src/utils/auctionCategoryMapper.ts`
2. `supabase/functions/extract-whatnot-pdf/categoryMapper.ts`

Add your mapping:
```typescript
'yourcategory': 'small',
```

## Pattern Rules

**Will be converted:**
- `toys #01` ✓
- `TOYS #01` ✓
- `Toys #01` ✓
- `toys#01` ✓

**Will NOT be converted (becomes BIN code):**
- `Pokemon Card #123` (extra text)
- `toy description` (no # pattern)
- `unknown #01` (not in mapping list)

## Logs

Check browser console or server logs for:
```
[CategoryMapper] Normalized: "toys #01" → "small #01"
```

## Questions?

See `CATEGORY_MAPPING_IMPLEMENTATION.md` for full details.
