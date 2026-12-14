# Stage Schedule Snapshot — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a pure `buildStageScheduleSnapshot(bands, now)` service and a `useStageSchedule()` hook that return, for every stage, the currently-playing band or the next upcoming one.

**Architecture:** A pure service function in `src/services/stageSchedule.ts` groups bands by stage, picks the current or soonest-next band, and excludes stages with no remaining performances. A thin hook in `src/hooks/useStageSchedule.ts` composes the existing `useBands()` and `useNow()` hooks — no new subscriptions, no new IDB stores.

**Tech Stack:** TypeScript, React (`useMemo`), Vitest

**Spec:** `docs/superpowers/specs/2026-06-06-stage-schedule-snapshot-design.md`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/services/stageSchedule.ts` | Create | `StageScheduleEntry` type + `buildStageScheduleSnapshot` pure function |
| `src/hooks/useStageSchedule.ts` | Create | Reactive wrapper over the service, composing `useBands` + `useNow` |
| `src/__tests__/stageSchedule.test.ts` | Create | Unit tests for `buildStageScheduleSnapshot` |

No schema changes. No migration. No new IDB stores. No new window events.

---

## Task 1: Service function — tests first

**Files:**
- Create: `src/__tests__/stageSchedule.test.ts`
- Create: `src/services/stageSchedule.ts`

- [ ] **Step 1.1 — Create the test file**

```typescript
// src/__tests__/stageSchedule.test.ts
import { describe, it, expect } from 'vitest';
import { buildStageScheduleSnapshot } from '../services/stageSchedule';
import type { Band } from '../types';

function band(
  id: string,
  name: string,
  stage: string,
  start: string,
  end: string,
): Band {
  return { id, name, stage, start_time: start, end_time: end, image_url: null, genre: null };
}

// Reference point: 20:00 UTC on 2026-07-30
const NOW = new Date('2026-07-30T20:00:00Z');

describe('buildStageScheduleSnapshot', () => {
  it('returns current entry when now is within a band window', () => {
    const bands: Band[] = [
      band('1', 'Iron Maiden', 'Faster', '2026-07-30T19:00:00Z', '2026-07-30T21:00:00Z'),
    ];
    const result = buildStageScheduleSnapshot(bands, NOW);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      stage: 'Faster',
      band: bands[0],
      status: 'current',
    });
  });

  it('returns next entry when now is before the next band', () => {
    const bands: Band[] = [
      band('1', 'Slayer', 'Harder', '2026-07-30T21:00:00Z', '2026-07-30T23:00:00Z'),
    ];
    const result = buildStageScheduleSnapshot(bands, NOW);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      stage: 'Harder',
      band: bands[0],
      status: 'next',
    });
  });

  it('excludes stage when all bands have ended', () => {
    const bands: Band[] = [
      band('1', 'Metallica', 'Louder', '2026-07-30T17:00:00Z', '2026-07-30T19:00:00Z'),
    ];
    const result = buildStageScheduleSnapshot(bands, NOW);
    expect(result).toHaveLength(0);
  });

  it('returns empty array for empty input', () => {
    expect(buildStageScheduleSnapshot([], NOW)).toEqual([]);
  });

  it('handles multiple stages independently', () => {
    const bands: Band[] = [
      band('1', 'Iron Maiden', 'Faster', '2026-07-30T19:00:00Z', '2026-07-30T21:00:00Z'), // current
      band('2', 'Slayer', 'Harder', '2026-07-30T21:00:00Z', '2026-07-30T23:00:00Z'),        // next
      band('3', 'Judas Priest', 'Louder', '2026-07-30T17:00:00Z', '2026-07-30T19:00:00Z'), // ended → excluded
    ];
    const result = buildStageScheduleSnapshot(bands, NOW);
    expect(result).toHaveLength(2);
    const stages = result.map((e) => e.stage);
    expect(stages).toContain('Faster');
    expect(stages).toContain('Harder');
    expect(stages).not.toContain('Louder');
    expect(result.find((e) => e.stage === 'Faster')?.status).toBe('current');
    expect(result.find((e) => e.stage === 'Harder')?.status).toBe('next');
  });

  it('returns results sorted by stage name', () => {
    const bands: Band[] = [
      band('1', 'Band Z', 'W.E.T.', '2026-07-30T19:00:00Z', '2026-07-30T21:30:00Z'),
      band('2', 'Band A', 'Faster', '2026-07-30T19:30:00Z', '2026-07-30T21:00:00Z'),
      band('3', 'Band M', 'Harder', '2026-07-30T19:00:00Z', '2026-07-30T21:00:00Z'),
    ];
    const result = buildStageScheduleSnapshot(bands, NOW);
    const stages = result.map((e) => e.stage);
    expect(stages).toEqual([...stages].sort());
  });

  it('picks the latest-starting current band when multiple overlap on a stage', () => {
    // Shouldn't happen in production, but the function must be deterministic
    const earlier = band('1', 'Opener', 'Faster', '2026-07-30T18:00:00Z', '2026-07-30T21:00:00Z');
    const later   = band('2', 'Headliner', 'Faster', '2026-07-30T19:30:00Z', '2026-07-30T21:30:00Z');
    const result = buildStageScheduleSnapshot([earlier, later], NOW);
    expect(result).toHaveLength(1);
    expect(result[0].band.id).toBe('2');
    expect(result[0].status).toBe('current');
  });

  it('picks the closest next band when multiple upcoming exist on a stage', () => {
    const sooner = band('1', 'First Up', 'Harder', '2026-07-30T21:00:00Z', '2026-07-30T22:00:00Z');
    const later  = band('2', 'Second Up', 'Harder', '2026-07-30T23:00:00Z', '2026-07-31T00:00:00Z');
    const result = buildStageScheduleSnapshot([sooner, later], NOW);
    expect(result).toHaveLength(1);
    expect(result[0].band.id).toBe('1');
    expect(result[0].status).toBe('next');
  });
});
```

- [ ] **Step 1.2 — Run tests to verify they fail**

```bash
rtk npm test -- stageSchedule
```

Expected: all tests fail with "Cannot find module '../services/stageSchedule'".

- [ ] **Step 1.3 — Implement the service**

```typescript
// src/services/stageSchedule.ts
import type { Band } from '../types';

