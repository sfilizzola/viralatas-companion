# Godlike Remote Lineup Sync — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the godlike operator preview and apply Wacken official lineup changes to production `public.bands` from the PWA — including slot moves with pick migration — without a laptop.

**Architecture:** Pure plan/apply logic in `src/lib/lineup-remote-plan.ts` (+ apply module), unit-tested in Vitest. Thin `lineup-sync` Edge Function handles godlike auth, fetches official JSON + DB bands, issues short-lived plan tokens, executes apply + `cache_version` bump. `LineupSyncSection` in godlike admin invokes preview/apply.

**Tech Stack:** TypeScript, Vitest, Supabase Edge Functions (Deno), React, existing `lineup-official-source.ts` helpers, `bands-move.ts` semantics.

**Design spec:** `docs/superpowers/specs/2026-07-07-godlike-remote-lineup-sync-design.md`

---

## File map

| File | Responsibility |
|------|----------------|
| `src/lib/lineup-remote-plan.ts` | Types, `buildLineupPlan`, `formatLineupPlanReport`, `hashLineupPlan`, official→DB field mapping |
| `src/lib/lineup-remote-apply.ts` | `applyLineupPlan`, `dedupeAndRepointPicks`, `bumpCacheVersionForClient` |
| `src/__tests__/lineup-remote-plan.test.ts` | Plan builder unit tests (no network) |
| `src/__tests__/lineup-remote-apply.test.ts` | Apply logic with mocked Supabase client |
| `supabase/functions/lineup-sync/index.ts` | HTTP handler: `preview` / `apply`, godlike gate, plan token |
| `supabase/functions/lineup-sync/auth.ts` | Shared godlike JWT verification (extract from `assign-badge` pattern) |
| `src/components/profile/LineupSyncSection.tsx` | Godlike UI |
| `src/components/profile/GodlikeAdminPanel.tsx` | Mount `LineupSyncSection` in Tools collapsible |
| `src/i18n/GodlikeAdmin_{br,en,es,de}.json` | Copy keys |
| `public/vira-lata-ds.html` | DS section + manifest entry |
| `docs/ai-wiki/flows/lineup-remote-sync.md` | Operator flow doc |
| `docs/ai-wiki/lineup-sync.md` | Cross-link to remote flow + post-festival reconcile |
| `docs/ai-wiki/changelog.md` | Dated entry |
| `PHASES.md` | Phase 46 active spec |

---

## Task 0: Activate Phase 46 in PHASES.md

**Files:**
- Modify: `PHASES.md`

- [ ] **Step 1:** Replace `## No active phased work` with Phase 46 spec:

```markdown
## Phase 46 — Godlike Remote Lineup Sync

**Goal:** Godlike previews/applies Wacken official lineup changes to production DB from `/profile` on a phone — dry-run first, explicit confirm, slot moves migrate picks, `cache_version` bump.

**Design:** `docs/superpowers/specs/2026-07-07-godlike-remote-lineup-sync-design.md`  
**Plan:** `docs/superpowers/plans/2026-07-07-godlike-remote-lineup-sync.md`

### Deliverables

- `src/lib/lineup-remote-plan.ts` + `lineup-remote-apply.ts`
- `supabase/functions/lineup-sync/` Edge Function (`preview` / `apply`)
- `LineupSyncSection` in godlike admin Tools panel
- Godlike admin i18n (4 locales) + DS section
- Wiki flow + changelog

### Acceptance criteria

- [ ] Godlike-only: non-godlike gets 403 from Edge Function
- [ ] Preview fetches wacken.com JSON, diffs vs `public.bands`, writes nothing
- [ ] Preview shows UPDATE / MOVE / INSERT / DELETE buckets + pick impact
- [ ] Apply requires prior preview; stale official feed rejected (`plan_stale`)
- [ ] MOVE repoints `user_picks`, `user_missed_bands`, `live_band_test_config`; deletes source row
- [ ] DELETE with picks blocked unless typed `DELETE` + `confirmDeletes: true`
- [ ] Successful apply bumps `app_config.cache_version`
- [ ] Unit tests cover plan buckets + move detection
- [ ] `rtk npm run build` + `rtk npm test` green
- [ ] Wiki + DS updated; post-festival laptop reconcile documented

### Out of scope

- Git writes (`lineup.md`, `bands.ts`) from phone
- Audit log table, push notify, Realtime on `bands`
```

