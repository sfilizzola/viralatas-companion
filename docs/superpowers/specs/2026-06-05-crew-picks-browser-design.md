# Design Spec — Crew Picks Browser (Phase 36)

**Date:** 2026-06-05  
**Feature slug:** `crew-picks-browser`  
**Status:** Approved — pending implementation plan

---

## Goal

Let any vira-lata browse another crew member's band picks directly from the schedule page. Primary use case: "I want to see what Fernanda is going to watch." Secondary use case: spot the bands you share in common.

---

## Scope

**Phase 36.A (core):** User filter on the schedule/lineup page.  
**Phase 36.B (stretch, separate phase):** Tappable avatars everywhere → user peek bottom sheet. Not specced here.

---

## Data model change

### `BandFilterValue` — add `userId`

```ts
// src/components/bandFilterValue.ts
export type BandFilterValue = {
  query: string;
  day: string | null;
  stage: string[];
  genre: string | null;
  upcoming: boolean;
  sortOrder: 'time-asc' | 'time-desc' | 'alpha';
  userId: string | null;   // NEW
};

export const EMPTY_FILTERS: BandFilterValue = {
  // ... existing fields ...
  userId: null,            // NEW
};
```

`userId` is **not persisted** to localStorage — resets on page leave. The stored filter shape in `scheduleFilter.ts` is unchanged; `loadStoredFilters` always returns `userId: null`.

---

## Data sourcing

No new IDB stores, no new hooks, no Supabase calls.

