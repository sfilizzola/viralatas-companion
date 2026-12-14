# Announcement Lineup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Task 6 production React: also use `frontend-design` (locked visual is B2, not a blank canvas).

**Goal:** Every Festival has a **Lineup era** (not a Festival feature, not **Official running order**). Storage: `features.running_order` (`true` = **Schedule Lineup**, missing/false = **Announcement Lineup**). When Announcement Lineup, `/schedule` is the locked B2 planning grid (no stage/time); **Picks** stay on the same **Band** until laptop **name match** fills slots. Then godlike **Lineup era flip**.

**Architecture:** One `bands` row; `slot_id` / `stage` / `start_time` / `end_time` nullable. `hasRunningOrder(festival)` gates Lineup chrome. `isTimedBand` implements **trusted clock** (era + all four slot fields) — Announcement Lineup never trusts filled times. Godlike UPDATEs Active Festival `features` + `cache_version` (both directions). Others see the era after pack check **plus** catalog refresh. **Name match** only in laptop `seed:bands:sync` (not Remote lineup sync). Product language: `CONTEXT.md`.

**Tech Stack:** React + Vite PWA, TypeScript, Vitest, Supabase Postgres + RLS, existing i18n (`br`/`en`/`es`/`de`), IndexedDB via `useBands` / festival catalog.

**Spec:** `docs/superpowers/specs/2026-09-04-announcement-lineup-design.md` (gitignored)

**Visual:** **LOCKED B2 — crew billboard** (2026-09-04). Canonical: `docs/superpowers/prototypes/announcement-lineup/locked-b2.html`. Do **not** ship A/C/D or B1/B3.

**Phase:** **49 — current** (`PHASES.md`). Do **not** implement Phase 50 (`/now` planning UI) or Phase 51 (My Picks planning UI).

**Product copy:** User-facing strings say **vira-latas**, never “crew”. Prototype badge “Crew favorite” becomes i18n `heroBadge` (EN: `Vira-latas favorite`).

**Safety:** Do **not** run destructive `npm run seed:bands` / `festival:reset` against production.

**Shell:** Prefix every command with `rtk`.

---

## Grill locks (2026-09-04)

From `/grill-with-docs`. Canonical terms: `CONTEXT.md`. ADRs: `docs/adr/0002`–`0007`.

| Decision | Lock |
|----------|------|
| **Lineup era** | Every Festival: **Announcement Lineup** (named Bands) or **Schedule Lineup** (day, time, stage). Not a Festival feature. Not Wacken **Official running order**. |
| Storage | `features.running_order === true` → Schedule Lineup. Missing/false → Announcement Lineup. `hasRunningOrder` / `hasFestivalFeature` are implementation only. |
| **Trusted clock** | Follows era, not filled columns. Announcement Lineup: no live/next/conflict/map even if times are already in DB. |
| New vs existing | New catalog Festival → Announcement Lineup. Wacken 2026 + Summer Breeze 2026 → Schedule Lineup until a flip. |
| **Lineup era flip** | Godlike, **Active Festival**, online, **either direction**. Laptop script never flips. Offline → no write. |
| Visibility | Bump that Festival’s **Festival cache version**; reload pack **and** **Festival catalog**. Old era until then is OK. No `festivals` Realtime. |
| **Lineup wiki** | Human SoT for the seed. Schedule Lineup: omit incomplete acts (**not added**). Announcement: one normalized name per Festival (no app merge). Rumored days = wiki footnotes only; not on the Band. |
| **Leftover Band** | Live row not in the current wiki. Sync **reports**, **never auto-deletes**. Stays name-only (no trusted clock) on Lineup, Popular, and My Picks until hand-delete. |
| **Name match** | Laptop `seed:bands:sync` only. 1:1 normalized name (trim, collapse space, NFKC, case-fold) → UPDATE same Band. **Official-only slot** → INSERT, zero picks. **Ambiguous name cluster** → skip that name, apply rest, exit 1. |
| Remote | **Remote lineup sync** stays `slot_id` (Wacken). No phone name-match. |
| Phase 49 UI | `/schedule` B2 when Announcement Lineup. `/now` empty-safe (no fake live; no Phase 50 layout). Popular + My Picks still list **Picks** (empty-safe; no Phase 51 layout). |
| Schedule Lineup + leftovers | Timed Lineup as today **plus** leftover name-only rows still on `/schedule` (`showScheduleChrome={false}`). Layout of the leftover block is implementer choice (untimed bucket after the grid is fine). |

---

**Tech Stack:** React + Vite PWA, TypeScript, Vitest, Supabase Postgres + RLS, existing i18n (`br`/`en`/`es`/`de`), IndexedDB via `useBands` / festival catalog.

**Spec:** `docs/superpowers/specs/2026-09-04-announcement-lineup-design.md` (gitignored)

**Visual:** **LOCKED B2 — crew billboard** (2026-09-04). Canonical: `docs/superpowers/prototypes/announcement-lineup/locked-b2.html`. Do **not** ship A/C/D or B1/B3.

**Phase:** **49 — current** (`PHASES.md`). Do **not** implement Phase 50 (`/now` planning UI) or Phase 51 (My Picks planning UI).

**Product copy:** User-facing strings say **vira-latas**, never “crew”. Prototype badge “Crew favorite” becomes i18n `heroBadge` (EN: `Vira-latas favorite`).

**Safety:** Do **not** run destructive `npm run seed:bands` / `festival:reset` against production.

**Shell:** Prefix every command with `rtk`.

---

## File map