- [ ] **Step 2:** Verify Edge Function can import from `src/lib/`:

Run: `rtk npx supabase functions serve lineup-sync --no-verify-jwt` (after stub function exists in Task 7, or probe with a one-line stub in Task 1)

Expected: If import `../../../src/lib/lineup-remote-plan.ts` fails at serve time, vendor a Deno copy under `supabase/functions/lineup-sync/planCore.ts` mirroring exports — Vitest remains source of truth on `src/lib/`.

---

## Task 1: Core types and mapping helpers

**Files:**
- Create: `src/lib/lineup-remote-plan.ts`
- Test: `src/__tests__/lineup-remote-plan.test.ts`

- [ ] **Step 1: Write failing tests for mapping helpers**

Add to `src/__tests__/lineup-remote-plan.test.ts`:

```typescript
import { describe, expect, it } from 'vitest';
import {
  slotIdToStageName,
  officialUnixToIso,
  officialImageForDb,
  isConfirmedForMove,
} from '../lib/lineup-remote-plan';

describe('lineup-remote-plan helpers', () => {
  it('maps FAS prefix to Faster stage', () => {
    expect(slotIdToStageName('FAS12')).toBe('Faster');
    expect(slotIdToStageName('LOU3')).toBe('Louder');
  });

  it('converts unix seconds to ISO timestamptz', () => {
    expect(officialUnixToIso(1785340800)).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('maps CONFIRMED image URL to DB value', () => {
    const url = 'https://www.wacken.com/fileadmin/x.jpg';
    expect(officialImageForDb('CONFIRMED', url)).toBe(url);
    expect(officialImageForDb('TBD', '')).toBe('PLACEHOLDER');
  });

  it('allows MOVE only for CONFIRMED db names', () => {
    expect(isConfirmedForMove('Arch Enemy')).toBe(true);
    expect(isConfirmedForMove('TBD')).toBe(false);
    expect(isConfirmedForMove('TDB MTB')).toBe(false);
  });
});
```

- [ ] **Step 2: Run test — expect FAIL**

Run: `rtk npm test -- src/__tests__/lineup-remote-plan.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Implement helpers in `lineup-remote-plan.ts`**

Export types:

```typescript
export type DbBandRow = {
  id: string;
  slot_id: string;
  name: string;
  stage: string;
  start_time: string;
  end_time: string;
  genre: string | null;
  image_url: string | null;
  category: string | null;
};

export type PlanUpdate = {
  slotId: string;
  bandId: string;
  before: Partial<DbBandRow>;
  after: Partial<DbBandRow>;
  fields: string[];
};

export type PlanMove = {
  fromSlotId: string;
  toSlotId: string;
  fromBandId: string;
  toBandId: string;
  bandName: string;
  fromPickCount: number;
  toPickCount: number;
};

export type PlanInsert = {
  slotId: string;
  row: Omit<DbBandRow, 'id'>;
};

export type PlanDelete = {
  slotId: string;
  bandId: string;
  name: string;
  pickCount: number;
  missedCount: number;
  blocked: boolean; // true when picks > 0 && !confirmDeletes
};

export type LineupPlan = {
  updates: PlanUpdate[];
  moves: PlanMove[];
  inserts: PlanInsert[];
  deletes: PlanDelete[];
  skipped: { slotId: string; reason: string }[];
};

export type LineupPlanSummary = {
  updates: number;
  moves: number;
  inserts: number;
  deletes: number;
  blockedDeletes: number;
};
```

Implement:
- `SLOT_PREFIX_TO_STAGE`: `FAS→Faster`, `HAR→Harder`, `LOU→Louder`, `WET→W:E:T Stage`, `HBA→Headbangers Stage`, `WAS→Wasteland Stage`, `WAK→Wackinger Stage`, `JUN→Welcome to the Jungle` (wiki-only; excluded from apply)
- `slotIdToStageName(slotId)` — parse prefix before digits
- `officialUnixToIso(sec)` — `new Date(sec * 1000).toISOString()`
- `officialImageForDb(status, imageUrl)` — `CONFIRMED` + URL → absolute URL; else `PLACEHOLDER`
- `isConfirmedForMove(name)` — not `TBD`, `TDB MTB`, `CEREMONY`, not empty
- `shouldPatchImage(dbRow, official)` — same rules as `computeDiff` identity-changing / PLACEHOLDER logic

- [ ] **Step 4: Run tests — expect PASS**

Run: `rtk npm test -- src/__tests__/lineup-remote-plan.test.ts`

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-remote-plan.ts src/__tests__/lineup-remote-plan.test.ts PHASES.md
rtk git commit -m "Phase 46: lineup remote plan types and mapping helpers"
```

