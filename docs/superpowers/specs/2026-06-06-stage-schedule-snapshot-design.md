# Stage Schedule Snapshot — Design Spec

**Date:** 2026-06-06  
**Feature slug:** `stage-schedule-snapshot`  
**Status:** Approved

---

## What we're building

A pure service function and a companion React hook that, given a datetime, return for every stage the single most-relevant band: the one currently playing, or — if nothing is playing — the next upcoming band on that stage.

---

## Problem

No existing utility answers "what is happening on each stage right now?" The current `findLivePlan` in `livePreview.ts` works per-user (filtered to that user's picks) and doesn't distinguish by stage. `bandTime.ts` provides only time formatters. There is no stage-centric schedule query in the codebase.

---

## Design

### Type

```typescript
// src/services/stageSchedule.ts
export type StageScheduleEntry = {
  stage: string;              // e.g. "Faster", "Harder", "W.E.T."
  band: Band;                 // the relevant band
  status: 'current' | 'next'; // playing right now, or upcoming
};
```

One entry per stage. Stages with no current band and no future band (day is over) are excluded from the result. `status` tells consumers whether to render "NOW" or "UP NEXT".

The `status` vocabulary is intentionally consistent with `LivePlanStatus` in `livePreview.ts`.

### Service function

**File:** `src/services/stageSchedule.ts`

```typescript
export function buildStageScheduleSnapshot(
  bands: Band[],
  now: Date,
): StageScheduleEntry[]
```

**Algorithm:**

1. Collect the set of unique stages from `bands`.
2. For each stage:
   a. Filter bands to that stage, sort by `start_time` ascending.
   b. Find a `current` band: `start_time ≤ now < end_time`. If multiple overlap (shouldn't happen by invariant), take the latest-starting one.
   c. If `current` found → `{ stage, band: current, status: 'current' }`.
   d. Else find `next` band: first band where `start_time > now`.
   e. If `next` found → `{ stage, band: next, status: 'next' }`.
   f. If neither → exclude stage from result.
3. Return the collected entries, sorted by stage name (stable, deterministic output).

**Constraints:**
- Pure function. No side effects, no IDB reads, no Supabase, no picks, no users.
- Accepts the full bands array from IDB (caller's responsibility to pass it in).
- Works offline — all data it needs is already cached.
- `now` is a plain `Date`, caller decides what time to use (real time or test override).

### Hook

**File:** `src/hooks/useStageSchedule.ts`

```typescript
export function useStageSchedule(): StageScheduleEntry[]
```

Composes:
- `useBands()` — the IDB-backed band catalog (already shared across the app)
- `useNow()` — current time with godlike test override support

Calls `buildStageScheduleSnapshot(bands, now)` inside `useMemo`, re-derives whenever bands or time changes. No new subscriptions or IDB reads — both inputs are already reactively maintained by their respective hooks.

Pattern is identical to `usePickCounts` (derives from shared cache, no extra subscriptions).

---

## What this is NOT

- Not user-pick-aware (no filtering by picks).
- Not crew-aware (no presence, no user data).
- Not a replacement for `findLivePlan` — that function remains the right tool for per-user live view logic on `/now`.

---

## Files

| File | Action |
|------|--------|
| `src/services/stageSchedule.ts` | New — pure service function + `StageScheduleEntry` type |
| `src/hooks/useStageSchedule.ts` | New — hook composing `useBands` + `useNow` |

No schema changes. No migration. No new IDB stores. No new window events.

---

## Edge cases

| Case | Behavior |
|------|----------|
| Stage has a band playing right now | `status: 'current'` |
| Stage has no current band but has future bands today | `status: 'next'`, closest upcoming |
| Stage's last band of the day has ended | Stage excluded from result |
| Multiple bands on a stage at the same time | Shouldn't happen (invariant), but code takes latest-starting one as `current` |
| `bands` array is empty | Returns `[]` |
| `bands` has only past bands | Returns `[]` |

---

## Testing

Unit tests in `src/__tests__/stageSchedule.test.ts`:

- Returns `current` entry when `now` is within a band's window.
- Returns `next` entry when `now` is before the next band.
- Excludes stage when all bands have ended.
- Returns `[]` for empty input.
- Handles multiple stages independently and correctly.
- Deterministic sort order on output.
