# Phase 50 `/now` Planning Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Announcement Lineup’s empty live `/now` with a compact, pack-first planning home while leaving Schedule Lineup’s live page unchanged.

**Architecture:** `RightNowPage` branches at a component boundary using `hasRunningOrder`. The existing live tree owns `useNowData`; a new planning tree owns an IDB-only `usePlanningNowData` hook and pure projection helpers. The planning tree uses cached Bands, Picks, and `crew_users`, and reuses the existing Band detail/pick modal.

**Tech Stack:** React 18, TypeScript, CSS Modules, IndexedDB (`idb`), Vitest, Testing Library, project i18n.

**Approved design:** `docs/superpowers/specs/2026-09-04-now-planning-design.md`

**Locked UI:** Variant B — **Announcement Press**. Comparison board: `docs/superpowers/prototypes/now-planning/index.html`. Production-facing prototype (populated + solo/empty lineup + dates TBA): `docs/superpowers/prototypes/now-planning/announcement-press.html`. Implement this composition, not Variant A (Pack Manifest) or Variant C (Kennel Signal).

### UI decision (2026-09-04)

Chose **Announcement Press** after reviewing three huashu variants. Product scope is unchanged (pack first, three newest Bands, three peer Picks, no live chrome). What is now locked is the **layout language**:

| Region | Locked treatment |
|---|---|
| Era + countdown | One mono line: accent-dot era label left, days / **Dates TBA** / **Today** right. Not a card. |
| Pack hero | Full-width **bone** slab (`--bone` on `#12100c` type). Kicker “Pack status”. Two-line Oswald headline (`N vira-latas going` / `Just you so far`). Up to 4 initials + overflow, then “See all”. Ghosted two-digit count sits in the **top-right** of the slab (clipped at the top is allowed; do not overflow horizontally). Tap anywhere on the slab opens the member sheet. |
| Just announced | Red accent **ribbon** (`JUST ANNOUNCED` + `N new names`, or `first wave` when there are zero Bands) then a stacked list: one Band name per row with a `01`/`02`/`03` index. **Not** the earlier spec’s single line of names joined by ` · `. Zero Bands: ribbon stays; body is one honest line, no fake names. |
| Pack picks | Mono section label + left-ruled rows (`{name} picked {band}` + relative time). **Omit the whole section** when empty — no empty copy. |
| Sheets | Member sheet lists the full cached roster. Band / pick row opens the **existing** `useBandDetailModal` / `BandDetailModalHost` (the prototype’s simplified pick sheet is a stand-in, not a new planning-only CTA). |
| Absent | live/next, stage, stage colors, radar, map, camping, presence, progress, mural teaser, badges, RSVP. |

Ship the populated, solo+empty-lineup, and dates-TBA states shown in `announcement-press.html`. CSS Modules in `PlanningNow.module.css` must reproduce this hierarchy with existing DS tokens (bone, accent, Oswald, Plex, JetBrains Mono). No new color tokens.

---

## File map

**Create**
- `src/services/planningNow.ts` — pure countdown, newest-Band, member, and peer-activity projections
- `src/hooks/usePlanningNowData.ts` — IDB subscriptions composed for the planning tree
- `src/components/now/PlanningNowView.tsx` — planning page composition and Band modal wiring
- `src/components/now/PlanningMemberSheet.tsx` — bottom member list
- `src/components/now/PlanningNow.module.css` — compact planning layout
- `src/__tests__/planningNow.test.ts` — pure projection tests
- `src/__tests__/usePlanningNowData.test.ts` — hook/offline tests
- `src/__tests__/RightNowPage.planning.test.tsx` — era branch regression tests

