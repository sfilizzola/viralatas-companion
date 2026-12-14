# Jungle Stage Go-Live Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When Wacken publishes Welcome to the Jungle in the official feed, CLI and godlike remote sync INSERT confirmed JUN bands using `stages.md` times; when Jungle is absent, behavior stays identical to today.

**Architecture:** Feed-gated policy in `lineup-official-source.ts` (`jungleIsPublished` → enable JUN processing). Dynamic JUN stage UID from `stages.json` title. Shared `JUN_SLOT_TIMES` constant for seed row generation and remote INSERT/UPDATE. `--complete` appends new `bands.ts` lines for confirmed JUN slots.

**Tech Stack:** TypeScript, Vitest, existing lineup sync modules (`lineup-official-source.ts`, `lineup-remote-plan.ts`, `lineup-check-official.ts`, `bands-sync.ts`).

**Spec:** `docs/superpowers/specs/2026-07-07-jungle-stage-go-live-design.md`

---

## File map

| File | Responsibility |
|------|----------------|
| `src/lib/jungle-slot-times.ts` | **Create** — `JUN_SLOT_TIMES` ISO map from `stages.md` grid |
| `src/lib/lineup-official-source.ts` | **Modify** — feed gate, dynamic stage UID, diff/patch, seed row generator |
| `src/lib/lineup-remote-plan.ts` | **Modify** — conditional policy skip, JUN time override on INSERT/UPDATE |
| `supabase/seed/lineup-check-official.ts` | **Modify** — `--complete` inserts new JUN `bands.ts` rows |
| `supabase/seed/bands.ts` | **Modify** — drop fixed `EXPECTED_BAND_COUNT`; update header comment |
| `src/__tests__/lineup-official-source.test.ts` | **Modify** — jungle gate + stage UID tests |
| `src/__tests__/lineup-remote-plan.test.ts` | **Modify** — JUN INSERT + time override tests |
| `docs/ai-wiki/lineup-official-source.md` | **Modify** — feed-gated JUN policy |
| `docs/ai-wiki/lineup-sync.md` | **Modify** — go-live operator sequence |
| `docs/ai-wiki/changelog.md` | **Modify** — ship entry |
| `.claude/context/lineup-official-source.md` | **Modify** — agent pointer |

---

### Task 1: `JUN_SLOT_TIMES` constant

**Files:**
- Create: `src/lib/jungle-slot-times.ts`
- Test: `src/__tests__/jungle-slot-times.test.ts`

- [ ] **Step 1: Write the test**

```typescript
import { describe, expect, it } from 'vitest';
import { JUN_SLOT_TIMES, junSlotTimesOrThrow } from '../lib/jungle-slot-times';

describe('jungle-slot-times', () => {
  it('defines all eight wiki slots JUN1–JUN8', () => {
    for (let i = 1; i <= 8; i++) {
      expect(JUN_SLOT_TIMES[`JUN${i}`]).toBeDefined();
    }
  });

  it('uses CEST +02:00 offsets', () => {
    expect(JUN_SLOT_TIMES.JUN1.start).toBe('2026-07-29T19:30:00+02:00');
    expect(JUN_SLOT_TIMES.JUN1.end).toBe('2026-07-29T20:30:00+02:00');
  });

  it('throws for unknown slot', () => {
    expect(() => junSlotTimesOrThrow('JUN99')).toThrow(/JUN99/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `rtk npm test -- src/__tests__/jungle-slot-times.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement**

```typescript
/** Times from docs/ai-wiki/stages.md — Welcome to the Jungle grid. Update when grid changes. */
export type JunSlotTime = { start: string; end: string };

export const JUN_SLOT_TIMES: Record<string, JunSlotTime> = {
  JUN1: { start: '2026-07-29T19:30:00+02:00', end: '2026-07-29T20:30:00+02:00' },
  JUN2: { start: '2026-07-29T21:00:00+02:00', end: '2026-07-29T21:30:00+02:00' },
  JUN3: { start: '2026-07-30T19:30:00+02:00', end: '2026-07-30T20:30:00+02:00' },
  JUN4: { start: '2026-07-30T21:00:00+02:00', end: '2026-07-30T21:30:00+02:00' },
  JUN5: { start: '2026-07-31T21:00:00+02:00', end: '2026-07-31T21:30:00+02:00' },
  JUN6: { start: '2026-08-01T18:00:00+02:00', end: '2026-08-01T19:00:00+02:00' },
  JUN7: { start: '2026-08-01T19:30:00+02:00', end: '2026-08-01T20:30:00+02:00' },
  JUN8: { start: '2026-08-01T21:00:00+02:00', end: '2026-08-01T21:30:00+02:00' },
};

export function junSlotTimesOrThrow(slotId: string): JunSlotTime {
  const times = JUN_SLOT_TIMES[slotId];
  if (!times) throw new Error(`No stages.md times for ${slotId}`);
  return times;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `rtk npm test -- src/__tests__/jungle-slot-times.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/jungle-slot-times.ts src/__tests__/jungle-slot-times.test.ts