| File | Responsibility |
|------|----------------|
| Create: `supabase/migrations/20260904000000_announcement_lineup.sql` | Nullable slot columns; partial unique `(festival_id, slot_id)`; godlike `UPDATE (features, cache_version)` on `festivals`; merge `running_order: true` onto Wacken + Summer Breeze rows |
| Modify: `src/types/festival.ts` | `FestivalFeatureKey` += `'running_order'` |
| Modify: `src/types/index.ts` | `Band.slot_id/stage/start_time/end_time` → `string \| null` |
| Modify: `src/lib/supabase.types.ts` | `bands.Row/Insert` same nullability (`slot_id` belongs here too — types are already stale) |
| Modify: `src/lib/festivalFeatures.ts` | `hasRunningOrder` |
| Create: `src/services/timedBand.ts` | `normalizeBandName`, `isTimedBand`, `timedBands` |
| Create: `src/__tests__/timedBand.test.ts` | Hard-wall cases |
| Modify: `src/__tests__/festivalFeatures.test.ts` | `hasRunningOrder` missing key → false |
| Modify: `src/__tests__/multiFestivalMigration.invariants.test.ts` | Wacken key list includes `running_order` |
| Modify: `src/hooks/useBandConflicts.ts` | Overlaps only among `timedBands` |
| Modify: `src/services/livePreview.ts` | `findLivePlan` / `applyLiveBandTestOverride` ignore untimed |
| Modify: `src/services/stageRadar.ts` | Snapshot ignores untimed |
| Modify: `src/services/stageSchedule.ts` | Snapshot ignores untimed |
| Modify: `src/services/bandFilter.ts` | Do not call `bandDay` / `start_time.localeCompare` on null |
| Modify: `src/services/time.ts` | `isFestivalEnded` skips null `end_time` |
| Modify: `src/services/myWackenGrouping.ts` | Timed groups unchanged; untimed picks returned separately |
| Modify: `src/pages/PopularPage.tsx` | Tie-break name (not `start_time`) when untimed |
| Modify: `src/pages/MyPicksPage.tsx` | Still list untimed picks; omit timeline chrome on those rows |
| Modify: `src/components/BandCard.tsx`, `BandDetailModal.tsx` | Hide stage/time/conflict/ended/duck when `!isTimedBand` |
| Modify: `src/repositories/festivals.ts` | `setRunningOrder` |
| Modify: `src/repositories/bands.ts` | On cache mismatch: `syncCatalog()` then reload pack |
| Modify: `src/lib/db/festivals.ts` + `src/lib/db/events.ts` | Emit catalog-changed so Provider re-reads features |
| Modify: `src/components/festival/ActiveFestivalProvider.tsx` | Listen for catalog-changed |
| Create: `src/components/profile/RunningOrderSection.tsx` | Godlike Active Festival toggle (not `app_settings`) |
| Modify: `src/components/profile/GodlikeAdminPanel.tsx` | Mount the section |
| Create: `src/services/announcementMatch.ts` | Pure name-match planner |
| Create: `src/__tests__/announcementMatch.test.ts` | Hit / miss / leftover / ambiguous |
| Modify: `supabase/seed/bands-sync.ts` | Stop aborting on NULL `slot_id`; slot path + name-match; skip clusters; exit 1 |
| Create: `src/services/announcementLineup.ts` | Sort + hero split |
| Create: `src/__tests__/announcementLineup.test.ts` | Hero / no-hero / filter |
| Create: `src/components/AnnouncementPosterGrid.tsx` + `.module.css` | B2 grid |
| Modify: `src/pages/LineupPage.tsx` | Branch on `hasRunningOrder` |
| Modify: `src/components/BandFilters.tsx` | Announcement: search + genre only |
| Modify: `src/i18n/SchedulePage_{en,br,es,de}.json` | Banner, era, hero, sheet CTA |
| Modify: `src/i18n/GodlikeAdmin_{en,br,es,de}.json` | Toggle + hint + offline/error |
| Modify: `docs/ai-wiki/*` + `public/vira-lata-ds.html` | Contract + DS § Lineup announcement |
| Modify: `PHASES.md` | Acceptance wording = B2 (not “A–Z list”) |

**Do not modify in Phase 49:** `/now` layout (`RightNowPage`), My Picks planning layout, map layout, Wacken remote lineup (`src/lib/lineup-remote-plan.ts`, Edge Function), `seed:bands` destructive path.

---

## Visual design — LOCKED: B2 Crew billboard

**Locked 2026-09-04.** Implementers match `locked-b2.html`, not B1/B3.

| Rule | Spec |
|------|------|
| Layout | CSS Grid `1fr 1fr`, gap 8px |
| Hero | First item after sort if that row’s count ≥ 1: `grid-column: 1 / -1`, aspect **16/9**, Oswald name ~26px, badge `--signal-ok` mono 8px upper left |
| No hero | All counts 0 (or empty filter): no badge, all tiles 3:4 2-col, sort A–Z |
| Sort | Pick count desc, then name A–Z. Hero is index 0 of that list |
| Filter | Hero recomputed on the **filtered** set (search + genre) |
| Tile | Aspect 3:4; `image_url` cover (initials fallback); grit overlay opacity ≤ 0.08; no stage color |
| Stamp | Circle, count; filled `--accent` when current user picked |
| Tap tile | Sheet: name, genre, going list, pick CTA. **No** stage/time/conflict |
| Stamp tap | Toggles pick; does not require opening the sheet (`stopPropagation`) |
| Chrome | Header LINEUP + shown count + “no running order”; dashed banner; search; genre pills; BottomNav |

Tokens: `--bg #0a0a0a`, `--accent #c0392b`, `--signal-ok #16a085`, Oswald / IBM Plex / JetBrains Mono (already in `src/index.css`).

---

### Task 0: Gates (already done)

- [x] **Step 1:** Behavior spec written (`docs/superpowers/specs/2026-09-04-announcement-lineup-design.md`)
- [x] **Step 2:** `/huashu-design` prototypes in `docs/superpowers/prototypes/announcement-lineup/`
- [x] **Step 3:** User locked **B2** (2026-09-04)
- [x] **Step 4:** This plan. Schema/helpers (Tasks 1–5) may start immediately. **Task 6 must match `locked-b2.html`.**

No commit.

---

### Task 1: Schema + RLS

**Files:**
- Create: `supabase/migrations/20260904000000_announcement_lineup.sql`
- Delegate: `migration-validator` after the SQL is written (`.claude/agents/migration-validator.md`)

- [ ] **Step 1: Write the migration**

```sql
-- Phase 49: announcement lineup — slots optional until official running order.
-- Godlike may flip festivals.features.running_order (and bump cache_version) from the PWA.
-- Also unblocks existing bandsRepository.invalidateCacheForAllUsers() which already UPDATEs cache_version.

alter table public.bands
  alter column slot_id drop not null,
  alter column stage drop not null,
  alter column start_time drop not null,
  alter column end_time drop not null;

drop index if exists public.bands_festival_slot_id_uidx;

create unique index if not exists bands_festival_slot_id_uidx
  on public.bands (festival_id, slot_id)
  where slot_id is not null;

grant update (features, cache_version) on public.festivals to authenticated;

drop policy if exists festivals_update_godlike_features on public.festivals;
create policy festivals_update_godlike_features
  on public.festivals for update to authenticated
  using (
    exists (select 1 from public.users where id = auth.uid() and role = 'godlike')
  )
  with check (
    exists (select 1 from public.users where id = auth.uid() and role = 'godlike')
  );

-- Existing timed festivals stay on schedule Lineup. Missing key = announcement.
update public.festivals
set features = coalesce(features, '{}'::jsonb) || '{"running_order": true}'::jsonb
where slug in ('wacken-2026', 'summer-breeze-2026');
```

Column-level `GRANT UPDATE (features, cache_version)` is the lock so godlike cannot rewrite `name` / `slug`. If this Postgres rejects the column list, fall back to table UPDATE for godlike with the same `using`/`with check` and document the actual grant in wiki Task 7.

- [ ] **Step 2: Delegate migration-validator**

Confirm: RLS already enabled on `festivals`; this adds UPDATE only. Partial unique allows two `slot_id IS NULL` rows in one festival. Idempotent `DROP INDEX IF EXISTS` + `CREATE UNIQUE INDEX IF NOT EXISTS`. No Realtime on `festivals`.

- [ ] **Step 3: Commit**