**Modify**
- `src/types/index.ts` — add `Band.created_at`
- `src/lib/supabase.types.ts` — align Bands Row/Insert/Update with schema (`created_at`, `category`)
- Band fixtures that fail type-check after `created_at` becomes required
- `src/pages/RightNowPage.tsx` — wrapper + existing live child
- `src/i18n/RightNowPage_{br,en,es,de}.json` — planning copy
- `public/vira-lata-ds.html` — manifest + `/now` planning canonical layout
- `docs/ai-wiki/flows/live-now.md`, `docs/ai-wiki/routes.md`, `docs/ai-wiki/changelog.md`
- `docs/ai-wiki/domain-model.md`, `docs/ai-wiki/supabase-schema.md` only if implementation reveals the documented Band contract is incomplete
- `PHASES.md` and `docs/ai-wiki/phases-history.md` at phase close

No migration or IndexedDB version bump is required: Postgres already has `bands.created_at`, repositories select full rows, and IDB stores structured Band objects without a fixed column schema.

---

### Task 1: Carry Band announcement timestamps into the offline contract

**Files:**
- Create: `src/__tests__/planningNow.test.ts`
- Modify: `src/types/index.ts:37-48`
- Modify: `src/lib/supabase.types.ts:111-145`
- Modify: affected Band fixtures reported by TypeScript

- [ ] **Step 1: Write the failing newest-Band tests**

Create `src/__tests__/planningNow.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Band } from '../types';
import { newestAnnouncedBands } from '../services/planningNow';

function band(id: string, name: string, createdAt: string): Band {
  return {
    id,
    festival_id: 'festival-1',
    slot_id: null,
    name,
    stage: null,
    start_time: null,
    end_time: null,
    image_url: null,
    genre: null,
    category: 'band',
    created_at: createdAt,
  };
}

describe('newestAnnouncedBands', () => {
  it('returns the newest three Bands', () => {
    const bands = [
      band('a', 'Alpha', '2026-01-01T00:00:00Z'),
      band('b', 'Beta', '2026-04-01T00:00:00Z'),
      band('c', 'Charlie', '2026-03-01T00:00:00Z'),
      band('d', 'Delta', '2026-02-01T00:00:00Z'),
    ];

    expect(newestAnnouncedBands(bands).map((row) => row.id)).toEqual(['b', 'c', 'd']);
  });

  it('uses Band name as the deterministic timestamp tie-break', () => {
    const createdAt = '2026-04-01T00:00:00Z';
    expect(
      newestAnnouncedBands([
        band('z', 'Zulu', createdAt),
        band('a', 'Amenra', createdAt),
      ]).map((row) => row.name),
    ).toEqual(['Amenra', 'Zulu']);
  });
});
```

- [ ] **Step 2: Run the test and verify the red state**

Run:

```bash
rtk npm test -- src/__tests__/planningNow.test.ts
```

Expected: FAIL because `src/services/planningNow.ts` and `Band.created_at` do not exist.

- [ ] **Step 3: Add `created_at` to the typed contracts**

Add to `Band` in `src/types/index.ts`:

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
  created_at: string;
};
```

Add `category` and `created_at` to all three Bands shapes in `src/lib/supabase.types.ts`:

```ts
Row: {
  id: string;
  festival_id: string;
  slot_id: string | null;
  name: string;
  stage: string | null;
  start_time: string | null;
  end_time: string | null;
  image_url: string | null;
  genre: string | null;
  category: string | null;
  created_at: string;
};
Insert: {
  id?: string;
  festival_id: string;
  slot_id?: string | null;
  name: string;
  stage: string | null;
  start_time: string | null;
  end_time: string | null;
  image_url?: string | null;
  genre?: string | null;
  category?: string | null;
  created_at?: string;
};
Update: {
  id?: string;
  festival_id?: string;
  slot_id?: string | null;
  name?: string;
  stage?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  image_url?: string | null;
  genre?: string | null;
  category?: string | null;
  created_at?: string;
};
```

Update every compile-failing Band fixture with a real deterministic ISO value, normally:

```ts
created_at: '2026-01-01T00:00:00Z',
```

- [ ] **Step 4: Add the minimal newest-Band helper**

Create `src/services/planningNow.ts`:

```ts
import type { Band } from '../types';