---

## Task 2: `buildLineupPlan` — UPDATE bucket

**Files:**
- Modify: `src/lib/lineup-remote-plan.ts`
- Test: `src/__tests__/lineup-remote-plan.test.ts`

- [ ] **Step 1: Write failing test — same slot time/name change**

```typescript
import type { OfficialSlot } from '../lib/lineup-official-source';
import { buildLineupPlan } from '../lib/lineup-remote-plan';

const dbBands: DbBandRow[] = [{
  id: 'uuid-1', slot_id: 'FAS1', name: 'Lovebites', stage: 'Faster',
  start_time: '2026-07-29T14:00:00.000Z', end_time: '2026-07-29T15:00:00.000Z',
  genre: 'Heavy Metal', image_url: 'https://x/1.jpg', category: 'band',
}];

const official = new Map<string, OfficialSlot>([
  ['FAS1', {
    slotId: 'FAS1', name: 'Lovebites', status: 'CONFIRMED',
    imageUrl: 'https://x/1.jpg', mbRegion: '', start: 1785340800, end: 1785344400,
  }],
]);

it('emits UPDATE when official times differ on same slot', () => {
  const plan = buildLineupPlan(dbBands, official, { pickCounts: new Map() });
  expect(plan.updates).toHaveLength(1);
  expect(plan.updates[0].slotId).toBe('FAS1');
  expect(plan.moves).toHaveLength(0);
});
```

- [ ] **Step 2: Run test — expect FAIL**

- [ ] **Step 3: Implement UPDATE detection**

`buildLineupPlan(dbBands, officialSlots, ctx)`:

1. Index DB rows by `slot_id`
2. For each official slot (skip `HAR13`, `JUN*`):
   - If DB row exists → build `target` fields from official (`name`, `stage` via prefix, `start_time`/`end_time` via unix, `image_url` via policy, preserve `genre`/`category` from DB)
   - Compare field-by-field (timestamps: compare `getTime()`)
   - If any differ → push `PlanUpdate`
3. Return plan with empty moves/inserts/deletes for now

`ctx.pickCounts: Map<bandId, number>` — passed in for later MOVE/DELETE; can be empty in this task.

- [ ] **Step 4: Run test — expect PASS**

- [ ] **Step 5: Add test — in sync returns empty plan**

When DB matches official → all buckets empty, `hashLineupPlan(plan)` stable across calls.

- [ ] **Step 6: Commit**

```bash
rtk git add src/lib/lineup-remote-plan.ts src/__tests__/lineup-remote-plan.test.ts
rtk git commit -m "Phase 46: buildLineupPlan UPDATE bucket"
```

---

## Task 3: `buildLineupPlan` — MOVE detection

**Files:**
- Modify: `src/lib/lineup-remote-plan.ts`
- Test: `src/__tests__/lineup-remote-plan.test.ts`

- [ ] **Step 1: Write failing test — CONFIRMED band relocates**

Setup:
- DB: `FAS5` = "Skyline" (id `from-id`, 3 picks), `LOU3` = "Thundermother" (id `to-id`, 1 pick)
- Official: `FAS5` = "Other Band", `LOU3` = "Skyline"

Expect:
- `plan.moves` length 1
- `fromSlotId: 'FAS5'`, `toSlotId: 'LOU3'`, `bandName: 'Skyline'`
- `FAS5` also gets an UPDATE (or is handled only via move — document: after MOVE, destination row updated; source deleted; `FAS5` official band becomes INSERT or handled in UPDATE pass for remaining row — **see algorithm below**)

**MOVE algorithm (lock this in):**

Pass 1 — detect moves:
- For each DB row with CONFIRMED name at slot A
- Find official slot B (B ≠ A) where `namesEquivalent(db.name, official[B].name)`
- Require official slot A exists and `!namesEquivalent(db.name, official[A].name)`
- Exclude `HAR13`, `JUN*`
- Record move A→B; mark slot A as `moveSource`, slot B as `moveTarget`