```bash
rtk git add supabase/migrations/20260904000000_announcement_lineup.sql
rtk git commit -m "$(cat <<'EOF'
Phase 49: nullable band slots and godlike festival running_order flag.

EOF
)"
```

---

### Task 2: Types + `hasRunningOrder` + `isTimedBand` (TDD)

**Files:**
- Create: `src/__tests__/timedBand.test.ts`
- Modify: `src/__tests__/festivalFeatures.test.ts`
- Modify: `src/__tests__/multiFestivalMigration.invariants.test.ts`
- Modify: `src/types/festival.ts`, `src/types/index.ts`, `src/lib/supabase.types.ts`
- Modify: `src/lib/festivalFeatures.ts`
- Create: `src/services/timedBand.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/__tests__/timedBand.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import type { Band } from '../types';
import type { Festival } from '../types/festival';
import { hasRunningOrder } from '../lib/festivalFeatures';
import { isTimedBand, normalizeBandName, timedBands } from '../services/timedBand';

const festivalOn: Festival = {
  id: 'f1',
  slug: 'demo-fest-2027',
  name: 'Demo',
  timezone: 'Europe/Berlin',
  starts_at: '2026-01-01T00:00:00Z',
  ends_at: '2026-01-05T00:00:00Z',
  features: { running_order: true },
  cache_version: '1',
};

const festivalOff: Festival = { ...festivalOn, features: {} };

function band(overrides: Partial<Band> = {}): Band {
  return {
    id: 'b1',
    festival_id: 'f1',
    slot_id: 'MAI1',
    name: 'Gojira',
    stage: 'Main',
    start_time: '2026-07-29T18:00:00+02:00',
    end_time: '2026-07-29T19:00:00+02:00',
    image_url: null,
    genre: 'Death Metal',
    category: 'band',
    ...overrides,
  };
}

describe('hasRunningOrder', () => {
  it('is true only when features.running_order === true', () => {
    expect(hasRunningOrder(festivalOn)).toBe(true);
    expect(hasRunningOrder(festivalOff)).toBe(false);
    expect(hasRunningOrder({ ...festivalOn, features: { running_order: false } })).toBe(false);
    expect(hasRunningOrder(null)).toBe(false);
    expect(hasRunningOrder(undefined)).toBe(false);
  });
});

describe('isTimedBand', () => {
  it('is false when the flag is off even if all four slot fields are filled', () => {
    expect(isTimedBand(band(), festivalOff)).toBe(false);
  });

  it('is false when the flag is on but any slot field is missing', () => {
    expect(isTimedBand(band({ slot_id: null }), festivalOn)).toBe(false);
    expect(isTimedBand(band({ stage: null }), festivalOn)).toBe(false);
    expect(isTimedBand(band({ start_time: null }), festivalOn)).toBe(false);
    expect(isTimedBand(band({ end_time: null }), festivalOn)).toBe(false);
  });

  it('is true when the flag is on and all four fields are set', () => {
    expect(isTimedBand(band(), festivalOn)).toBe(true);
  });
});

describe('normalizeBandName', () => {
  it('NFKC, trims, collapses internal space, lowercases', () => {
    expect(normalizeBandName('  Göjira\u00a0  ')).toBe(normalizeBandName('göjira'));
    expect(normalizeBandName('Blind   Guardian')).toBe('blind guardian');
  });
});

describe('timedBands', () => {
  it('filters with isTimedBand', () => {
    const rows = [band({ id: 't' }), band({ id: 'u', start_time: null })];
    expect(timedBands(rows, festivalOn).map((b) => b.id)).toEqual(['t']);
    expect(timedBands(rows, festivalOff)).toEqual([]);
  });
});
```

In `src/__tests__/festivalFeatures.test.ts`, add to the `canShow*` describe (or a new describe):

```ts
import { hasRunningOrder } from '../lib/festivalFeatures';

it('hasRunningOrder follows running_order', () => {
  expect(hasRunningOrder(base)).toBe(false);
  expect(hasRunningOrder({ ...base, features: { ...base.features, running_order: true } })).toBe(true);
});
```

In `src/__tests__/multiFestivalMigration.invariants.test.ts`, add `running_order: true` to the Wacken features object and to the expected key list.

- [ ] **Step 2: Run tests — expect FAIL**

```bash
rtk npm test -- src/__tests__/timedBand.test.ts src/__tests__/festivalFeatures.test.ts src/__tests__/multiFestivalMigration.invariants.test.ts
```

Expected: FAIL — `hasRunningOrder` / `timedBand` not exported, `'running_order'` not in `FestivalFeatureKey`.

- [ ] **Step 3: Minimal implementation**

`src/types/festival.ts` — add `'running_order'` to `FestivalFeatureKey`.

`src/types/index.ts` — Band:

```ts
export type Band = {
  id: string;
  festival_id: string;
  slot_id: string | null;
  name: string;
  stage: string | null;
  start_time: string | null;
  end_time: string | null;
  image_url: string | null;
  genre: string | null;
  category: BandCategory | null;
};
```

`src/lib/supabase.types.ts` `bands.Row` / `Insert`: `slot_id: string | null` (add if missing), `stage` / `start_time` / `end_time` `string | null`.

`src/lib/festivalFeatures.ts` — after `canShowRemoteLineup`:

```ts
export function hasRunningOrder(f: Festival | null | undefined) {
  return hasFestivalFeature(f, 'running_order');
}
```

Create `src/services/timedBand.ts`:

```ts
import type { Band } from '../types';
import type { Festival } from '../types/festival';
import { hasRunningOrder } from '../lib/festivalFeatures';

export function normalizeBandName(name: string): string {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isTimedBand(band: Band, festival: Festival | null | undefined): boolean {
  return (
    hasRunningOrder(festival) &&
    Boolean(band.slot_id) &&
    Boolean(band.stage) &&
    Boolean(band.start_time) &&
    Boolean(band.end_time)
  );
}

export function timedBands(bands: Band[], festival: Festival | null | undefined): Band[] {
  return bands.filter((band) => isTimedBand(band, festival));
}
```

- [ ] **Step 4: Run tests — expect PASS**

```bash
rtk npm test -- src/__tests__/timedBand.test.ts src/__tests__/festivalFeatures.test.ts src/__tests__/multiFestivalMigration.invariants.test.ts
```

Expected: PASS. `rtk npm run build` / `rtk tsc` will FAIL until Task 3 — that is intended. Do not “fix” by asserting non-null on every `start_time`.

- [ ] **Step 5: Commit**

```bash
rtk git add src/types/festival.ts src/types/index.ts src/lib/supabase.types.ts src/lib/festivalFeatures.ts src/services/timedBand.ts src/__tests__/timedBand.test.ts src/__tests__/festivalFeatures.test.ts src/__tests__/multiFestivalMigration.invariants.test.ts
rtk git commit -m "$(cat <<'EOF'
Phase 49: hasRunningOrder and isTimedBand hard wall.

EOF
)"
```

---

### Task 3: Empty-safe clock / stage consumers (TDD)