export function newestAnnouncedBands(bands: Band[], limit = 3): Band[] {
  return [...bands]
    .sort((a, b) => {
      const newestFirst =
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return newestFirst || a.name.localeCompare(b.name);
    })
    .slice(0, limit);
}
```

- [ ] **Step 5: Verify the timestamp pipeline**

Run:

```bash
rtk npm test -- src/__tests__/planningNow.test.ts src/__tests__/bandsRepository.test.ts
rtk tsc
```

Expected: tests PASS and TypeScript reports no errors. Do not add a migration or IDB upgrade.

---

### Task 2: Build pure planning projections

**Files:**
- Modify: `src/services/planningNow.ts`
- Modify: `src/__tests__/planningNow.test.ts`

- [ ] **Step 1: Add failing tests for countdown, members, and activity**

Append tests covering these exact contracts:

```ts
import type { CrewUser, UserPick } from '../types';
import {
  buildPackPickActivity,
  festivalCountdown,
  sortGoingMembers,
} from '../services/planningNow';

const crew: CrewUser[] = [
  { id: 'self', display_name: 'Sergio', avatar_url: null, wacken_arrival_day: null, is_friend: false },
  { id: 'luiz', display_name: 'Luiz', avatar_url: null, wacken_arrival_day: null, is_friend: false },
  { id: 'rafa', display_name: 'Rafa', avatar_url: null, wacken_arrival_day: null, is_friend: false },
];

const picks: UserPick[] = [
  { user_id: 'self', band_id: 'a', festival_id: 'festival-1', created_at: '2026-04-04T00:00:00Z' },
  { user_id: 'leaver', band_id: 'a', festival_id: 'festival-1', created_at: '2026-04-03T00:00:00Z' },
  { user_id: 'luiz', band_id: 'b', festival_id: 'festival-1', created_at: '2026-04-02T00:00:00Z' },
  { user_id: 'rafa', band_id: 'c', festival_id: 'festival-1', created_at: '2026-04-01T00:00:00Z' },
];

it('counts festival-local calendar days and clamps today/past to today', () => {
  expect(festivalCountdown('2027-07-28T00:00:00+02:00', 'Europe/Berlin', new Date('2027-07-25T12:00:00Z')))
    .toEqual({ kind: 'days', days: 3 });
  expect(festivalCountdown('2027-07-28T00:00:00+02:00', 'Europe/Berlin', new Date('2027-07-28T12:00:00Z')))
    .toEqual({ kind: 'today' });
  expect(festivalCountdown('invalid', 'Europe/Berlin', new Date('2027-07-25T12:00:00Z')))
    .toEqual({ kind: 'tba' });
});

it('sorts the full cached roster, including members with no Picks', () => {
  expect(sortGoingMembers(crew).map((member) => member.id)).toEqual(['luiz', 'rafa', 'self']);
});

it('returns newest current peer Picks and excludes self and leavers', () => {
  const bands = [
    band('a', 'Alpha', '2026-01-01T00:00:00Z'),
    band('b', 'Beta', '2026-01-01T00:00:00Z'),
    band('c', 'Charlie', '2026-01-01T00:00:00Z'),
  ];
  expect(buildPackPickActivity(picks, crew, bands, 'self')).toEqual([
    { pick: picks[2], member: crew[1], band: bands[1] },
    { pick: picks[3], member: crew[2], band: bands[2] },
  ]);
});
```

- [ ] **Step 2: Run and verify failures**

```bash
rtk npm test -- src/__tests__/planningNow.test.ts
```

Expected: FAIL for the three missing exports.

- [ ] **Step 3: Implement the pure functions**

Add to `src/services/planningNow.ts`:

```ts
import type { Band, CrewUser, UserPick } from '../types';

export type FestivalCountdown =
  | { kind: 'days'; days: number }
  | { kind: 'today' }
  | { kind: 'tba' };

export type PackPickActivity = {
  pick: UserPick;
  member: CrewUser;
  band: Band;
};

const DAY_MS = 86_400_000;

function localDayNumber(date: Date, timeZone: string): number | null {
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const value = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value);
    const year = value('year');
    const month = value('month');
    const day = value('day');
    return Number.isFinite(year + month + day)
      ? Date.UTC(year, month - 1, day) / DAY_MS
      : null;
  } catch {
    return null;
  }
}

