# Implementation Plan: SIDScreen — Balance Display Shrink

**Reference**: Item #2 from `plans/split-fix-dashboardAndEmoji-plan.md`
**File**: `src/screens/SIDScreen.tsx` (1374 lines)
**Goal**: Reduce balance display font size to match DAO counter style, adjust layout, apply code quality improvements.

---

## Current State Analysis

### Balance Display (Lines 754-777)
The main balance in the wallet card uses **dynamic font sizing** based on string length:

| String Length | Font Size | Weight |
|--------------|-----------|--------|
| ≤12 chars | `typography.size['4xl']` (36px) | bold |
| ≤16 chars | 28px | bold |
| ≤20 chars | 22px | bold |
| >20 chars | 18px | bold |

### DAO Counter Style (from `DAOScreen.tsx` Lines 203-212)
The DAO treasury counter uses:
- `typography.size.lg` (16px)
- `typography.weight.semibold`
- No dynamic sizing — single fixed size

### Layout Context (Lines 734-780)
The balance sits inside a `Card` with:
- `paddingHorizontal: spacing.lg` (18px)
- `paddingTop: spacing.xl` (24px)
- `paddingBottom: spacing.xl` (24px)
- `alignItems: 'center'`

---

## Changes Required

### 1. Reduce Balance Font Size (Lines 754-777)

**Replace** the dynamic font-size logic with a fixed size matching DAO counter style:

```typescript
// BEFORE — dynamic sizing
const balStr = formatBalance(totalBalance);
const displayStr = `SOV ${balStr}`;
const len = displayStr.length;
const fontSize =
  len <= 12
    ? typography.size['4xl']
    : len <= 16
    ? 28
    : len <= 20
    ? 22
    : 18;
return (
  <Text
    style={{
      fontSize,
      fontWeight: typography.weight.bold,
      color: colors.text_primary,
    }}
  >
    {displayStr}
  </Text>
);

// AFTER — fixed size matching DAO counter
const balStr = formatBalance(totalBalance);
return (
  <Text
    style={{
      fontSize: typography.size.lg,       // 16px (matches DAO counter)
      fontWeight: typography.weight.semibold, // matches DAO counter
      color: colors.text_primary,
    }}
  >
    {`SOV ${balStr}`}
  </Text>
);
```

### 2. Adjust Card Layout Padding (Lines 736-740)

Reduce the vertical padding to match the more compact DAO counter style:

```typescript
// BEFORE
paddingHorizontal: spacing.lg,
paddingTop: spacing.xl,
paddingBottom: spacing.xl,

// AFTER
paddingHorizontal: spacing.lg,
paddingTop: spacing.md,     // xl(24px) → md(14px)
paddingBottom: spacing.md,  // xl(24px) → md(14px)
```

### 3. Code Quality Improvements

#### a. Remove Unused State/Variables
The following are **defined but never rendered** in the JSX — remnants of a previous swipeable balance card carousel:
- `activeBalanceCardIndex` (line 372)
- `balanceScrollRef` (line 373)
- `balanceCards` (line 412)
- `activeCardToken` (line 454)

These should be removed to clean up the component.

#### b. Optional Chaining
- Line 359: `walletByType?.primary ?? wallets?.[0] ?? null` — already uses optional chaining ✓
- Line 575: `walletByType.primary ?? wallets[0] ?? null` — **missing** optional chaining on `walletByType` and `wallets`
- Line 713: `selectedWallet?.id` — already uses optional chaining ✓

Fix line 575:
```typescript
// BEFORE
const selectedWallet = walletByType.primary ?? wallets[0] ?? null;

// AFTER
const selectedWallet = walletByType?.primary ?? wallets?.[0] ?? null;
```

#### c. Extract Repeated Style Patterns
The `Svg` gear icon (lines 662-665) is duplicated from the `SettingsIcon` component (lines 139-144). The inline gear icon in the wallet header should use the `SettingsIcon` component instead of duplicating the SVG path.

---

## Summary of Changes

| # | Change | Location | Risk |
|---|--------|----------|------|
| 1 | Reduce balance font size from dynamic (36-18px) to fixed 16px semibold | Lines 754-777 | Low |
| 2 | Reduce card vertical padding from xl(24px) to md(14px) | Lines 736-740 | Low |
| 3 | Remove unused state: `activeBalanceCardIndex`, `balanceScrollRef`, `balanceCards`, `activeCardToken` | Lines 372-373, 412-454 | Low |
| 4 | Add optional chaining to `selectedWallet` assignment | Line 575 | Low |
| 5 | Replace duplicated gear SVG with `SettingsIcon` component | Lines 662-665 | Low |

---

## Files Modified

- `src/screens/SIDScreen.tsx` — all changes in this single file

## Files Referenced (for style matching)

- `src/screens/DAOScreen.tsx` — DAO counter style reference
- `src/theme/tokens.ts` — typography size definitions