`LineupPage` already has access to:
- `useBandAttendees()` → `AttendeeMap` (bandId → `BandAttendee[]`)
- `usePickActions(userId)` → `pickedIds` (current user's picks)
- `useCrewUsersCache()` (from `useSocialSnapshotSpecs`) → `CrewUser[]`

`LineupPage` derives two things from existing data:

1. **`picksByUserId: Map<string, Set<string>>`** — invert the `attendeesByBand` map once:
   ```ts
   const picksByUserId = useMemo(() => {
     const map = new Map<string, Set<string>>();
     for (const [bandId, attendees] of Object.entries(attendeesByBand)) {
       for (const a of attendees) {
         if (!map.has(a.id)) map.set(a.id, new Set());
         map.get(a.id)!.add(bandId);
       }
     }
     return map;
   }, [attendeesByBand]);
   ```

2. **`crewWithPicks: CrewUser[]`** — crew members who have ≥1 pick, excluding the current user, sorted alphabetically by `display_name`.

When `filters.userId` is set, `filterBands()` receives `picksByUserId.get(filters.userId)` as a set; only bands in that set pass through. All other filters (day, stage, genre, upcoming, query) still apply on top.

---

## `filterBands` signature change

```ts
// src/services/bandFilter.ts
export function filterBands(
  bands: Band[],
  filters: BandFilterValue,
  now: Date,
  userPickIds?: Set<string>,  // NEW — when set, only bands in this set pass
): Band[]
```

When `userPickIds` is provided and `filters.userId` is non-null, prepend a filter step that removes any band not in `userPickIds`. All existing filter logic is unchanged.

---

## BandFilters component

### Props change

```ts
type Props = {
  value: BandFilterValue;
  onChange: (next: BandFilterValue) => void;
  days: DayOption[];
  stages: string[];
  genres: string[];
  filteredCount: number;
  crewWithPicks: CrewUser[];   // NEW
};
```

### New section in the drawer — **locked: avatar + name pill row**

A **"Vira-lata"** section appears in the filter drawer, between the upcoming toggle and the action buttons. It renders as a **horizontal-scroll pill row** (no wrap). Each pill: `Avatar` (24 px) + `display_name` truncated at **`15ch` with ellipsis**. Single-select — tapping a selected user deselects them. Section header has a "limpar" button when one is active.

`activeDrawerCount` increments by 1 when `value.userId !== null`, so the funnel button badge and global "limpar" both account for it.

Drawer section is hidden entirely if `crewWithPicks.length === 0`.

**Pill CSS:**
```css
.userPillName {
  max-width: 15ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

---

## Sticky bar — viewing banner — **locked: contextual banner row**

When `filters.userId !== null`, a **viewing banner** renders as a separate row in the sticky bar, between the controls row and the day tabs row.

Banner anatomy: `Avatar` (28 px) + label "Vendo picks de" (mono, 9 px, muted) + `display_name` in `font-display` (14 px, bold) + band count (mono, 9 px, muted, right-aligned).

**No clear button inside the banner.** The existing "LIMPAR" link in the controls row already calls `clearAll()` which resets `userId` to `null` along with all other filters. Adding a second clear path in the banner is redundant and adds visual noise.

The banner is always visible while the filter is active, even with the drawer closed — it's persistent contextual feedback that you're browsing someone else's schedule.

---

## Comparison layer — "you too" marker — **locked: "Você ✓" badge + teal border**

When `filters.userId` is set, `LineupPage` computes `sharedPick` per band:

```ts
const viewedUserPickIds = filters.userId ? picksByUserId.get(filters.userId) : undefined;
// per band card:
const sharedPick = viewedUserPickIds?.has(band.id) && pickedIds.has(band.id);
```

`BandCard` gets an optional `sharedPick?: boolean` prop. When true:

1. A teal **"Você ✓"** text badge (font-mono, 8 px, `--signal-ok` color, uppercase) renders below the pick star button.
2. The card border tints teal: `border-color: var(--signal-ok-muted)`.

The pick star itself stays accent red — its behavior and color are unchanged. The badge is purely additive and only appears in user-filter mode.

---

## Empty state

When the viewed user's picks produce 0 results after applying remaining filters (day, stage, etc.), the existing empty-state block renders. No special treatment needed — the standard "nenhuma banda encontrada" copy is sufficient.

If the viewed user has picks but a sub-filter (e.g. a specific day) eliminates all of them, the filter bar shows the user chip + the active sub-filter so the situation is self-explanatory.

---

## Localization

Four new keys in the `SchedulePage` namespace across all 4 locales (br, en, es, de):

| Key | br | en |
|-----|----|----|
| `viraLata` | `Vira-lata` | `Crew member` |
| `viewingPicksOf` | `Picks de {name}` | `{name}'s picks` |
| `youAlsoPicked` | `Você também` | `You too` |
| `noPicksForUser` | `{name} não tem picks` | `{name} has no picks` |

`noPicksForUser` is a guard string; practically it should never show because `crewWithPicks` excludes users with 0 picks.

---

## Offline behavior

Fully offline — all data from IndexedDB. No migrations, no new Supabase calls, no edge function changes.

---

## Files affected

| File | Change |
|------|--------|
| `src/components/bandFilterValue.ts` | Add `userId: string \| null` to type and `EMPTY_FILTERS` |
| `src/services/bandFilter.ts` | Add optional `userPickIds` param to `filterBands()` |
| `src/services/scheduleFilter.ts` | Ensure `loadStoredFilters` always returns `userId: null` |
| `src/components/BandFilters.tsx` | New `crewWithPicks` prop; new drawer section; user chip in sticky bar |
| `src/components/BandFilters.module.css` | Styles for user pill row and user chip |
| `src/pages/LineupPage.tsx` | Wire `picksByUserId`, `crewWithPicks`, `sharedPick` derivation |
| `src/components/BandCard.tsx` | Add optional `sharedPick` prop + "you too" marker |
| `src/components/BandCard.module.css` | Style for the "you too" marker |
| `src/i18n/*.json` | 4 new keys × 4 locales |
| `public/vira-lata-ds.html` | Document user pill, user chip, and "you too" marker in DS |

---

## Stretch goal — Phase 36.B (not specced here)

Tappable avatars anywhere in the app (attendee cluster on `/popular`, crew rows on `/now`) → bottom sheet showing that user's picks grouped by day. Sheet has a CTA: "Ver no lineup" that navigates to `/schedule` with `userId` filter pre-applied. This is independent of Phase 36.A and can be specced and planned separately.

---

## Acceptance criteria

- [ ] Selecting a user in the filter drawer shows only their picked bands
- [ ] User chip appears in sticky bar while filter is active; × clears it
- [ ] Other filters (day, stage, genre, upcoming) continue to work when a user filter is active
- [ ] `userId` is not persisted to localStorage — cleared on page reload
- [ ] Bands the current user also picked show the "you too" marker
- [ ] Crew members with 0 picks do not appear in the user picker
- [ ] Current user does not appear in the user picker (no point filtering by yourself)
- [ ] Empty state renders correctly when sub-filters reduce results to 0
- [ ] Works fully offline
- [ ] All 4 i18n keys present in br/en/es/de
- [ ] Design system updated with new components