export function festivalCountdown(
  startsAt: string,
  timeZone: string,
  now: Date,
): FestivalCountdown {
  const startDay = localDayNumber(new Date(startsAt), timeZone);
  const currentDay = localDayNumber(now, timeZone);
  if (startDay === null || currentDay === null) return { kind: 'tba' };
  const days = startDay - currentDay;
  return days <= 0 ? { kind: 'today' } : { kind: 'days', days };
}

export function sortGoingMembers(crewUsers: CrewUser[]): CrewUser[] {
  return [...crewUsers].sort((a, b) =>
    (a.display_name ?? '').localeCompare(b.display_name ?? ''),
  );
}

export function buildPackPickActivity(
  picks: UserPick[],
  crewUsers: CrewUser[],
  bands: Band[],
  currentUserId: string | null,
  limit = 3,
): PackPickActivity[] {
  const members = new Map(crewUsers.map((member) => [member.id, member]));
  const bandsById = new Map(bands.map((band) => [band.id, band]));

  return [...picks]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .flatMap((pick) => {
      if (pick.user_id === currentUserId) return [];
      const member = members.get(pick.user_id);
      const band = bandsById.get(pick.band_id);
      return member && band ? [{ pick, member, band }] : [];
    })
    .slice(0, limit);
}
```

Keep only one import statement from `../types` after merging this with Task 1.

- [ ] **Step 4: Run pure tests**

```bash
rtk npm test -- src/__tests__/planningNow.test.ts
```

Expected: PASS.

---

### Task 3: Compose IDB data without mounting live hooks

**Files:**
- Create: `src/hooks/usePlanningNowData.ts`
- Create: `src/__tests__/usePlanningNowData.test.ts`

- [ ] **Step 1: Write the failing hook test**

Use Testing Library’s `renderHook`, mock `useActiveFestival`, `useAuth`, `useNow`, `useBands`, `useAllPicks`, and `useCrewUsersCache`, then assert:

```ts
expect(result.current.loading).toBe(false);
expect(result.current.members.map((member) => member.id)).toEqual(['luiz', 'rafa', 'self']);
expect(result.current.newestBands.map((band) => band.id)).toEqual(['new-3', 'new-2', 'new-1']);
expect(result.current.activity.every((row) => row.member.id !== 'self')).toBe(true);
expect(result.current.countdown).toEqual({ kind: 'days', days: 3 });
```

Add a second case where `useAllPicks()` or `useCrewUsersCache()` returns `undefined`; expect `loading === true`. The test imports no repository or Supabase client.

- [ ] **Step 2: Run and verify failure**

```bash
rtk npm test -- src/__tests__/usePlanningNowData.test.ts
```

Expected: FAIL because `usePlanningNowData` is missing.

- [ ] **Step 3: Implement the IDB-only hook**

Create `src/hooks/usePlanningNowData.ts`:

```ts
import { useMemo } from 'react';
import { useActiveFestival } from './useActiveFestival';
import { useAllPicks } from './useAllPicks';
import { useAuth } from './useAuth';
import { useBands } from './useBands';
import { useNow } from './useNow';
import { useCrewUsersCache } from './useSocialSnapshotSpecs';
import {
  buildPackPickActivity,
  festivalCountdown,
  newestAnnouncedBands,
  sortGoingMembers,
} from '../services/planningNow';