Pass 2 — updates:
- For slots not involved as `moveSource` (destination may still get UPDATE after move in apply phase): normal UPDATE diff
- Skip `moveSource` slots in UPDATE (row will be deleted)

Pass 3 — inserts/deletes: Task 4

- [ ] **Step 2: Run test — expect FAIL**

- [ ] **Step 3: Implement MOVE pass**

Also add test: `TBD` at slot does **not** emit MOVE — only UPDATE.

Add test: slot swap (A→B and B→A) emits **two** moves, sorted by `fromSlotId` lexicographically.

- [ ] **Step 4: Run tests — expect PASS**

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-remote-plan.ts src/__tests__/lineup-remote-plan.test.ts
rtk git commit -m "Phase 46: buildLineupPlan MOVE detection"
```

---

## Task 4: `buildLineupPlan` — INSERT, DELETE, skips

**Files:**
- Modify: `src/lib/lineup-remote-plan.ts`
- Test: `src/__tests__/lineup-remote-plan.test.ts`

- [ ] **Step 1: Write failing tests**

Cases:
- Official slot `WET99` with no DB row → `inserts` (use realistic slot in test map)
- DB row `WET50` absent from official → `deletes` entry
- DB row with 5 picks on deleted slot → `deletes[0].blocked === true`
- `HAR13` in DB — never in `updates`/`deletes` regardless of official
- `JUN1` skipped entirely

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement INSERT/DELETE passes**

DELETE: only slots in DB not in official map, excluding `HAR13` and `JUN*`. Populate `pickCount`/`missedCount` from `ctx` maps. Set `blocked: pickCount + missedCount > 0`.

INSERT: official slots not in DB, excluding overrides. Build full row with `category: 'band'`, `genre: null` (or `'TBD'` genre for TBD slots — match `bands.ts` convention: use `null` or seed default).

- [ ] **Step 4: Run tests — expect PASS**

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-remote-plan.ts src/__tests__/lineup-remote-plan.test.ts
rtk git commit -m "Phase 46: buildLineupPlan INSERT/DELETE buckets"
```

---

## Task 5: Report formatting and plan hash

**Files:**
- Modify: `src/lib/lineup-remote-plan.ts`
- Test: `src/__tests__/lineup-remote-plan.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
it('formatLineupPlanReport includes move section', () => {
  const plan = { /* fixture with 1 move */ };
  const report = formatLineupPlanReport(plan);
  expect(report).toContain('MOVE');
  expect(report).toContain('FAS5');
});

it('hashLineupPlan is stable for same plan', () => {
  const plan = buildLineupPlan(/* fixture */);
  expect(hashLineupPlan(plan)).toBe(hashLineupPlan(plan));
});
```

- [ ] **Step 2: Implement `formatLineupPlanReport`**

Human-readable sections:
- Header with counts
- `── UPDATES ──` / `── MOVES ──` / `── INSERTS ──` / `── DELETES ──`
- Per move: pick counts from→to
- Blocked deletes flagged `BLOCKED (N picks)`

- [ ] **Step 3: Implement `hashLineupPlan`**

`JSON.stringify` canonical plan (sort arrays by slotId) → SHA-256 via `crypto.subtle` in Edge; in Node/Vitest use `node:crypto.createHash('sha256')`. Export both paths or use `node:crypto` only in lib (Edge Function duplicates hash in Deno with `crypto.subtle.digest`).

Also export `summarizePlan(plan): LineupPlanSummary`.

- [ ] **Step 4: Run tests — PASS**

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-remote-plan.ts src/__tests__/lineup-remote-plan.test.ts
rtk git commit -m "Phase 46: lineup plan report and hash"
```

---

## Task 6: Apply module — moves, updates, cache bump

**Files:**
- Create: `src/lib/lineup-remote-apply.ts`
- Test: `src/__tests__/lineup-remote-apply.test.ts`

- [ ] **Step 1: Port `dedupeAndRepoint` from `bands-move.ts`**

Export `dedupeAndRepointTable(supabase, table, fromBandId, toBandId): Promise<string[]>` for `user_picks` and `user_missed_bands`.

- [ ] **Step 2: Write failing apply tests with mock Supabase**

Mock records `.from().update()`, `.delete()`, `.select()` chains. Verify call order for a plan with 1 move + 1 update:
1. Move picks
2. Repoint `live_band_test_config`
3. Delete source band
4. Update destination + other updates
5. Inserts
6. Deletes (only non-blocked or when `confirmDeletes`)
7. `app_config` cache_version update

- [ ] **Step 3: Implement `applyLineupPlan(supabase, plan, options)`**

```typescript
export type ApplyOptions = {
  confirmDeletes: boolean;
};