**Rule:** `bandDay` / `formatTime` / `start_time.localeCompare` stay string-based. Callers pass **only** `timedBands(...)` or branch on `isTimedBand`. Do not redesign `/now`, map, or My Picks.

**Files (gate with `timedBands` / `isTimedBand`; pass Active Festival from `useActiveFestival()` — never read Supabase from UI):**

| Consumer | Change |
|----------|--------|
| `src/hooks/useBandConflicts.ts` | Skip bands that fail `isTimedBand` (add `festival` arg) **or** document that callers must pre-filter. Prefer changing the signature to `computeBandOverlaps(bands, festival)` and filter inside. |
| `src/services/livePreview.ts` | `applyLiveBandTestOverride`: if original is untimed, return `bands` unchanged. `findLivePlan`: only consider timed rows. |
| `src/services/stageRadar.ts` | `buildStageRadarSnapshot(..., festival)` — use `timedBands` |
| `src/services/stageSchedule.ts` | same |
| `src/services/minimapPlacement.ts` / map pages | only place timed bands (filter at the map data hook) |
| `src/services/bandFilter.ts` | If `!band.start_time`, skip day/upcoming/time-sort branches; treat as passing those filters. Stage filter: skip if `stage` null. |
| `src/services/time.ts` `isFestivalEnded` | Ignore rows with null `end_time`. If none remain, return `false`. |
| `src/services/myWackenGrouping.ts` | Add `splitPicksForMyPicks(bands, pickedIds, festival)` → `{ timed, untimed }`. `groupMyWackenByDay` only receives `timed`. |
| `src/pages/PopularPage.tsx` | Sort: count desc, then `name`. Never `start_time.localeCompare` on untimed. Pass `showScheduleChrome={isTimedBand(band, festival)}` into BandCard. |
| `src/pages/MyPicksPage.tsx` | Render `untimed` as a flat list without day headers / conflicts / times. Timed path unchanged. |
| `src/pages/LineupPage.tsx` | Live/ended checks only if `isTimedBand`. (Announcement chrome is Task 6; this step only stops throws when flag still on.) |
| `src/components/BandCard.tsx` | New prop `showScheduleChrome` default `true`. When false: no stage color stripe from `stage`, no `formatTime`, no conflict chip, no day label, no duck. |
| `src/components/BandDetailModal.tsx` | Same gate: hide stage, time window, conflicts, ended/missed, duck. Keep pick + who is going. |
| `src/pages/RightNowPage.tsx` | Pass `timedBands(bands, festival)` into live/radar helpers. **Do not** add a planning layout. |
| `src/__tests__/useBandConflicts.test.ts` | Untimed + overlapping ISO strings + flag off → empty map |
| `src/__tests__/livePreview.test.ts` | Flag off + current window → `empty` |
| `src/__tests__/stageRadar.test.ts` | Untimed band does not create a stage tile |
| `src/__tests__/myWackenGrouping.test.ts` | Untimed pick not in day groups |
| `src/__tests__/time.test.ts` | All-null `end_time` → festival not ended |
| `src/__tests__/bandTime.test.ts` | Leave as-is (still uses filled `start_time`) |

- [ ] **Step 1: Write failing tests first** (conflicts + livePreview + grouping + isFestivalEnded). Example for conflicts:

```ts
it('ignores untimed bands even when ISO times would overlap', () => {
  const a = band('a', 'Faster', '2026-07-29T18:00:00Z', '2026-07-29T19:00:00Z');
  const b = band('b', 'Harder', '2026-07-29T18:30:00Z', '2026-07-29T19:30:00Z');
  const festivalOff = { /* features: {} */ } as Festival;
  expect(computeBandOverlaps([a, b], festivalOff).size).toBe(0);
});
```

Update `computeBandOverlaps` signature in the test import. Existing overlap tests pass a festival with `running_order: true`.

- [ ] **Step 2: Run the new tests — expect FAIL**

```bash
rtk npm test -- src/__tests__/useBandConflicts.test.ts src/__tests__/livePreview.test.ts src/__tests__/myWackenGrouping.test.ts src/__tests__/time.test.ts
```

- [ ] **Step 3: Implement gates**

`computeBandOverlaps(bands, festival)`:

```ts
export function computeBandOverlaps(
  bands: Band[],
  festival?: Festival | null,
): Map<string, OverlapEntry[]> {
  const usable = festival === undefined ? bands : timedBands(bands, festival);
  // ... existing loop on `usable`, using start_time! which is defined for timed rows
}
```

Keep a one-arg overload only if tests/call sites are many: **do not**. Update every call site (`ConflictSection`, `festivalWrap`, `PopularPage`, `MyPicksPage`, `useBandConflicts` hook) to pass `festival` from `useActiveFestival()`. For `festivalWrap` / badge wrap, pass the Active Festival (wrap already has festival context) or `timedBands` before calling.

`isFestivalEnded`:

```ts
const dated = nonCeremony.filter((band) => Boolean(band.end_time));
if (dated.length === 0) return false;
```

`groupMyWackenByDay`: add assert or filter at the start:

```ts
for (const band of bands) {
  if (!band.start_time || !band.end_time) continue;
  // existing day bucket
}
```

`splitPicksForMyPicks` in `myWackenGrouping.ts`:

```ts
export function splitPicksForMyPicks(
  bands: Band[],
  pickedIds: ReadonlySet<string>,
  festival: Festival | null | undefined,
): { timed: Band[]; untimed: Band[] } {
  const picked = bands.filter((b) => pickedIds.has(b.id));
  return {
    timed: picked.filter((b) => isTimedBand(b, festival)),
    untimed: picked.filter((b) => !isTimedBand(b, festival)),
  };
}
```

My Picks: `groupMyWackenByDay(split.timed, ...)` and a simple list for `split.untimed` using `BandCard` with `showScheduleChrome={false}`. Sort untimed A–Z by name.

Popular sort:

```ts
.sort((a, b) => {
  const countDelta = (pickCounts[b.id] ?? 0) - (pickCounts[a.id] ?? 0);
  if (countDelta !== 0) return countDelta;
  return a.name.localeCompare(b.name);
})
```

BandCard: wrap the stage chip / `CardWhen` / conflict / day label / ranked stage+time in `showScheduleChrome`. Stripe color: when false, use `var(--accent)` or `--border`, never `stageColorVar(band.stage)` on null.

- [ ] **Step 4: Typecheck + tests — expect PASS**

```bash
rtk npx tsc --noEmit
rtk npm test
```

Expected: PASS. If `tsc` still errors, fix remaining `start_time` uses the same way (filter or `isTimedBand`). Do not use `start_time!`.

- [ ] **Step 5: Commit**