export function usePlanningNowData() {
  const { festival } = useActiveFestival();
  const { session } = useAuth();
  const { bands, loading: bandsLoading } = useBands();
  const picks = useAllPicks();
  const crewUsers = useCrewUsersCache();
  const now = useNow(60_000);
  const currentUserId = session?.user?.id ?? null;
  const loading = bandsLoading || picks === undefined || crewUsers === undefined;

  return useMemo(() => ({
    festival,
    now,
    loading,
    bands,
    members: sortGoingMembers(crewUsers ?? []),
    newestBands: newestAnnouncedBands(bands),
    activity: buildPackPickActivity(picks ?? [], crewUsers ?? [], bands, currentUserId),
    countdown: festival
      ? festivalCountdown(festival.starts_at, festival.timezone, now)
      : { kind: 'tba' as const },
  }), [festival, now, loading, crewUsers, bands, picks, currentUserId]);
}
```

- [ ] **Step 4: Run hook and pure tests**

```bash
rtk npm test -- src/__tests__/planningNow.test.ts src/__tests__/usePlanningNowData.test.ts
```

Expected: PASS.

---

### Task 4: Split `/now` into live and planning trees

**Files:**
- Create: `src/components/now/PlanningNowView.tsx`
- Create: `src/components/now/PlanningMemberSheet.tsx`
- Create: `src/components/now/PlanningNow.module.css`
- Create: `src/__tests__/RightNowPage.planning.test.tsx`
- Modify: `src/pages/RightNowPage.tsx`

- [ ] **Step 1: Write the route-branch regression tests**

Mock `useActiveFestival`, `useNowData`, and `PlanningNowView`. Assert:

```ts
it('renders planning and never mounts live data when running_order is off', () => {
  mockFestival({ features: { running_order: false } });
  render(<RightNowPage />);
  expect(screen.getByTestId('planning-now')).toBeInTheDocument();
  expect(useNowDataMock).not.toHaveBeenCalled();
});

it('keeps the existing live tree when running_order is on', () => {
  mockFestival({ features: { running_order: true } });
  render(<RightNowPage />);
  expect(useNowDataMock).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('planning-now')).not.toBeInTheDocument();
});
```

The planning case must also assert absence of translated live labels for crew-now, stages, radar, map, presence, and upcoming Band.

- [ ] **Step 2: Run and verify the branch test fails**

```bash
rtk npm test -- src/__tests__/RightNowPage.planning.test.tsx
```

Expected: FAIL because `RightNowPage` always mounts `useNowData`.

- [ ] **Step 3: Extract the existing live component without changing its body**

In `src/pages/RightNowPage.tsx`:

```tsx
import PlanningNowView from '../components/now/PlanningNowView';
import { hasRunningOrder } from '../lib/festivalFeatures';

export default function RightNowPage() {
  const { festival } = useActiveFestival();
  return hasRunningOrder(festival) ? <LiveNowView /> : <PlanningNowView />;
}

