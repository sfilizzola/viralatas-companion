# `bands_missed_min` Badge Condition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `missedBands: BadgeBand[]` to `BadgeContext` and a `bands_missed_min` condition type so badge registry entries can unlock when a user has missed N+ bands.

**Architecture:** Derive `missedBands` from `pickedBands ∩ missedBandIds` inside `buildBadgeContext` — the same pattern `seenBands` follows. Add the condition type to the union in `types.ts` and a single `case` in the `evaluateBadge` switch. No DB changes, no new hooks, no i18n.

**Tech Stack:** TypeScript, Vitest

---

## File Map

| File | Change |
|------|--------|
| `src/services/badges/types.ts` | Add `missedBands: BadgeBand[]` to `BadgeContext`; add `bands_missed_min` to `BadgeCondition` union |
| `src/services/badges/engine.ts` | Derive `missedBands` in `buildBadgeContext`; add `case 'bands_missed_min'` in `evaluateBadge` |
| `src/services/badges/badgeContextBuilder.ts` | Add `missedBands: []` to `EMPTY_BADGE_CONTEXT` |
| `src/__tests__/badges.test.ts` | New `describe` block for `missedBands` derivation and `bands_missed_min` condition |

---

## Task 1: Extend `BadgeContext` and `BadgeCondition` types

**Files:**
- Modify: `src/services/badges/types.ts`

- [ ] **Step 1: Add `missedBands` field to `BadgeContext`**

In `types.ts`, add `missedBands` immediately after `seenBands` in the `BadgeContext` type:

```typescript
export type BadgeContext = {
  // ... existing fields ...
  pickedBands: BadgeBand[];
  seenBands: BadgeBand[];
  missedBands: BadgeBand[];           // ← add this line
  missedBandIds: Set<string>;
  // ... rest unchanged ...
};
```

- [ ] **Step 2: Add `bands_missed_min` to `BadgeCondition` union**

In `types.ts`, add the new variant after the `band_seen_named` entry (keeping the "seen-based" block together):

```typescript
  | { type: 'band_seen_named'; name: string }
  // Missed-based conditions: bands user explicitly marked as "didn't watch" (picked ∩ missedBandIds)
  | { type: 'bands_missed_min'; count: number }
```

- [ ] **Step 3: Verify TypeScript is satisfied**

```bash
rtk tsc --noEmit
```

Expected: TypeScript will error that `missedBands` is missing from `buildBadgeContext` return and `EMPTY_BADGE_CONTEXT` — that's expected and correct. Those are fixed in the next tasks.

---

## Task 2: Derive `missedBands` in the engine and handle the condition

**Files:**
- Modify: `src/services/badges/engine.ts`

- [ ] **Step 1: Derive `missedBands` in `buildBadgeContext`**

In `engine.ts`, add `missedBands` immediately after `seenBands` is derived (around line 36–38):

```typescript
  const seenBands = pickedBands.filter(
    (b) => new Date(b.end_time) < now && !missedBandIds.has(b.id),
  );
  const missedBands = pickedBands.filter((b) => missedBandIds.has(b.id));
```

- [ ] **Step 2: Add `missedBands` to the returned context object**

In the `return { ... }` block of `buildBadgeContext`, add `missedBands` next to `seenBands`:

```typescript
  return {
    // ... existing fields ...
    pickedBands,
    seenBands,
    missedBands,        // ← add this line
    missedBandIds,
    // ... rest unchanged ...
  };
```

- [ ] **Step 3: Add `case 'bands_missed_min'` to `evaluateBadge`**

In the `switch (condition.type)` block of `evaluateBadge`, add the new case after `band_seen_named`:

```typescript
    case 'band_seen_named':
      return ctx.seenBands.some((b) => b.name === condition.name);
    case 'bands_missed_min':
      return ctx.missedBands.length >= condition.count;
```

- [ ] **Step 4: Verify TypeScript is satisfied**

```bash
rtk tsc --noEmit
```

Expected: one remaining error — `EMPTY_BADGE_CONTEXT` in `badgeContextBuilder.ts` is missing `missedBands`. Fixed next.

---

## Task 3: Update `EMPTY_BADGE_CONTEXT`

**Files:**
- Modify: `src/services/badges/badgeContextBuilder.ts`

- [ ] **Step 1: Add `missedBands: []` to `EMPTY_BADGE_CONTEXT`**

In `badgeContextBuilder.ts`, add `missedBands` next to `seenBands` in the `EMPTY_BADGE_CONTEXT` object (around line 26–27):

```typescript
export const EMPTY_BADGE_CONTEXT: BadgeContext = {
  // ...
  pickedBands: [],
  seenBands: [],
  missedBands: [],        // ← add this line
  missedBandIds: new Set(),
  // ...
};
```

- [ ] **Step 2: Verify the build is clean**