```bash
rtk git add src/hooks/useBandConflicts.ts src/services/livePreview.ts src/services/stageRadar.ts src/services/stageSchedule.ts src/services/bandFilter.ts src/services/time.ts src/services/myWackenGrouping.ts src/pages/PopularPage.tsx src/pages/MyPicksPage.tsx src/pages/LineupPage.tsx src/pages/RightNowPage.tsx src/components/BandCard.tsx src/components/BandDetailModal.tsx src/__tests__/useBandConflicts.test.ts src/__tests__/livePreview.test.ts src/__tests__/stageRadar.test.ts src/__tests__/myWackenGrouping.test.ts src/__tests__/time.test.ts
rtk git commit -m "$(cat <<'EOF'
Phase 49: empty-safe untimed bands on live, conflict, and pick lists.

EOF
)"
```

If map files were touched, include them. Delegate `offline-sync-auditor` only if IDB write shape changed (it should not — null fields already persist).

---

### Task 4: Godlike `running_order` toggle + catalog refresh

**Why catalog refresh:** `checkAndApplyCacheVersion` reloads the **pack** (bands, picks, …) but **not** `festival_catalog`. `ActiveFestivalProvider` only hydrates catalog on mount / join / switch. Without this task, crew would reload bands and still see the old Lineup era.

**Files:**
- Modify: `src/lib/db/events.ts` — add `FESTIVAL_CATALOG_CHANGED_EVENT = 'viralatas:festival-catalog-changed'`
- Modify: `src/lib/db/festivals.ts` `saveFestivalCatalog` — dispatch that event (window, same pattern as `saveBands`)
- Modify: `src/components/festival/ActiveFestivalProvider.tsx` — listen; `loadFestivalCatalog()` into state (keep memberships/active id)
- Modify: `src/repositories/festivals.ts` — `setRunningOrder`
- Modify: `src/repositories/bands.ts` — on version mismatch, `syncCatalog()` then pack reload
- Modify: `src/__tests__/festivalsRepository.test.ts`, `src/__tests__/bandsRepository.test.ts`
- Create: `src/components/profile/RunningOrderSection.tsx`
- Modify: `src/components/profile/GodlikeAdminPanel.tsx`
- Modify: four `GodlikeAdmin_*.json`

- [ ] **Step 1: Failing repository tests**

`setRunningOrder`:

```ts
it('merges running_order, bumps cache_version, saves catalog', async () => {
  // mock festivals.update → { data: { ...FESTIVAL, features: { ...FESTIVAL.features, running_order: true }, cache_version: expect.any(String) }, error: null }
  await festivalsRepository.setRunningOrder(FESTIVAL_ID, true);
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({
      features: expect.objectContaining({ running_order: true }),
      cache_version: expect.any(String),
    }),
  );
  expect(mocks.mockSaveFestivalCatalog).toHaveBeenCalled();
});

it('rejects when navigator.onLine is false', async () => {
  Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
  await expect(festivalsRepository.setRunningOrder(FESTIVAL_ID, true)).rejects.toThrow(/offline/i);
});
```

`checkAndApplyCacheVersion` mismatch test: expect `festivalsRepository.syncCatalog` to have been called **before** `loadActivePack`.

- [ ] **Step 2: Run — expect FAIL**

```bash
rtk npm test -- src/__tests__/festivalsRepository.test.ts src/__tests__/bandsRepository.test.ts
```

- [ ] **Step 3: Implement**

`saveFestivalCatalog` — after `put`, dispatch `FESTIVAL_CATALOG_CHANGED_EVENT`.

Provider:

```ts
useEffect(() => {
  const onCatalog = () => {
    void loadFestivalCatalog().then(setCatalog);
  };
  window.addEventListener(FESTIVAL_CATALOG_CHANGED_EVENT, onCatalog);
  return () => window.removeEventListener(FESTIVAL_CATALOG_CHANGED_EVENT, onCatalog);
}, []);
```

`setRunningOrder` in `festivals.ts`:

```ts
async function setRunningOrder(festivalId: string, enabled: boolean): Promise<Festival> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('offline');
  }
  const catalog = await syncCatalog();
  const current = catalog.find((f) => f.id === festivalId);
  if (!current) throw new Error('Festival not in catalog');
  const cache_version = new Date().toISOString();
  const features = { ...current.features, running_order: enabled };
  const { data, error } = await supabase
    .from('festivals')
    .update({ features, cache_version })
    .eq('id', festivalId)
    .select('*')
    .single();
  if (error) throw error;
  const updated = asFestival(data as Record<string, unknown>);
  const next = catalog.map((f) => (f.id === festivalId ? updated : f));
  await saveFestivalCatalog(next);
  await setActiveFestivalCacheVersion(cache_version);
  return updated;
}
```

Export it on `festivalsRepository`. Merge **full** `features` so map/duck/camp are not wiped.

`checkAndApplyCacheVersion` mismatch branch: `await festivalsRepository.syncCatalog()` then existing `clearActiveFestivalPack` + `loadActivePack`. Avoid a static import cycle (`bands` → `festivals` → `bands`): keep the existing dynamic `import('./festivals')` and call `syncCatalog` from that module.

`RunningOrderSection.tsx` — copy `FlagRow` layout from `FeatureFlagsSection` (`styles.ffRow`, `ffPill`). Label interpolates Active Festival **name**. Offline → `t('runningOrderNeedSignal')` (same idea as `needSignalToSwitch`). Error → `t('runningOrderError')`, do not flip local state. Mount **unconditionally** in godlike tools (not inside the duck FeatureFlagsSection), after `CacheResetSection`.

i18n (`GodlikeAdmin_en.json` and the other three locales):

```json
"runningOrderToggle": "Running order — {festival}",
"runningOrderHint": "On: Schedule Lineup (stages and times). Off: Announcement Lineup (names only). Either direction. Vira-latas reload after cache bump.",
"runningOrderNeedSignal": "Need signal to change running order",
"runningOrderError": "Update failed. Try again."
```

br: `"Running order — {festival}"` / `"Ligado: Lineup com palcos e horários. Desligado: Lineup de anúncio (só nomes). Os vira-latas recarregam depois do cache."`  
es / de: equivalent, keep the `{festival}` placeholder.

- [ ] **Step 4: Tests PASS**

```bash
rtk npm test -- src/__tests__/festivalsRepository.test.ts src/__tests__/bandsRepository.test.ts
```

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/db/events.ts src/lib/db/festivals.ts src/components/festival/ActiveFestivalProvider.tsx src/repositories/festivals.ts src/repositories/bands.ts src/components/profile/RunningOrderSection.tsx src/components/profile/GodlikeAdminPanel.tsx src/i18n/GodlikeAdmin_en.json src/i18n/GodlikeAdmin_br.json src/i18n/GodlikeAdmin_es.json src/i18n/GodlikeAdmin_de.json src/__tests__/festivalsRepository.test.ts src/__tests__/bandsRepository.test.ts
rtk git commit -m "$(cat <<'EOF'
Phase 49: godlike running_order toggle and catalog refresh on pack bump.