function LiveNowView() {
  // Move the current RightNowPage function body here unchanged.
  // Keep its own useActiveFestival() call and all existing live hooks.
}
```

The implementation step is mechanical: rename the current component to `LiveNowView`, then add the wrapper above it. Do not move live logic into planning files.

- [ ] **Step 4: Implement the member sheet**

`PlanningMemberSheet.tsx` uses `Modal position="bottom"`, an accessible label, `Avatar`, display-name fallback, and a close button. Props are:

```ts
type PlanningMemberSheetProps = {
  members: CrewUser[];
  open: boolean;
  title: string;
  unknownName: string;
  closeLabel: string;
  onClose: () => void;
};
```

When `open` is false return `null`. Render every member from the sorted roster; do not add RSVP controls or Pick counts.

- [ ] **Step 5: Implement planning composition and modal reuse**

`PlanningNowView` must:
- render `OfflineBanner`, planning header, `FestivalSwitcher`, compact main content, and `BottomNav`
- open `PlanningMemberSheet` from the hero
- show up to four `Avatar`s plus `+N`
- show newest Bands as individual stacked rows under the accent ribbon (Announcement Press), not a single ` · `-joined line
- omit Pack Picks when `activity.length === 0`
- use `usePickActions`, `useBandAttendees`, `useMissedBands`, `useBandRatings`, `useBandDetailModal`, and `BandDetailModalHost` exactly as `LineupPage` does
- pass `new Map()` for conflicts in Announcement Lineup
- never import `useNowData`, `findLivePlan`, `timedBands`, stage radar, presence, map, camping, badges, wrap teaser, or latest mural

The Band modal wiring must use:

```tsx
const { session } = useAuth();
const userId = session?.user?.id ?? null;
const { pickedIds, togglePick } = usePickActions(userId);
const attendeesByBand = useBandAttendees();
const { allMissed, missedBandIds, toggleMissed } = useMissedBands(userId);
const { userRatingByBand, toggleRating, clearRating } = useBandRatings(userId);
const conflicts = useMemo(() => new Map(), []);
const { openBand, modalProps } = useBandDetailModal({
  bands: data.bands,
  pickedIds,
  togglePick,
  allMissed,
  missedBandIds,
  toggleMissed,
  attendeesByBand,
  currentNow: data.now,
  conflicts,
  userRatingByBand,
  toggleRating,
  clearRating,
  festival: data.festival,
});
```

Expose all packed `bands` from `usePlanningNowData`; do not pass only the newest three or activity rows, because the modal resolves by Band id.

- [ ] **Step 6: Implement Announcement Press CSS**

Match `docs/superpowers/prototypes/now-planning/announcement-press.html`. Use existing `/now` tokens. Required behavior:
- page fills the content box above BottomNav on a 390×844 / 393×852 viewport; populated three-Band + three-Pick layout must not leave a large empty lower third
- era line, bone pack slab, accent ribbon + stacked Band rows, optional Pack Picks — in that order
- pack ghost numeral is top-right inside the slab; two digits fully visible horizontally
- Band rows ≥60px, pick rows ≥52px, all interactive controls ≥44px
- no gradients, no new color tokens, no stage colors
- focus-visible outlines use existing accent

- [ ] **Step 7: Run route tests**

```bash
rtk npm test -- src/__tests__/RightNowPage.planning.test.tsx src/__tests__/useNowData.test.ts
```

Expected: PASS, including `useNowData` not called when the flag is off.

---

### Task 5: Add all localized planning copy and interaction coverage

**Files:**
- Modify: `src/i18n/RightNowPage_br.json`
- Modify: `src/i18n/RightNowPage_en.json`
- Modify: `src/i18n/RightNowPage_es.json`
- Modify: `src/i18n/RightNowPage_de.json`
- Modify: `src/__tests__/RightNowPage.planning.test.tsx`

- [ ] **Step 1: Add English keys as the contract**

```json
{
  "planningEra": "Announcement",
  "planningDays": "{{count}} days",
  "planningToday": "Today",
  "planningDatesTba": "Dates TBA",
  "planningGoing": "{{count}} vira-latas going",
  "planningSolo": "Just you so far",
  "planningMembersTitle": "Vira-latas going",
  "planningPackStatus": "Pack status",
  "planningSeeAll": "See all",
  "planningJustAnnounced": "Just announced",
  "planningNewNames": "{{count}} new names",
  "planningFirstWave": "First wave",
  "planningLineupEmpty": "Lineup not posted yet",
  "planningPackPicks": "Pack picks",
  "planningPicked": "{{name}} picked {{band}}",
  "planningUnknownMember": "Vira-lata",
  "planningClose": "Close"
}
```

Add natural Portuguese (Brazil), Spanish, and German equivalents. Every group/member label must preserve the product term **vira-latas**; do not use “crew”.

- [ ] **Step 2: Test empty and interaction states**

Add UI cases:
- solo roster renders `planningSolo`
- no Bands renders `planningLineupEmpty`
- no peer activity omits `planningPackPicks`
- invalid date renders `planningDatesTba`
- clicking hero opens the sheet with all cached members
- clicking a newest Band or activity row calls `openBand` for that Band and opens `BandDetailModalHost`

- [ ] **Step 3: Run planning and locale tests**

```bash
rtk npm test -- src/__tests__/planningNow.test.ts src/__tests__/usePlanningNowData.test.ts src/__tests__/RightNowPage.planning.test.tsx
rtk tsc
```

Expected: PASS with no missing translation/type errors.

---

### Task 6: Synchronize committed UI and architecture truth

**Files:**
- Modify: `public/vira-lata-ds.html`
- Modify: `docs/ai-wiki/flows/live-now.md`
- Modify: `docs/ai-wiki/routes.md`
- Modify: `docs/ai-wiki/changelog.md`

- [ ] **Step 1: Update the DS manifest before the body**

In `#ds-manifest`, expand section `05` (“Page layouts”) and its component mapping to include:
- `PlanningNowView`
- `PlanningMemberSheet`
- `PlanningEraChip`
- `PlanningPackHero`
- `PlanningAnnouncedList` (ribbon + stacked Band rows; not a single ` · `-joined line)
- `PlanningPackPicksSection`