export type ApplyResult = {
  applied: LineupPlanSummary;
  cacheVersion: string;
  log: string[];
};
```

Order: **MOVEs (sort by fromSlotId) → UPDATEs → INSERTs → DELETEs**

After each move:
- `dedupeAndRepoint` picks + missed
- update `live_band_test_config`
- delete source `bands` row
- update destination row with official fields from plan (attach `after` payload on `PlanMove` during build, or re-derive from plan updates for `toSlotId`)

Skip `deletes` where `blocked && !confirmDeletes`. If blocked deletes remain and `!confirmDeletes`, throw before any writes.

Post-condition: re-count bands if inserts/deletes (mirror `bands-sync.ts`).

`bumpCacheVersionForClient` — same SQL as `seed-shared.ts` `bumpCacheVersion`.

- [ ] **Step 4: Run tests — PASS**

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-remote-apply.ts src/__tests__/lineup-remote-apply.test.ts
rtk git commit -m "Phase 46: lineup remote apply module"
```

---

## Task 7: Edge Function `lineup-sync`

**Files:**
- Create: `supabase/functions/lineup-sync/index.ts`
- Create: `supabase/functions/lineup-sync/auth.ts`

- [ ] **Step 1: Implement `auth.ts`**

Extract godlike check from `supabase/functions/assign-badge/index.ts`:
- `requireGodlike(req): Promise<{ userId: string } | Response>`

- [ ] **Step 2: Implement `index.ts` handler**

CORS headers (copy `assign-badge`).

**`preview`:**
1. Auth godlike
2. `fetchOfficialSlots()` — import from `lineup-official-source.ts` (relative path into `src/lib/`)
3. Load DB: `select id, slot_id, name, stage, start_time, end_time, genre, image_url, category from bands`
4. Load pick counts per band_id (aggregate query or batch)
5. `buildLineupPlan(dbBands, official, ctx)`
6. `planToken = base64({ hash: hashLineupPlan(plan), exp: now+10min })` — sign with `LINEUP_PLAN_SECRET` env var (set in Supabase dashboard) using HMAC, or use hash-only token if secret setup deferred (hash + exp in JSON base64)
7. Return JSON per design spec

**`apply`:**
1. Auth godlike
2. Decode + verify `planToken` (not expired)
3. Re-fetch official + DB, rebuild plan
4. Compare `hashLineupPlan(plan)` to token — mismatch → `{ error: 'plan_stale' }` 409
5. Parse `confirmDeletes` from body
6. `applyLineupPlan(serviceClient, plan, { confirmDeletes })`
7. Return applied summary + `cacheVersion`

- [ ] **Step 3: Local smoke**

Run: `rtk npx supabase functions serve lineup-sync`

Invoke preview with godlike JWT (use existing session from app or curl with token).

Expected: JSON with `ok: true`, no DB mutation.

- [ ] **Step 4: Commit**

```bash
rtk git add supabase/functions/lineup-sync/
rtk git commit -m "Phase 46: lineup-sync Edge Function preview/apply"
```

- [ ] **Step 5: Deploy** (operator manual when ready)

```bash
rtk npx supabase functions deploy lineup-sync
```

Set secret: `LINEUP_PLAN_SECRET` in Supabase project settings.

---

## Task 8: `LineupSyncSection` UI (locked: Ops strip + light B)

**Design:** `docs/superpowers/specs/2026-07-07-godlike-remote-lineup-sync-design.md` § Godlike UI.

**Files:**
- Create: `src/components/profile/LineupSyncSection.tsx`
- Modify: `src/components/profile/GodlikeAdminPanel.tsx`
- Modify: `src/pages/ProfilePage.module.css` — add `.lineupSyncSection*` (amber godlike panel, mirror `.metalPlaceSection`)

- [ ] **Step 1: Add CSS tokens**

`.lineupSyncSection` — `border: 1px solid var(--role-godlike-muted)`; `background: var(--role-godlike-soft)`; padding `1rem`; `border-radius: var(--r-2)`.

`.lineupSyncChipRow` — flex wrap, gap `6px`, mono `11px`, uppercase.