rtk git commit -m "feat: add JUN_SLOT_TIMES from stages.md grid"
```

---

### Task 2: Feed-gated policy helpers

**Files:**
- Modify: `src/lib/lineup-official-source.ts`
- Test: `src/__tests__/lineup-official-source.test.ts`

- [ ] **Step 1: Write failing tests** (append to `lineup-official-source.test.ts`)

```typescript
import {
  jungleIsPublished,
  isPolicySkippedSlot,
  // ...existing imports
} from '../../src/lib/lineup-official-source';
import type { OfficialSlot } from '../../src/lib/lineup-official-source';

function junOfficial(slotId: string, name: string): [string, OfficialSlot] {
  return [
    slotId,
    {
      slotId,
      name,
      status: name === 'TBD' ? 'TBD' : 'CONFIRMED',
      imageUrl: '',
      mbRegion: '',
      start: 0,
      end: 0,
    },
  ];
}

describe('jungle feed gate', () => {
  it('jungleIsPublished is false when no JUN slots', () => {
    expect(jungleIsPublished(new Map())).toBe(false);
  });

  it('jungleIsPublished is false when all JUN slots are TBD', () => {
    const official = new Map([junOfficial('JUN1', 'TBD')]);
    expect(jungleIsPublished(official)).toBe(false);
  });

  it('jungleIsPublished is true when any JUN slot is CONFIRMED', () => {
    const official = new Map([junOfficial('JUN1', 'Phantom')]);
    expect(jungleIsPublished(official)).toBe(true);
  });

  it('isPolicySkippedSlot skips JUN when unpublished', () => {
    expect(isPolicySkippedSlot('JUN1', new Map())).toBe(true);
  });

  it('isPolicySkippedSlot does not skip JUN when published', () => {
    const official = new Map([junOfficial('JUN1', 'Phantom')]);
    expect(isPolicySkippedSlot('JUN1', official)).toBe(false);
  });

  it('isPolicySkippedSlot always skips HAR13', () => {
    const official = new Map([junOfficial('JUN1', 'Phantom')]);
    expect(isPolicySkippedSlot('HAR13', official)).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests — expect FAIL**

Run: `rtk npm test -- src/__tests__/lineup-official-source.test.ts -t "jungle feed gate"`
Expected: FAIL — `jungleIsPublished` not exported

- [ ] **Step 3: Implement in `lineup-official-source.ts`**

Replace `isJungleSlot` export block with:

```typescript
export function jungleIsPublished(official: Map<string, OfficialSlot>): boolean {
  for (const [slotId, slot] of official) {
    if (!slotId.startsWith('JUN')) continue;
    if (slot.status === 'CONFIRMED' && slot.name.trim() !== '') return true;
  }
  return false;
}

export function isPolicySkippedSlot(
  slotId: string,
  official: Map<string, OfficialSlot>,
): boolean {
  if (OVERRIDE_SLOT_IDS.has(slotId)) return true;
  if (slotId.startsWith('JUN') && !jungleIsPublished(official)) return true;
  return false;
}

/** @deprecated use isPolicySkippedSlot — kept for grep compatibility during migration */
export function isJungleSlot(slotId: string): boolean {
  return slotId.startsWith('JUN');
}
```

- [ ] **Step 4: Run tests — expect PASS**

Run: `rtk npm test -- src/__tests__/lineup-official-source.test.ts -t "jungle feed gate"`

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-official-source.ts src/__tests__/lineup-official-source.test.ts
rtk git commit -m "feat: feed-gated jungleIsPublished and isPolicySkippedSlot"
```

---

### Task 3: Dynamic JUN stage UID in `buildOfficialSlots`

**Files:**
- Modify: `src/lib/lineup-official-source.ts:183-214`
- Test: `src/__tests__/lineup-official-source.test.ts`

- [ ] **Step 1: Write failing test**

```typescript
describe('buildOfficialSlots jungle stage', () => {
  const jungleEvents = [
    {
      start: 100,
      end: 200,
      title: '',
      subtitle: '',
      festivalday: { uid: 34, title: 'Wednesday' },
      stage: { uid: 99 },
      artists: [
        {
          assets: [
            {
              artist: { title: 'Phantom' },
              thumbnail: '/fileadmin/x.jpg',
            },
          ],
        },
      ],
    },
  ] as Parameters<typeof buildOfficialSlots>[0];

  const stagesWithJungle = [
    { uid: 99, title: 'Welcome to the Jungle' },
    { uid: 21, title: 'LGH Clubstage' },
  ];

  it('maps Welcome to the Jungle stage uid to JUN1', () => {
    const slots = buildOfficialSlots(jungleEvents, stagesWithJungle);
    expect(slots.get('JUN1')?.name).toBe('Phantom');
    expect(slots.get('JUN1')?.status).toBe('CONFIRMED');
  });
});
```

- [ ] **Step 2: Run test — expect FAIL**

Run: `rtk npm test -- src/__tests__/lineup-official-source.test.ts -t "buildOfficialSlots jungle"`

- [ ] **Step 3: Implement**

Add before `buildOfficialSlots`:

```typescript
export function buildStageUidToAbbrev(
  stages: WackenStage[],
): Record<number, string> {
  const map: Record<number, string> = { ...STAGE_UID_TO_ABBREV };
  for (const stage of stages) {
    const n = normName(stage.title);
    if (n.includes('welcome to the jungle') || n === 'jungle') {
      map[stage.uid] = 'JUN';
    }
  }
  return map;
}
```

Update `buildOfficialSlots`:

```typescript
export function buildOfficialSlots(
  events: WackenEvent[],
  stages: WackenStage[],
): Map<string, OfficialSlot> {
  const uidToAbbrev = buildStageUidToAbbrev(stages);
  const counters: Record<string, number> = {};

  const filtered = events
    .filter(
      (e) =>
        WACKEN_2026_DAY_UIDS.has(e.festivalday?.uid) &&
        e.stage?.uid !== LGH_CLUBSTAGE_UID &&
        uidToAbbrev[e.stage?.uid],
    )
    .sort((a, b) => a.start - b.start);

  const result = new Map<string, OfficialSlot>();

  for (const event of filtered) {
    const abbrev = uidToAbbrev[event.stage.uid];
    counters[abbrev] = (counters[abbrev] ?? 0) + 1;
    const slotId = `${abbrev}${counters[abbrev]}`;
    const classified = classifyOfficialEvent(event);
    result.set(slotId, {
      slotId,
      ...classified,
      start: event.start,
      end: event.end,
    });
  }

  return result;
}
```

- [ ] **Step 4: Run test — expect PASS**

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-official-source.ts src/__tests__/lineup-official-source.test.ts
rtk git commit -m "feat: resolve Welcome to the Jungle stage uid from stages.json"
```

---

### Task 4: Wire feed gate into `computeDiff` / `targetWikiSlot` / `patchBandsTsContent`

**Files:**
- Modify: `src/lib/lineup-official-source.ts:262-434`
- Test: `src/__tests__/lineup-official-source.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
describe('computeDiff jungle when published', () => {
  const official = new Map([
    [
      'JUN1',
      {
        slotId: 'JUN1',
        name: 'Phantom',
        status: 'CONFIRMED' as const,
        imageUrl: 'https://www.wacken.com/fileadmin/x.jpg',
        mbRegion: '',
        start: 0,
        end: 0,
      },
    ],
  ]);

  it('patches JUN1 when jungle is published', () => {
    const wiki = parseLineupMarkdown(
      '| TBD | Metal | JUN1 | TBD | PLACEHOLDER |',
    );
    const diff = computeDiff(wiki, official);
    expect(diff.patches.some((p) => p.slotId === 'JUN1')).toBe(true);
    expect(diff.skippedJungle).toEqual([]);
  });

  it('skips JUN1 when jungle not published', () => {
    const wiki = parseLineupMarkdown(
      '| TBD | Metal | JUN1 | TBD | PLACEHOLDER |',
    );
    const diff = computeDiff(wiki, new Map());
    expect(diff.patches).toHaveLength(0);
    expect(diff.skippedJungle).toContain('JUN1');
  });
});
```

- [ ] **Step 2: Run tests — expect FAIL on first case**

- [ ] **Step 3: Replace `isJungleSlot` checks with `isPolicySkippedSlot`**

In `targetWikiSlot` — add `official` map param:

```typescript
export function targetWikiSlot(
  wiki: WikiSlot,
  official: OfficialSlot | undefined,
  officialSlots: Map<string, OfficialSlot>,
): WikiSlot | null {
  if (isPolicySkippedSlot(wiki.slotId, officialSlots)) return null;
  if (!official) return null;
  // ...rest unchanged
}
```

In `computeDiff` loop — replace:

```typescript
if (isPolicySkippedSlot(wiki.slotId, official)) {
  if (wiki.slotId.startsWith('JUN')) skippedJungle.push(wiki.slotId);
  continue;
}
```

Update `targetWikiSlot(wiki, off)` call → `targetWikiSlot(wiki, off, official)`.

In `patchBandsTsContent` — add `official` param and replace skip:

```typescript
export function patchBandsTsContent(
  content: string,
  patches: SlotPatch[],
  official: Map<string, OfficialSlot>,
): string {
  // ...
  if (isPolicySkippedSlot(patch.slotId, official)) continue;
```

- [ ] **Step 4: Run tests — expect PASS**

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-official-source.ts src/__tests__/lineup-official-source.test.ts
rtk git commit -m "feat: feed-gated JUN diff and bands.ts patch"
```

---

### Task 5: `generateBandsTsRowsForJungle` for new seed lines

**Files:**
- Modify: `src/lib/lineup-official-source.ts`
- Test: `src/__tests__/lineup-official-source.test.ts`

- [ ] **Step 1: Write failing test**

```typescript
import { generateBandsTsRowsForJungle } from '../../src/lib/lineup-official-source';

describe('generateBandsTsRowsForJungle', () => {
  it('appends JUN seed row before closing bracket', () => {
    const content = `const bands = [\n  { slot_id: 'WAK7', name: 'X', stage: STAGES.WACKINGER, start_time: t(D1,22,15), end_time: t(D1,23,15), genre: TBD_GENRE, image_url: PLACEHOLDER },\n];`;
    const patches = [
      {
        slotId: 'JUN1',
        changes: [],
        target: {
          slotId: 'JUN1',
          name: 'Phantom',
          genre: 'Metal',
          status: 'CONFIRMED' as const,
          image: 'https://www.wacken.com/fileadmin/x.jpg',
        },
      },
    ];
    const official = new Map([
      ['JUN1', { slotId: 'JUN1', name: 'Phantom', status: 'CONFIRMED', imageUrl: 'https://www.wacken.com/fileadmin/x.jpg', mbRegion: '', start: 0, end: 0 }],
    ]);
    const next = generateBandsTsRowsForJungle(content, patches, official);
    expect(next).toContain("slot_id: 'JUN1'");
    expect(next).toContain("name: 'Phantom'");
    expect(next).toContain('STAGES.JUNGLE');
    expect(next).toContain('t(D1,19,30)');
    expect(next).toContain('t(D1,20,30)');
  });
});
```

- [ ] **Step 2: Run test — expect FAIL**

- [ ] **Step 3: Implement**

```typescript
import { junSlotTimesOrThrow } from './jungle-slot-times';

const JUN_DAY_FN: Record<string, { start: string; end: string }> = {
  JUN1: { start: 't(D1,19,30)', end: 't(D1,20,30)' },
  JUN2: { start: 't(D1,21, 0)', end: 't(D1,21,30)' },
  JUN3: { start: 't(D2,19,30)', end: 't(D2,20,30)' },
  JUN4: { start: 't(D2,21, 0)', end: 't(D2,21,30)' },
  JUN5: { start: 't(D3,21, 0)', end: 't(D3,21,30)' },
  JUN6: { start: 't(D4,18, 0)', end: 't(D4,19, 0)' },
  JUN7: { start: 't(D4,19,30)', end: 't(D4,20,30)' },
  JUN8: { start: 't(D4,21, 0)', end: 't(D4,21,30)' },
};

export function generateBandsTsRowsForJungle(
  content: string,
  patches: SlotPatch[],
  official: Map<string, OfficialSlot>,
): string {
  const junPatches = patches.filter(
    (p) =>
      p.slotId.startsWith('JUN') &&
      !isPolicySkippedSlot(p.slotId, official) &&
      p.target.status === 'CONFIRMED' &&
      !content.includes(`slot_id: '${p.slotId}'`),
  );
  if (junPatches.length === 0) return content;

  const newLines = junPatches.map((patch) => {
    junSlotTimesOrThrow(patch.slotId); // validate grid exists
    const dayFn = JUN_DAY_FN[patch.slotId];
    if (!dayFn) throw new Error(`No bands.ts day fn for ${patch.slotId}`);
    const image = toBandsImageExpr(patch.target.status, patch.target.image);
    const genre = patch.target.genre === 'TBD' ? 'TBD_GENRE' : `'${patch.target.genre}'`;
    return `  { slot_id: '${patch.slotId}', name: ${toBandsNameExpr(patch.target.name)}, stage: STAGES.JUNGLE, start_time: ${dayFn.start}, end_time: ${dayFn.end}, genre: ${genre}, image_url: ${image} },`;
  });

  const marker = '\n];';
  const idx = content.lastIndexOf(marker);
  if (idx === -1) throw new Error('bands.ts: could not find closing ];');

  const insertAt = content.lastIndexOf('\n', idx);
  const before = content.slice(0, insertAt);
  const after = content.slice(insertAt);
  const dayComment = junPatches.some((p) => p.slotId <= 'JUN2')
    ? '\n  // WELCOME TO THE JUNGLE — confirmed from official feed\n'
    : '\n';
  return `${before}${dayComment}${newLines.join('\n')}${after}`;
}
```

- [ ] **Step 4: Run test — expect PASS**

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-official-source.ts src/__tests__/lineup-official-source.test.ts
rtk git commit -m "feat: generate bands.ts rows for confirmed JUN slots"
```

---

### Task 6: Remote plan — conditional skip + JUN time override

**Files:**
- Modify: `src/lib/lineup-remote-plan.ts`
- Test: `src/__tests__/lineup-remote-plan.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
import { jungleIsPublished, isPolicySkippedSlot } from '../lib/lineup-official-source';
import { JUN_SLOT_TIMES } from '../lib/jungle-slot-times';

describe('buildLineupPlan jungle', () => {
  it('INSERTs confirmed JUN1 when jungle published and missing from DB', () => {
    const officialMap = new Map([
      official('JUN1', 'Phantom'),
      official('JUN2', 'TBD'),
    ]);
    expect(jungleIsPublished(officialMap)).toBe(true);
    const plan = buildLineupPlan([], officialMap, emptyCtx());
    expect(plan.inserts).toHaveLength(1);
    expect(plan.inserts[0].slotId).toBe('JUN1');
    expect(plan.inserts[0].row.start_time).toBe(JUN_SLOT_TIMES.JUN1.start);
    expect(plan.inserts[0].row.end_time).toBe(JUN_SLOT_TIMES.JUN1.end);
    expect(plan.inserts[0].row.stage).toBe('Welcome to the Jungle');
  });

  it('does not INSERT JUN when jungle not published', () => {
    const plan = buildLineupPlan([], new Map([official('JUN1', 'Phantom')]), emptyCtx());
    // When only JUN in map but we need jungleIsPublished - actually JUN1 Phantom means published
    // Test unpublished: empty official map
    const plan2 = buildLineupPlan(
      [dbRow({ id: 'jun', slot_id: 'JUN1', name: 'Phantom' })],
      new Map(),
      emptyCtx(),
    );
    expect(plan2.updates).toHaveLength(0);
    expect(plan2.deletes).toHaveLength(0);
  });

  it('skips INSERT for official TBD JUN2', () => {
    const officialMap = new Map([
      official('JUN1', 'Phantom'),
      official('JUN2', 'TBD'),
    ]);
    const plan = buildLineupPlan([], officialMap, emptyCtx());
    expect(plan.inserts.map((i) => i.slotId)).toEqual(['JUN1']);
  });
});
```

Update existing test `'skips HAR13 and JUN slots'`:

```typescript
it('skips HAR13 and JUN slots when jungle unpublished', () => {
  const dbBands = [
    dbRow({ id: 'har', slot_id: 'HAR13', name: 'Ceremony' }),
    dbRow({ id: 'jun', slot_id: 'JUN1', name: 'Jungle Band' }),
  ];
  const officialMap = new Map([
    ['HAR13', { ...official('HAR13', 'Different'), status: 'CEREMONY' as const }],
    ['JUN1', official('JUN1', 'Other')],
  ]);
  // Force unpublished: only JUN entries but all TBD — use empty for gate
  const plan = buildLineupPlan(dbBands, new Map(), emptyCtx());
  expect(plan.updates).toHaveLength(0);
  expect(plan.deletes).toHaveLength(0);
});
```

- [ ] **Step 2: Run tests — expect FAIL**

- [ ] **Step 3: Implement in `lineup-remote-plan.ts`**

Replace import:

```typescript
import {
  OVERRIDE_SLOT_IDS,
  imagesEquivalent,
  isDroppedTbdOfficialSlot,
  isPolicySkippedSlot,
  namesEquivalent,
} from './lineup-official-source.ts';
import { JUN_SLOT_TIMES } from './jungle-slot-times.ts';
```

Remove local `isPolicySkippedSlot` function.

Add helper:

```typescript
function applyJungleTimeOverride(
  slotId: string,
  row: Omit<DbBandRow, 'id'>,
): Omit<DbBandRow, 'id'> {
  if (!slotId.startsWith('JUN')) return row;
  const times = JUN_SLOT_TIMES[slotId];
  if (!times) return row;
  return { ...row, start_time: times.start, end_time: times.end };
}
```

Update `officialRowToDbFields` return to pipe through `applyJungleTimeOverride(official.slotId, row)` — or apply at call sites in `buildLineupPlan` for INSERT/UPDATE buckets.

Replace all `isPolicySkippedSlot(slotId)` → `isPolicySkippedSlot(slotId, officialSlots)`.

Pass `officialSlots` through `buildLineupPlan` loops (already available as `officialSlots` param).

- [ ] **Step 4: Run tests — expect PASS**

Run: `rtk npm test -- src/__tests__/lineup-remote-plan.test.ts`

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-remote-plan.ts src/__tests__/lineup-remote-plan.test.ts
rtk git commit -m "feat: remote plan INSERTs JUN with stages.md times when published"
```

---

### Task 7: `lineup-check-official.ts` integration

**Files:**
- Modify: `supabase/seed/lineup-check-official.ts`

- [ ] **Step 1: Update imports and `--complete` flow**

```typescript
import {
  // ...existing
  generateBandsTsRowsForJungle,
} from '../../src/lib/lineup-official-source';
```

Replace bands patch block (~line 140):

```typescript
  const bandsContent = loadBandsTs();
  let bandsPreview = patchBandsTsContent(bandsContent, diff.patches, official);
  bandsPreview = generateBandsTsRowsForJungle(bandsPreview, diff.patches, official);
  const bandsChanged = bandsPreview !== bandsContent;

  if (!bandsChanged) {
    console.log('');
    console.log('bands.ts: no seed rows to update for these patches.');
    return 0;
  }

  const bandsPatches = diff.patches.filter(
    (p) =>
      !isPolicySkippedSlot(p.slotId, official) &&
      p.target.status === 'CONFIRMED' &&
      (bandsContent.includes(`slot_id: '${p.slotId}'`) ||
        p.slotId.startsWith('JUN')),
  );
```

Import `isPolicySkippedSlot` from lineup-official-source.

Remove hardcoded `!p.slotId.startsWith('JUN')` filter.

- [ ] **Step 2: Run full test suite**

Run: `rtk npm test`
Expected: all green

- [ ] **Step 3: Commit**

```bash
rtk git add supabase/seed/lineup-check-official.ts
rtk git commit -m "feat: --complete generates JUN bands.ts rows when jungle published"
```

---

### Task 8: Relax `assertSeedIntegrity` fixed count

**Files:**
- Modify: `supabase/seed/bands.ts:16-29,124,437-454`

- [ ] **Step 1: Update header comment and integrity check**

Remove `EXPECTED_BAND_COUNT = 187` fixed assertion. Change to:

```typescript
export const BASELINE_BAND_COUNT = 187; // pre-Jungle; seed may grow when JUN slots confirm

export function assertSeedIntegrity(rows: BandSeed[]) {
  const seen = new Set<string>();
  const errors: string[] = [];
  if (rows.length < BASELINE_BAND_COUNT) {
    errors.push(`expected at least ${BASELINE_BAND_COUNT} rows, got ${rows.length}`);
  }
  // ...rest unchanged
}
```

Update file header comment: JUN rows added dynamically when official feed confirms bands.

- [ ] **Step 2: Run build + tests**

Run: `rtk npm run build && rtk npm test`
Expected: green

- [ ] **Step 3: Commit**

```bash
rtk git add supabase/seed/bands.ts
rtk git commit -m "chore: allow bands.ts row count to grow when JUN slots confirm"
```

---

### Task 9: Wiki + agent pointer

**Files:**
- Modify: `docs/ai-wiki/lineup-official-source.md`
- Modify: `docs/ai-wiki/lineup-sync.md`
- Modify: `.claude/context/lineup-official-source.md`
- Modify: `docs/ai-wiki/changelog.md`

- [ ] **Step 1: Update `lineup-official-source.md`**

Replace permanent JUN ignore bullets with:

- **Feed-gated:** JUN skipped while official feed has no confirmed Jungle bands (`jungleIsPublished` false).
- **When published:** JUN flows through diff/sync like other stages; times from `JUN_SLOT_TIMES` (`stages.md` grid).
- **INSERT policy:** confirmed names only; official TBD JUN slots stay hidden.
- **Stage UID:** resolved from `stages.json` title — not hardcoded.

- [ ] **Step 2: Add Jungle go-live section to `lineup-sync.md`**

```markdown
### Jungle stage go-live

When `lineup:check-official` reports JUN* diffs:

1. Confirm `stages.md` Jungle slots `Confirmed = YES`
2. `lineup:check-official -- --lineup` → `--complete`
3. `seed:bands:sync` dry-run → `--apply`
4. Or godlike `/profile` Lineup sync preview + apply (same plan)

While Jungle absent from feed: no JUN bands in DB — schedule shows nothing for that stage.
```

- [ ] **Step 3: Update agent pointer** — remove "Ignore JUN*" permanent rule; add feed-gated note.

- [ ] **Step 4: Append changelog entry** under `## 2026-07-07` (or current date).

- [ ] **Step 5: Commit**

```bash
rtk git add docs/ai-wiki/lineup-official-source.md docs/ai-wiki/lineup-sync.md docs/ai-wiki/changelog.md .claude/context/lineup-official-source.md
rtk git commit -m "docs: feed-gated Jungle go-live policy"
```

---

### Task 10: Final verification

- [ ] **Step 1: Full test suite**

Run: `rtk npm test`
Expected: all pass

- [ ] **Step 2: Build**

Run: `rtk npm run build`
Expected: success

- [ ] **Step 3: Manual fixture check (no network)**

Run a quick node/vitest sanity: `buildOfficialSlots` with jungle fixture → `computeDiff` produces JUN patch → `buildLineupPlan` INSERT matches `JUN_SLOT_TIMES`.

- [ ] **Step 4: Grep for stale permanent skip**

Run: `rtk grep -n "wiki-only until Wacken publishes Jungle" src/ docs/ai-wiki/`
Expected: no hits in active code paths (wiki history OK)

---

## Spec coverage checklist

| Spec requirement | Task |
|------------------|------|
| Feed absent → hidden | Tasks 2, 4, 6 |
| Partial publish → confirmed only | Tasks 4, 5, 6 |
| CLI + godlike parity | Tasks 4–7 |
| Times from stages.md | Tasks 1, 5, 6 |
| Chronological slot IDs | Task 3 |
| Dynamic stage UID | Task 3 |
| bands.ts row generation | Tasks 5, 7, 8 |
| Wiki docs | Task 9 |
| Tests | Tasks 1–6, 10 |

---

## Execution handoff

**Plan saved to `docs/superpowers/plans/2026-07-07-jungle-stage-go-live.md`.**

**Two execution options:**

1. **Subagent-Driven (recommended)** — fresh subagent per task, review between tasks, fast iteration

2. **Inline Execution** — implement tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