Do not create prototype HTML under `public/`.

- [ ] **Step 2: Update DS section 05’s `/now` layout**

Document both era variants:
- Schedule Lineup: existing live `/now`
- Announcement Lineup (**Announcement Press**): era/countdown line → bone pack slab → accent ribbon + stacked newest-three Bands → optional newest-three peer Picks. Canonical local prototype: `docs/superpowers/prototypes/now-planning/announcement-press.html` (do not copy HTML into `public/`).

Include compact phone markup, member-sheet state, empty states, touch targets, and explicit absence of live/stage/presence chrome.

- [ ] **Step 3: Finalize wiki text against shipped names**

Replace “planned” names with the exact source filenames/functions shipped. Confirm:
- UI → IndexedDB
- `crew_users` is peer membership proxy
- `loadFestivalMemberships()` is not used for peer attendance
- `Band.created_at` is packed
- live hooks do not mount in planning era

- [ ] **Step 4: Append the final Phase 50 changelog details**

Keep the existing 2026-09-04 Phase 50 design entry and add the concrete code, tests, DS section, and any architectural deviations discovered during implementation.

---

### Task 7: Verify and close Phase 50

**Files:**
- Modify: `PHASES.md`
- Modify: `docs/ai-wiki/phases-history.md`
- Modify: `docs/ai-wiki/changelog.md`

- [ ] **Step 1: Run focused tests**

```bash
rtk npm test -- src/__tests__/planningNow.test.ts src/__tests__/usePlanningNowData.test.ts src/__tests__/RightNowPage.planning.test.tsx src/__tests__/useNowData.test.ts src/__tests__/timedBand.test.ts src/__tests__/bandsRepository.test.ts
```

Expected: all focused tests PASS.

- [ ] **Step 2: Run required full verification**

```bash
rtk npm run build
rtk npm test
```

Expected: build succeeds and all tests pass.

- [ ] **Step 3: Perform manual acceptance**

Verify:
1. Announcement Lineup online and offline shows planning content from the Active Festival pack.
2. A leftover timed Band never produces live/next, radar, stage, map, or presence-on-stage UI.
3. Member hero includes a zero-Pick member; leaver disappears after roster sync.
4. Band/activity tap opens the existing modal and Pick toggles optimistically.
5. Schedule Lineup `/now` matches pre-Phase-50 behavior.
6. 390×844 viewport remains one compact screen for three Bands and three activity rows.

- [ ] **Step 4: Close documentation**

Append Phase 50 to `docs/ai-wiki/phases-history.md`, remove completed Phase 50 content from `PHASES.md`, make Phase 51 current, and finalize the changelog. Do not commit `docs/superpowers/`.

- [ ] **Step 5: Commit only when explicitly requested**

Stage source, tests, wiki, DS, and Phase files specifically. Never stage `docs/superpowers/`. If committing to `main`, follow the repository’s version bump/tag rules; otherwise do not bump the main-only version.

---

## Plan self-review

- Spec coverage: all locked blocks, interactions, empty states, offline rules, exclusions, and the Announcement Press visual decision map to Tasks 1–7.
- Scope: one route variant; My Picks planning remains Phase 51.
- Type consistency: `Band.created_at`, `FestivalCountdown`, `PackPickActivity`, and hook outputs are defined before use.
- Architecture: separate child trees satisfy Rules of Hooks and prevent live side effects in Announcement Lineup.
- No migration: schema already contains `bands.created_at`; client and packed-object typing are the gap.
- No placeholders remain in implementation steps.