`.lineupSyncReport` — mono, `max-height: 240px`, overflow auto, `background: var(--bg-elevated)`, `border-radius: var(--r-1)`.

`.lineupSyncRow_move` — `border-left: 3px solid var(--role-godlike)`.

`.lineupSyncRow_delete` — `border-left: 3px solid var(--btn-destructive)` or red token from `.resetSection`.

`.lineupSyncWarning` — amber banner (reuse metal-place warn pattern if exists, else `role-godlike-soft` block).

- [ ] **Step 2: Create component with state machine**

States: `idle | loading | in_sync | preview | applying | success | error`

Props: `t` from godlike admin i18n.

Local state:
- `previewResult` (full Edge response)
- `deleteConfirmText` string
- `detailsExpanded` boolean — default `false` when total changes > 3, else `true`
- `lastCheckedAt` → `localStorage` key `godlike_lineup_last_check`

**`handleCheck`:** guard online → invoke preview → `in_sync` if empty plan else `preview`.

**`handleApply`:** moves → warning visible; blocked deletes → require typed `DELETE`; invoke apply with `planToken`.

**Render order (Ops strip):**
1. Title + description
2. Last checked (if set)
3. Check button (`saveButton` style) / disabled offline hint
4. On preview: chip row → accordion toggle 「Review details」→ scroll report when expanded
5. Move warning banner if `summary.moves > 0`
6. DELETE input if `blockedDeletes.length > 0`
7. Apply button — disabled when applying, offline, or DELETE not confirmed when required
8. Success/error message strip (reuse `.resetMessage` / `.metalPlaceError` patterns)

- [ ] **Step 3: Mount in GodlikeAdminPanel**

**First** child inside Tools collapsible content, **before** `CacheResetSection`:

```tsx
<LineupSyncSection t={t} />
<CacheResetSection t={t} />
```

- [ ] **Step 3: Manual UI smoke**

Dev server → login as godlike → profile → Tools → Lineup Sync → Check (network on).

- [ ] **Step 4: Commit**

```bash
rtk git add src/components/profile/LineupSyncSection.tsx src/components/profile/GodlikeAdminPanel.tsx
rtk git commit -m "Phase 46: LineupSyncSection godlike UI"
```

---

## Task 9: i18n (4 locales)

**Files:**
- Modify: `src/i18n/GodlikeAdmin_br.json`
- Modify: `src/i18n/GodlikeAdmin_en.json`
- Modify: `src/i18n/GodlikeAdmin_es.json`
- Modify: `src/i18n/GodlikeAdmin_de.json`

- [ ] **Step 1: Add keys to `GodlikeAdmin_en.json`**

```json
"lineupSyncTitle": "Lineup sync",
"lineupSyncDescription": "Fetch Wacken's official running order, preview changes against production, then apply.",
"lineupSyncCheckButton": "Check official lineup",
"lineupSyncApplyButton": "Apply to production",
"lineupSyncChecking": "Fetching Wacken running order…",
"lineupSyncApplying": "Applying…",
"lineupSyncInSync": "Production matches the official running order.",
"lineupSyncOffline": "Network required to check the official lineup.",
"lineupSyncMoveWarning": "This plan moves picks between slots. Users who picked a relocated band will follow the move.",
"lineupSyncDeleteWarning": "This plan deletes slots with existing picks. Type DELETE to confirm.",
"lineupSyncDeletePlaceholder": "DELETE",
"lineupSyncSuccess": "Lineup updated. cache_version: {{version}}. Reload the app to see changes.",
"lineupSyncError": "Lineup sync failed.",
"lineupSyncStale": "The official feed changed since preview. Check again.",
"lineupSyncLastChecked": "Last checked: {{time}}",
"lineupSyncSummary": "{{updates}} updates · {{moves}} moves · {{inserts}} inserts · {{deletes}} deletes",
"lineupSyncReviewDetails": "Review details",
"lineupSyncHideDetails": "Hide details"
```

- [ ] **Step 2: Translate br, es, de** (Brazilian Portuguese, Spanish, German — match tone of existing godlike admin copy)

- [ ] **Step 3: Commit**

```bash
rtk git add src/i18n/GodlikeAdmin_*.json
rtk git commit -m "Phase 46: lineup sync godlike admin i18n"
```

---

## Task 10: Design system

**Files:**
- Modify: `public/vira-lata-ds.html`