EOF
)"
```

Manual later: godlike online toggle; second device sees new era after cache check. Offline toggle: no write.

---

### Task 5: `seed:bands:sync` name-match (TDD)

**Do not** change Wacken remote lineup. This is laptop `npm run seed:bands:sync` only.

**Files:**
- Create: `src/services/announcementMatch.ts`
- Create: `src/__tests__/announcementMatch.test.ts`
- Modify: `supabase/seed/bands-sync.ts`

Today `loadDbRows` **aborts** if any `slot_id` is null. Remove that abort. Keep slot_id matching for rows that already have a slot. Name-match only the leftover announced rows against leftover official seed slots.

- [ ] **Step 1: Failing tests**

```ts
import { describe, it, expect } from 'vitest';
import { planNameMatches } from '../services/announcementMatch';

const announced = (id: string, name: string) => ({ id, name });
const official = (slot_id: string, name: string) => ({ slot_id, name });

describe('planNameMatches', () => {
  it('one announced ↔ one official: UPDATE keeping id', () => {
    const plan = planNameMatches({
      announced: [announced('U', 'Gojira')],
      official: [official('FAS1', 'Gojira')],
    });
    expect(plan.updates).toEqual([{ dbId: 'U', slot_id: 'FAS1' }]);
    expect(plan.inserts).toEqual([]);
    expect(plan.leftovers).toEqual([]);
    expect(plan.skippedClusters).toEqual([]);
  });

  it('matches after NFKC / case / space normalize', () => {
    const plan = planNameMatches({
      announced: [announced('U', '  GOJIRA  ')],
      official: [official('FAS1', 'gojira')],
    });
    expect(plan.updates[0]?.dbId).toBe('U');
  });

  it('official with no announced name: INSERT', () => {
    const plan = planNameMatches({
      announced: [],
      official: [official('FAS1', 'Gojira')],
    });
    expect(plan.inserts).toEqual([{ slot_id: 'FAS1' }]);
  });

  it('announced with no official slot: leftover, not delete', () => {
    const plan = planNameMatches({
      announced: [announced('U', 'Local Hero')],
      official: [],
    });
    expect(plan.leftovers).toEqual([{ dbId: 'U' }]);
    expect(plan.updates).toEqual([]);
  });

  it('two official one name: skip cluster, no update/insert for that name', () => {
    const plan = planNameMatches({
      announced: [announced('U', 'Gojira')],
      official: [official('FAS1', 'Gojira'), official('FAS2', 'Gojira')],
    });
    expect(plan.updates).toEqual([]);
    expect(plan.inserts).toEqual([]);
    expect(plan.skippedClusters[0]?.nameKey).toBe('gojira');
    expect(plan.skippedClusters[0]?.officialSlotIds).toEqual(['FAS1', 'FAS2']);
  });

  it('two announced one name: skip', () => {
    const plan = planNameMatches({
      announced: [announced('U1', 'Gojira'), announced('U2', 'Gojira')],
      official: [official('FAS1', 'Gojira')],
    });
    expect(plan.updates).toEqual([]);
    expect(plan.skippedClusters.length).toBe(1);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

```bash
rtk npm test -- src/__tests__/announcementMatch.test.ts
```

- [ ] **Step 3: Implement `planNameMatches`**

```ts
import { normalizeBandName } from './timedBand';

export type NameMatchAnnounced = { id: string; name: string };
export type NameMatchOfficial = { slot_id: string; name: string };

export type NameMatchPlan = {
  updates: { dbId: string; slot_id: string }[];
  inserts: { slot_id: string }[];
  leftovers: { dbId: string }[];
  skippedClusters: {
    nameKey: string;
    announcedIds: string[];
    officialSlotIds: string[];
  }[];
};

export function planNameMatches(input: {
  announced: NameMatchAnnounced[];
  official: NameMatchOfficial[];
}): NameMatchPlan {
  const announcedByKey = new Map<string, NameMatchAnnounced[]>();
  for (const row of input.announced) {
    const key = normalizeBandName(row.name);
    announcedByKey.set(key, [...(announcedByKey.get(key) ?? []), row]);
  }
  const officialByKey = new Map<string, NameMatchOfficial[]>();
  for (const row of input.official) {
    const key = normalizeBandName(row.name);
    officialByKey.set(key, [...(officialByKey.get(key) ?? []), row]);
  }
  const keys = new Set([...announcedByKey.keys(), ...officialByKey.keys()]);
  const updates: NameMatchPlan['updates'] = [];
  const inserts: NameMatchPlan['inserts'] = [];
  const leftovers: NameMatchPlan['leftovers'] = [];
  const skippedClusters: NameMatchPlan['skippedClusters'] = [];

  for (const nameKey of keys) {
    const announced = announcedByKey.get(nameKey) ?? [];
    const official = officialByKey.get(nameKey) ?? [];
    if (announced.length === 1 && official.length === 1) {
      updates.push({ dbId: announced[0].id, slot_id: official[0].slot_id });
      continue;
    }
    if (announced.length === 0 && official.length > 0) {
      inserts.push(...official.map((row) => ({ slot_id: row.slot_id })));
      continue;
    }
    if (official.length === 0 && announced.length > 0) {
      leftovers.push(...announced.map((row) => ({ dbId: row.id })));
      continue;
    }
    skippedClusters.push({
      nameKey,
      announcedIds: announced.map((row) => row.id),
      officialSlotIds: official.map((row) => row.slot_id),
    });
  }

  return { updates, inserts, leftovers, skippedClusters };
}
```

Wire `bands-sync.ts`:

1. `loadDbRows` returns `DbRow[]` (no abort on null `slot_id`).
2. `dbBySlot = Map` of rows with `slot_id`.
3. Existing `buildPlan` against `dbBySlot` for seed rows whose `slot_id` is already in DB (UPDATE/DELETE **timed** rows only). **Never delete** `slot_id === null` rows in the DELETE bucket (**leftover Bands** — report only).
4. `unmatchedSeed = seed rows whose slot_id not in dbBySlot`.
5. `announced = db rows with !slot_id`.
6. `namePlan = planNameMatches({ announced, official: unmatchedSeed })`.
7. For each `namePlan.updates`: find the official seed row by `slot_id`, `fieldDiff` **plus** always set `slot_id` on the patch (`SYNC_FIELDS` does not include `slot_id` today — add it to the name-match patch explicitly: `{ slot_id, ...field diffs }`). `dbId` is the announced id.
8. `namePlan.inserts` → existing INSERT bucket (full `BandSeed` row) (**official-only slots**).
9. Print **leftovers** (do not delete) and skipped clusters. After apply (or dry-run), if `skippedClusters.length > 0`, `process.exit(1)` even when other changes applied. Leftovers do **not** force exit 1 by themselves — they are the report.
10. Wacken path: all DB rows have `slot_id` → `announced` empty → `planNameMatches` unused; behavior identical to today. **No name-match in Remote lineup sync.**

- [ ] **Step 4: Unit tests PASS; dry-run Wacken still slot-only**

```bash
rtk npm test -- src/__tests__/announcementMatch.test.ts
rtk npm run seed:bands:sync -- --festival wacken-2026
```

Expected: tests PASS. Dry-run does not abort on null (Wacken has none). Do **not** `--apply` on production as part of this task.

- [ ] **Step 5: Commit**

```bash
rtk git add src/services/announcementMatch.ts src/__tests__/announcementMatch.test.ts supabase/seed/bands-sync.ts
rtk git commit -m "$(cat <<'EOF'
Phase 49: name-match lineup sync keeps announced band ids.

EOF
)"
```

---

### Task 6: Lineup B2 (after lock — this is the lock)

**Use `frontend-design`.** Source of truth: `docs/superpowers/prototypes/announcement-lineup/locked-b2.html`. **Announcement Lineup:** B2 grid. **Schedule Lineup:** today’s timed `LineupPage` **plus leftover Bands** still listed name-only (`showScheduleChrome={false}`). Do not hide leftovers from `/schedule`.

**Files:**
- Create: `src/services/announcementLineup.ts`
- Create: `src/__tests__/announcementLineup.test.ts`
- Create: `src/components/AnnouncementPosterGrid.tsx`
- Create: `src/components/AnnouncementPosterGrid.module.css`
- Modify: `src/pages/LineupPage.tsx`
- Modify: `src/components/BandFilters.tsx` — `mode?: 'schedule' | 'announcement'`
- Modify: `src/components/BandDetailModal.tsx` / host — announcement sheet uses `showScheduleChrome={false}`
- Modify: `src/i18n/SchedulePage_{en,br,es,de}.json`
- Modify: `public/vira-lata-ds.html` + `#ds-manifest`

- [ ] **Step 1: Failing sort/hero tests**

```ts
import { describe, it, expect } from 'vitest';
import { sortAnnouncementBands, splitAnnouncementHero } from '../services/announcementLineup';
import type { Band } from '../types';

const b = (id: string, name: string): Band => ({
  id,
  festival_id: 'f',
  slot_id: null,
  name,
  stage: null,
  start_time: null,
  end_time: null,
  image_url: null,
  genre: 'Death Metal',
  category: 'band',
});

describe('sortAnnouncementBands', () => {
  it('sorts count desc then name', () => {
    const rows = [b('2', 'Zed'), b('1', 'Amy'), b('3', 'Bob')];
    const counts = { '1': 2, '2': 5, '3': 5 };
    expect(sortAnnouncementBands(rows, counts).map((x) => x.id)).toEqual(['3', '2', '1']);
  });
});

describe('splitAnnouncementHero', () => {
  it('promotes index 0 when its count >= 1', () => {
    const sorted = [b('g', 'Gojira'), b('s', 'Sabaton')];
    const { hero, rest } = splitAnnouncementHero(sorted, { g: 14, s: 12 });
    expect(hero?.id).toBe('g');
    expect(rest.map((x) => x.id)).toEqual(['s']);
  });

  it('has no hero when every count is 0', () => {
    const sorted = [b('a', 'Amy'), b('z', 'Zed')];
    const { hero, rest } = splitAnnouncementHero(sorted, {});
    expect(hero).toBeNull();
    expect(rest.map((x) => x.id)).toEqual(['a', 'z']);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

```bash
rtk npm test -- src/__tests__/announcementLineup.test.ts
```

- [ ] **Step 3: Implement helper + React**

```ts
// src/services/announcementLineup.ts
import type { Band } from '../types';

export function sortAnnouncementBands(
  bands: Band[],
  pickCounts: Record<string, number>,
): Band[] {
  return [...bands].sort((a, b) => {
    const delta = (pickCounts[b.id] ?? 0) - (pickCounts[a.id] ?? 0);
    if (delta !== 0) return delta;
    return a.name.localeCompare(b.name);
  });
}

export function splitAnnouncementHero(
  sorted: Band[],
  pickCounts: Record<string, number>,
): { hero: Band | null; rest: Band[] } {
  const first = sorted[0];
  if (!first || (pickCounts[first.id] ?? 0) < 1) {
    return { hero: null, rest: sorted };
  }
  return { hero: first, rest: sorted.slice(1) };
}
```

`LineupPage` when `!hasRunningOrder(festival)`:

- Do **not** restore `#day-N` (skip the existing hash effect).
- Do **not** apply stored day/stage/hour/upcoming/sort; keep `query` + `genre` only (`EMPTY_FILTERS` with those two).
- Header: `t('title')` + `t('headerBands', { count: filtered.length })` + `t('eraNoRunningOrder')`. No `headerStages`.
- Banner: `t('announcementBanner')`.
- `BandFilters` `mode="announcement"`: search + genre pills only (existing 13-genre helper). Hide day tabs, stage, upcoming, sort, vira-lata picker.
- Filter: name query + genre; then `sortAnnouncementBands` → `splitAnnouncementHero` on **filtered** counts.
- `AnnouncementPosterGrid`: 2-col, gap 8px; hero `aspect-ratio 16/9` + `grid-column: 1 / -1` + `t('heroBadge')`; tiles `3/4`; cover `image_url` or 2-letter initials from `name`; grit overlay; stamp button `stopPropagation` → `togglePick`; article click → existing `useBandDetailModal` / sheet with `showScheduleChrome={false}`.
- Offline: same `useBands` / queued picks as today.
- `isLive` / duck: false in this branch.

SchedulePage i18n (all four locales):

```json
"eraNoRunningOrder": "no running order",
"announcementBanner": "Official times not published · mark who you want",
"heroBadge": "Vira-latas favorite"
```

br: `"sem running order"` / `"Horários oficiais ainda não saíram · marca quem você quer"` / `"Favorito dos vira-latas"`.

Flag **on** (**Schedule Lineup**): existing timed list + `BandFilters` schedule mode. **Leftover Bands** still on this page: name-only cards/modals (`showScheduleChrome={isTimedBand(band, festival)}`). Do not filter them out of `/schedule`. Untimed bucket after the day/stage grid is an acceptable layout.

DS: add a subsection under page layouts (manifest `layouts`) documenting announcement Lineup (B2 grid, hero, stamp). Bump `#ds-manifest` version comment if the file uses one; register component `AnnouncementPosterGrid` → that section. Do not add exploration HTML under `public/`.

- [ ] **Step 4: Tests + browser**

```bash
rtk npm test -- src/__tests__/announcementLineup.test.ts
rtk npm run build
```

Browser (dev server): `/schedule` with `running_order` off — hero, stamp pick, sheet without times, search/genre, no day tabs. Flag on — today’s Lineup. Offline after first load — grid still from IDB. Empty filter / all counts 0 — no hero, A–Z.

- [ ] **Step 5: Commit**

```bash
rtk git add src/services/announcementLineup.ts src/__tests__/announcementLineup.test.ts src/components/AnnouncementPosterGrid.tsx src/components/AnnouncementPosterGrid.module.css src/pages/LineupPage.tsx src/components/BandFilters.tsx src/components/BandDetailModal.tsx src/i18n/SchedulePage_en.json src/i18n/SchedulePage_br.json src/i18n/SchedulePage_es.json src/i18n/SchedulePage_de.json public/vira-lata-ds.html
rtk git commit -m "$(cat <<'EOF'
Phase 49: announcement Lineup B2 crew billboard.

EOF
)"
```

---

### Task 7: Seeds, wiki, PHASES, curator

- [ ] **Step 1: Seed / ops docs**

Wacken + SB `running_order: true` already merged in Task 1 SQL. Also:

- `docs/ai-wiki/add-festival-ops.md`: **Lineup era** is not a Festival feature; storage key `running_order` (on = Schedule Lineup; off/missing = Announcement Lineup). New festivals default off (`{}` is enough). Example Wacken pack JSON includes `"running_order":true`. Replace “no client INSERT/UPDATE/DELETE” with: SELECT all authenticated; **godlike UPDATE `features` + `cache_version` only** (Phase 49, either direction); still no client INSERT/DELETE.
- `supabase/seed/festivals.ts` header comment: festivals now have a narrow godlike UPDATE.
- `demo-fest-2027` stays **without** `running_order` (Announcement Lineup wall even though DEM slots exist — useful QA for **trusted clock**).
- Wiki contract for announced `docs/ai-wiki/festivals/<slug>/lineup.md`:

```markdown
# <Festival> — Announced lineup

Flat list until **Schedule Lineup**. Do not invent `slot_id` / stages / times.
One normalized name per Festival.

| Name | Genre | Status | Image |
|------|-------|--------|-------|
| Gojira | Death Metal | CONFIRMED | https://… |

Rumored days: footnotes only — **not seeded**.
```

After official times: rewrite the same file as day × stage tables (Wacken/SB shape), then `seed:bands:sync` dry-run → `--apply` → godlike **Lineup era flip** to Schedule Lineup. Sync reports **leftover Bands**; never auto-deletes.

- [ ] **Step 2: Wiki pages**

| Page | Update |
|------|--------|
| `docs/ai-wiki/domain-model.md` | `FestivalFeatureKey` += `running_order`. Band slot fields nullable. Invariant: `(festival_id, slot_id)` unique **where slot_id not null**. Features list + hard wall. Godlike catalog UPDATE exception. |
| `docs/ai-wiki/supabase-schema.md` | bands nullability; partial unique index; `festivals_update_godlike_features`; Wacken/SB seed `running_order: true`. Last-updated date 2026-09-04. |
| `docs/ai-wiki/routes.md` | `/schedule`: announcement vs schedule Lineup via `hasRunningOrder`. |
| `docs/ai-wiki/lineup-sync.md` | Name-match path, skip ambiguous, exit 1, never delete leftover announced, Wacken remote still slot_id. |
| `docs/ai-wiki/architecture.md` | One-liner: Lineup chrome from **Lineup era**, not from empty columns. **Trusted clock**. |
| `docs/ai-wiki/changelog.md` | Dated 2026-09-04 Added/Changed/Architectural Notes |
| `docs/ai-wiki/lineup-sync.md` | Name-match laptop-only; leftover report never delete; skip cluster exit 1; official-only INSERT; Wacken remote still slot_id. |
| `CONTEXT.md` | Already grilled — keep in sync if ship copy drifts. |
| `PHASES.md` | Acceptance = B2 + grill locks (leftovers on Lineup, two-way flip, catalog+pack). |

Changelog shape:

```markdown
## 2026-09-04

### Added
- **Phase 49 — Announcement Lineup** — `features.running_order`. Off: `/schedule` B2 poster grid (no stage/time). `isTimedBand` hard wall. Godlike toggle. Name-match `seed:bands:sync`.

### Changed
- `public.bands` slot columns nullable; partial unique `(festival_id, slot_id)`.
- Festivals: godlike may UPDATE `features` + `cache_version` (also unblocks cache reset).

### Architectural Notes
- Era is the flag, not empty columns (premature times must not leak into `/now`).
- Pack bump must `syncCatalog` so crew see the new feature (catalog is not in the pack).
```

Delegate **wiki-curator** before calling the phase done.

- [ ] **Step 3: Verify**

```bash
rtk npm run build
rtk npm test
```

Expected: both green.

- [ ] **Step 4: Commit**

```bash
rtk git add docs/ai-wiki/domain-model.md docs/ai-wiki/supabase-schema.md docs/ai-wiki/routes.md docs/ai-wiki/lineup-sync.md docs/ai-wiki/architecture.md docs/ai-wiki/changelog.md docs/ai-wiki/add-festival-ops.md PHASES.md supabase/seed/festivals.ts
rtk git commit -m "$(cat <<'EOF'
Phase 49: wiki contract for announcement vs running-order Lineup.

EOF
)"
```

Phase **close** (single phase commit / push / history) is `phase-closer` / `finishing-a-development-branch` — not this task. Do not tag; this is not `main` versioning unless the user asks to merge.

---

## Subsequent phases (not this plan)

| Phase | Work | Start when |
|-------|------|------------|
| 50 | `/now` planning mode (new UI) | 49 shipped; `/brainstorming` + huashu `now-planning` |
| 51 | My Picks planning mode (new UI) | 49 shipped; `/brainstorming` + huashu `picks-planning` |

Phase 49 only makes those pages **empty-safe** (`/now` no fake live; Popular/My Picks still list Picks).

---

## Spec coverage

| Spec item | Task |
|-----------|------|
| Nullable slot fields + partial unique | 1 |
| Wacken/SB `running_order: true` | 1 |
| `hasRunningOrder` / `isTimedBand` / `normalizeBandName` | 2 |
| Hard wall on live/map/conflict/radar | 3 |
| Pick lists still show untimed | 3, 6 |
| Godlike toggle + cache_version + RLS | 1, 4 |
| Catalog refresh so crew see the era | 4 |
| Name-match 1:1 keeps Band; leftover report never delete; official-only INSERT; skip cluster exit 1 | 5 |
| Leftover still on Schedule Lineup | 6 |
| B2 announcement Lineup | 0, 6 |
| i18n br/en/es/de | 4, 6 |
| Wiki announced vs day×stage; rumored days footnotes; one name per Festival | 7 |
| Offline from IDB | 6 (no new store) |
| No `/now` or My Picks redesign | excluded (50 / 51) |
| No Wacken remote name-match | excluded |
| No `festival_date` / no Realtime on festivals | excluded |
| Two-way Lineup era flip | 4 |
| New Festival default Announcement; Wacken/SB Schedule | 1, 7 |
| No destructive prod seed | safety |

---

## Self-review

1. **Spec coverage:** Every locked decision maps to a task above. Catalog-not-in-pack was a hole vs “crew see the new era after cache_version”; Task 4 closes it.
2. **Placeholders:** None. Helpers include full implementations.
3. **Types:** `Band` slot fields `string | null`; `hasRunningOrder` / `isTimedBand` / `timedBands` / `normalizeBandName` / `planNameMatches` / `sortAnnouncementBands` / `splitAnnouncementHero` / `setRunningOrder` names are stable across tasks.
