# Spec: `bands_missed_min` badge condition engine support

**Date:** 2026-06-05
**Scope:** Engine-only — no registry entry, no i18n, no asset

---

## Problem

`user_missed_bands` data already flows into `BadgeContext` as `missedBandIds: Set<string>`, but there is no condition type that lets a badge registry entry say "unlock when the user has missed N+ bands." The engine cannot express this predicate at all.

---

## Goal

Add `missedBands: BadgeBand[]` to `BadgeContext` and a single `bands_missed_min` condition type so any future registry entry can configure a threshold and the engine will evaluate it correctly.

---

## Out of scope

- No `bands_missed_genre_min`, `_stage_min`, `_before_hour_min`, or any other variant — count only.
- No badge registry entry.
- No i18n keys.
- No PNG asset.

---

## Design

### 1. Derive `missedBands` in `buildBadgeContext` (`engine.ts`)

After `seenBands` is built, derive:

```typescript
const missedBands = pickedBands.filter((b) => missedBandIds.has(b.id));
```

**No `end_time` filter.** Missed is intent-based: the user explicitly opted out via the "Não vi essa banda" toggle. A future-dated band can be marked as missed. Time is irrelevant here.

Add `missedBands` to the returned `BadgeContext` object.

### 2. Add `missedBands: BadgeBand[]` to `BadgeContext` (`types.ts`)

New field on the context type, alongside `seenBands` and `pickedBands`:

```typescript
missedBands: BadgeBand[];
```

Also add `bands_missed_min` to the `BadgeCondition` union:

```typescript
| { type: 'bands_missed_min'; count: number }
```

### 3. Handle the condition in `evaluateBadge` (`engine.ts`)

```typescript
case 'bands_missed_min':
  return ctx.missedBands.length >= condition.count;
```

Placed with the other `bands_*_min` cases.

### 4. Update `EMPTY_BADGE_CONTEXT` (`badgeContextBuilder.ts`)

```typescript
missedBands: [],
```

---

## Touched files

| File | Change |
|------|--------|
| `src/services/badges/types.ts` | Add `bands_missed_min` to `BadgeCondition`; add `missedBands: BadgeBand[]` to `BadgeContext` |
| `src/services/badges/engine.ts` | Derive `missedBands` in `buildBadgeContext`; add `case 'bands_missed_min'` in `evaluateBadge` |
| `src/services/badges/badgeContextBuilder.ts` | Add `missedBands: []` to `EMPTY_BADGE_CONTEXT` |

---

## Future extension path

Because `missedBands` is `BadgeBand[]`, adding genre/stage/time conditions later is identical to how `bands_seen_genre_min` etc. were added — no context changes needed, just new condition types and engine cases.

---

## Testing

Existing tests in `src/__tests__/` cover the badge engine. New cases needed:

- `missedBands` is correctly derived (picked ∩ missedBandIds)
- Non-picked missed bands are excluded
- `bands_missed_min` evaluates true when `missedBands.length >= count`
- `bands_missed_min` evaluates false when below threshold
- `EMPTY_BADGE_CONTEXT` has `missedBands: []`