- [ ] **Step 1: Update `#ds-manifest`**

Add component entry: `LineupSyncSection` → anchor `#ds-godlike-lineup-sync`

- [ ] **Step 2: Add section `#ds-godlike-lineup-sync`**

Document:
- Placement in Godlike Tools collapsible
- States: idle, preview (with sample report snippet), move warning, delete confirm
- Props: none (self-contained, `t` internal via godlike i18n)
- Safety: two-step preview→apply; typed DELETE for destructive deletes

- [ ] **Step 3: Commit**

```bash
rtk git add public/vira-lata-ds.html
rtk git commit -m "Phase 46: DS godlike lineup sync section"
```

---

## Task 11: Wiki and changelog

**Files:**
- Create: `docs/ai-wiki/flows/lineup-remote-sync.md`
- Modify: `docs/ai-wiki/lineup-sync.md`
- Modify: `docs/ai-wiki/index.md` (add flow link under flows)
- Modify: `docs/ai-wiki/changelog.md`

- [ ] **Step 1: Write `flows/lineup-remote-sync.md`** (8-section wiki template)

Sections: Purpose, Relevant Source Files, Flow (preview→apply), Safety rails, Post-festival reconcile (`lineup:check-official --complete` + `seed:bands:sync` dry-run), Testing, Cross-references, Open questions.

- [ ] **Step 2: Extend `lineup-sync.md`**

Add "Remote sync (Phase 46)" section linking to flow doc. Note git files may drift until laptop reconcile.

- [ ] **Step 3: Append `changelog.md`**

Under `## 2026-07-07` (or implementation date):

### Added
- Godlike remote lineup sync — Edge Function + LineupSyncSection

### Changed
- `lineup-sync.md` — remote operator path

### Architectural Notes
- Official JSON → DB direct on phone; `bands.ts`/`lineup.md` reconciled post-festival

- [ ] **Step 4: Commit**

```bash
rtk git add docs/ai-wiki/
rtk git commit -m "Phase 46: wiki lineup remote sync flow"
```

---

## Task 12: Verification and phase close

- [ ] **Step 1: Full test suite**

Run: `rtk npm run build`
Run: `rtk npm test`
Expected: all green

- [ ] **Step 2: Delegate reviews** (per CLAUDE.md subagents)

- `edge-function-reviewer` on `supabase/functions/lineup-sync/`
- `offline-sync-auditor` — confirm UI does not read bands from Supabase directly; only Edge Function writes
- `wiki-curator` — verify wiki/DS/changelog completeness

- [ ] **Step 3: Manual operator checklist** (staging or prod)

1. Preview only — verify report sane
2. If safe diff exists — apply on staging first
3. SQL: `SELECT count(*) FROM user_picks` before/after — unchanged unless move/delete expected
4. `SELECT value FROM app_config WHERE key='cache_version'` — changed after apply
5. Reload app — updated band visible on `/schedule`

- [ ] **Step 4: Phase close**

- Append Phase 46 entry to `docs/ai-wiki/phases-history.md`
- Reset `PHASES.md` to `## No active phased work` / `**Next phase:** 47`
- Single commit: `Phase 46: Godlike remote lineup sync`

---

## Plan self-review

| Spec requirement | Task |
|------------------|------|
| Godlike PWA surface | Task 8 |
| Scope B moves + picks | Tasks 3, 6 |
| preview / apply Edge Function | Task 7 |
| Plan token TTL + stale reject | Tasks 5, 7 |
| DELETE blocked + typed confirm | Tasks 4, 6, 8 |
| cache_version bump | Task 6 |
| Policy parity (HAR13, JUN*, images) | Tasks 1–4 |
| i18n 4 locales | Task 9 |
| DS | Task 10 |
| Wiki + changelog | Task 11 |
| PHASES.md | Task 0, 12 |
| Unit tests | Tasks 1–6 |
| Post-festival reconcile doc | Task 11 |
| No git writes from phone | Documented only ✓ |

No placeholders remain. Type names consistent across tasks.

---

## Execution handoff

**Plan saved to:** `docs/superpowers/plans/2026-07-07-godlike-remote-lineup-sync.md`

**Two execution options:**

1. **Subagent-Driven (recommended)** — fresh subagent per task, review between tasks
2. **Inline Execution** — execute in this session via `executing-plans`, batch with checkpoints

Which approach do you want?