```bash
rtk tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 3: Run existing tests to confirm nothing is broken**

```bash
rtk vitest run src/__tests__/badges.test.ts src/__tests__/badgeContextBuilder.test.ts
```

Expected: all existing tests pass.

- [ ] **Step 4: Commit**

```bash
rtk git add src/services/badges/types.ts src/services/badges/engine.ts src/services/badges/badgeContextBuilder.ts
rtk git commit -m "feat: add missedBands to BadgeContext and bands_missed_min condition type"
```

---

## Task 4: Tests for `missedBands` derivation and `bands_missed_min`

**Files:**
- Modify: `src/__tests__/badges.test.ts`

- [ ] **Step 1: Write failing tests**

In `badges.test.ts`, add a new `describe` block after the existing `buildBadgeContext` block. Use the existing `band()`, `authUser()`, and `badge()` helpers already defined at the top of the file.

The `past` time is an ISO string for a band that has already ended (before `now`). Use `'2026-07-28T12:00:00.000Z'` (noon UTC = 14:00 CEST on Wed Jul 28) for `now`, and `'2026-07-28T11:00:00.000Z'` for `end_time` to make a band "in the past".

```typescript
describe('missedBands derivation', () => {
  const pastBand1 = band({ id: 'mb1', end_time: '2026-07-28T11:00:00.000Z' });
  const pastBand2 = band({ id: 'mb2', end_time: '2026-07-28T11:00:00.000Z' });
  const futureBand = band({ id: 'mb3', end_time: '2026-07-29T12:00:00.000Z' });
  const bandsById = new Map<string, BadgeBand>([
    ['mb1', pastBand1],
    ['mb2', pastBand2],
    ['mb3', futureBand],
  ]);
  const now = new Date('2026-07-28T12:00:00.000Z');

  it('includes picked bands in missedBandIds', () => {
    const ctx = buildBadgeContext(
      authUser(),
      ['mb1', 'mb2'],
      new Map(),
      bandsById,
      new Set(['mb1']),
      now,
    );
    expect(ctx.missedBands).toHaveLength(1);
    expect(ctx.missedBands[0]?.id).toBe('mb1');
  });

  it('excludes non-picked bands from missedBands even if in missedBandIds', () => {
    // mb3 is not in picks but is in missedBandIds — should not appear in missedBands
    const ctx = buildBadgeContext(
      authUser(),
      ['mb1'],
      new Map(),
      bandsById,
      new Set(['mb3']), // not in picks
      now,
    );
    expect(ctx.missedBands).toHaveLength(0);
  });

  it('is empty when missedBandIds is empty', () => {
    const ctx = buildBadgeContext(
      authUser(),
      ['mb1', 'mb2'],
      new Map(),
      bandsById,
      new Set(),
      now,
    );
    expect(ctx.missedBands).toHaveLength(0);
  });

  it('includes future bands if picked and missed (no end_time filter)', () => {
    const ctx = buildBadgeContext(
      authUser(),
      ['mb3'],
      new Map(),
      bandsById,
      new Set(['mb3']),
      now,
    );
    expect(ctx.missedBands).toHaveLength(1);
    expect(ctx.missedBands[0]?.id).toBe('mb3');
  });
});

describe('bands_missed_min condition', () => {
  const b1 = band({ id: 'bm1' });
  const b2 = band({ id: 'bm2' });
  const b3 = band({ id: 'bm3' });
  const bandsById = new Map<string, BadgeBand>([
    ['bm1', b1],
    ['bm2', b2],
    ['bm3', b3],
  ]);

  it('returns true when missedBands.length >= count', () => {
    const ctx = buildBadgeContext(
      authUser(),
      ['bm1', 'bm2', 'bm3'],
      new Map(),
      bandsById,
      new Set(['bm1', 'bm2']),
    );
    expect(evaluateBadge(badge({ type: 'bands_missed_min', count: 2 }), ctx)).toBe(true);
    expect(evaluateBadge(badge({ type: 'bands_missed_min', count: 1 }), ctx)).toBe(true);
  });

  it('returns false when missedBands.length < count', () => {
    const ctx = buildBadgeContext(
      authUser(),
      ['bm1'],
      new Map(),
      bandsById,
      new Set(['bm1']),
    );
    expect(evaluateBadge(badge({ type: 'bands_missed_min', count: 2 }), ctx)).toBe(false);
  });

  it('returns false when no bands missed', () => {
    const ctx = buildBadgeContext(
      authUser(),
      ['bm1', 'bm2'],
      new Map(),
      bandsById,
      new Set(),
    );
    expect(evaluateBadge(badge({ type: 'bands_missed_min', count: 1 }), ctx)).toBe(false);
  });
});
```

- [ ] **Step 2: Run to confirm tests fail**

```bash
rtk vitest run src/__tests__/badges.test.ts
```

Expected: new tests fail — `ctx.missedBands` is undefined (the field doesn't exist yet... wait, it does because Tasks 1–3 already ran). Actually at this point, if Tasks 1–3 are done, these tests should pass. If running Tasks in order, run to confirm green:

```bash
rtk vitest run src/__tests__/badges.test.ts
```

Expected: all tests green, including the new ones.

- [ ] **Step 3: Run full test suite to confirm no regressions**

```bash
rtk vitest run
```

Expected: all tests pass.

- [ ] **Step 4: Commit**

```bash
rtk git add src/__tests__/badges.test.ts
rtk git commit -m "test: add missedBands derivation and bands_missed_min condition tests"
```

---

## Done

The engine now supports `bands_missed_min`. Any future badge entry can use:

```typescript
{
  slug: 'my-missed-badge',
  imagePath: '/badges/badge_my-missed-badge.png',
  labelKey: 'badgeMyMissed',
  descriptionKey: 'badgeMyMissedDescription',
  condition: { type: 'bands_missed_min', count: 5 },
  persist: true,
}
```