export type StageScheduleEntry = {
  stage: string;
  band: Band;
  status: 'current' | 'next';
};

export function buildStageScheduleSnapshot(
  bands: Band[],
  now: Date,
): StageScheduleEntry[] {
  const nowMs = now.getTime();
  const stages = [...new Set(bands.map((b) => b.stage))];
  const entries: StageScheduleEntry[] = [];

  for (const stage of stages) {
    const stageBands = bands
      .filter((b) => b.stage === stage)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));

    const currentCandidates = stageBands.filter(
      (b) =>
        new Date(b.start_time).getTime() <= nowMs &&
        nowMs < new Date(b.end_time).getTime(),
    );
    const current = currentCandidates.sort((a, b) =>
      b.start_time.localeCompare(a.start_time),
    )[0];

    if (current) {
      entries.push({ stage, band: current, status: 'current' });
      continue;
    }

    const next = stageBands.find((b) => new Date(b.start_time).getTime() > nowMs);
    if (next) {
      entries.push({ stage, band: next, status: 'next' });
    }
  }

  return entries.sort((a, b) => a.stage.localeCompare(b.stage));
}
```

- [ ] **Step 1.4 — Run tests to verify they pass**

```bash
rtk npm test -- stageSchedule
```

Expected: all 8 tests pass, no TypeScript errors.

- [ ] **Step 1.5 — Commit**

```bash
rtk git add src/services/stageSchedule.ts src/__tests__/stageSchedule.test.ts && rtk git commit -m "feat: add buildStageScheduleSnapshot service + tests"
```

---

## Task 2: Hook

The hook has no logic of its own — all behaviour is covered by Task 1 tests. No separate unit test needed.

**Files:**
- Create: `src/hooks/useStageSchedule.ts`

- [ ] **Step 2.1 — Implement the hook**

`useBands()` returns `{ bands, loading, refresh }` where `bands` may be undefined before first IDB load; guard with `?? []`. `useNow()` returns `{ now, override }` where `now` is a `Date`.

```typescript
// src/hooks/useStageSchedule.ts
import { useMemo } from 'react';
import { useBands } from './useBands';
import { useNow } from './useNow';
import {
  buildStageScheduleSnapshot,
  type StageScheduleEntry,
} from '../services/stageSchedule';

export function useStageSchedule(): StageScheduleEntry[] {
  const { bands } = useBands();
  const { now } = useNow();
  return useMemo(
    () => buildStageScheduleSnapshot(bands ?? [], now),
    [bands, now],
  );
}
```

- [ ] **Step 2.2 — Type-check**

```bash
rtk tsc
```

Expected: no errors.

- [ ] **Step 2.3 — Run full test suite to confirm nothing broke**

```bash
rtk npm test
```

Expected: all tests pass (same count as before + 8 new).

- [ ] **Step 2.4 — Commit**

```bash
rtk git add src/hooks/useStageSchedule.ts && rtk git commit -m "feat: add useStageSchedule hook"
```

---

## Self-review

**Spec coverage:**
- ✅ Pure service function `buildStageScheduleSnapshot(bands, now)` → Task 1
- ✅ `StageScheduleEntry` type with `stage`, `band`, `status` → Task 1
- ✅ `status: 'current' | 'next'` → Task 1
- ✅ Stage excluded when all bands ended → Task 1 test + implementation
- ✅ `useStageSchedule()` hook composing `useBands` + `useNow` → Task 2
- ✅ Unit tests covering all edge cases from spec → Task 1

**Placeholder scan:** None found.

**Type consistency:** `StageScheduleEntry` defined once in `stageSchedule.ts`, imported in both `useStageSchedule.ts` and the test file. `band` property is `Band` from `../types` throughout.
