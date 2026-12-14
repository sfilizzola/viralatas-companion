# Crew Picks Browser Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let any vira-lata browse another crew member's picked bands from the schedule page, with a "Você ✓" marker on bands they share.

**Architecture:** Add `userId: string | null` to `BandFilterValue`; derive a per-user pick set from the existing `AttendeeMap`; pass it as an optional 4th argument to `filterBands()`; show the selection as an avatar pill row in the filter drawer and as a "Vendo picks de" banner in the sticky bar; mark shared picks with a teal badge on `BandCard`.

**Tech Stack:** React + TypeScript, existing CSS Modules, existing `useBandAttendees` + `useCrewUsersCache` hooks (no new hooks or Supabase calls), Vitest for tests.

---

## File Map

| File | Action | What changes |
|------|--------|--------------|
| `src/components/bandFilterValue.ts` | Modify | Add `userId: string \| null` field |
| `src/services/scheduleFilterStorage.ts` | Modify | Strip `userId` from persisted storage; always return `userId: null` on load |
| `src/services/bandFilter.ts` | Modify | Add optional `userPickIds?: Set<string>` param |
| `src/__tests__/bandFilter.test.ts` | Modify | Add 3 test cases for `userPickIds` |
| `src/components/BandFilters.tsx` | Modify | Add `crewWithPicks` prop, drawer section, viewing banner |
| `src/components/BandFilters.module.css` | Modify | Styles for user pill row and viewing banner |
| `src/components/BandCard.tsx` | Modify | Add `sharedPick?: boolean` prop + "Você ✓" badge |
| `src/components/BandCard.module.css` | Modify | Style for `sharedPickBadge` + `sharedPickBorder` |
| `src/pages/LineupPage.tsx` | Modify | Wire `picksByUserId`, `crewWithPicks`, `sharedPick` |
| `src/i18n/br.json` | Modify | 4 new keys in `SchedulePage` namespace |
| `src/i18n/en.json` | Modify | 4 new keys |
| `src/i18n/es.json` | Modify | 4 new keys |
| `src/i18n/de.json` | Modify | 4 new keys |
| `public/vira-lata-ds.html` | Modify | Document new components in §04 and §06 |
| `PHASES.md` | Modify | Add Phase 36.A entry |

---

## Task 1 — Type extension + storage safety

**Files:**
- Modify: `src/components/bandFilterValue.ts`
- Modify: `src/services/scheduleFilterStorage.ts`

- [ ] **Step 1.1 — Add `userId` to `BandFilterValue`**

Replace the entire content of `src/components/bandFilterValue.ts`:

```ts
export type BandFilterValue = {
  query: string;
  day: string | null;
  stage: string[];
  genre: string | null;
  upcoming: boolean;
  sortOrder: 'time-asc' | 'time-desc' | 'alpha';
  userId: string | null;
};

export const EMPTY_FILTERS: BandFilterValue = {
  query: '',
  day: null,
  stage: [],
  genre: null,
  upcoming: false,
  sortOrder: 'time-asc',
  userId: null,
};
```

- [ ] **Step 1.2 — Ensure `userId` is never persisted, always `null` on load**

In `src/services/scheduleFilterStorage.ts`, make two targeted edits:

1. In `loadStoredFilters`, add `userId: null` to the returned object (it is already safe since the function explicitly reconstructs field-by-field, but add it explicitly for clarity):

```ts
return {
  query: '',
  day: typeof parsed.day === 'string' ? parsed.day : null,
  stage: Array.isArray(parsed.stage) ? parsed.stage.filter((s) => typeof s === 'string') : [],
  genre: typeof parsed.genre === 'string' ? parsed.genre : null,
  upcoming: typeof parsed.upcoming === 'boolean' ? parsed.upcoming : false,
  sortOrder,
  userId: null,   // ← always ephemeral; never restore from storage
};
```

2. In `saveStoredFilters`, also strip `userId` before persisting (alongside the existing `query` strip):

```ts
export function saveStoredFilters(filters: BandFilterValue) {
  try {
    const { query: _q, userId: _u, ...persisted } = filters;
    void _q; void _u;
    localStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(persisted));
  } catch {
    /* localStorage unavailable; silently skip */
  }
}
```

- [ ] **Step 1.3 — Run the test suite to confirm no breakage**

```bash
rtk npm test
```

Expected: all existing tests pass (TypeScript compiler now requires `userId` in any `BandFilterValue` literal — this will surface any test fixtures that need updating; fix them by spreading `EMPTY_FILTERS`).

- [ ] **Step 1.4 — Commit**

```bash
rtk git add src/components/bandFilterValue.ts src/services/scheduleFilterStorage.ts
rtk git commit -m "feat(36.A): add userId to BandFilterValue; strip from persisted storage"
```

---

## Task 2 — `filterBands` extension + tests

**Files:**
- Modify: `src/services/bandFilter.ts`
- Modify: `src/__tests__/bandFilter.test.ts`

- [ ] **Step 2.1 — Write the failing tests first**

Add at the end of the `describe('filterBands', ...)` block in `src/__tests__/bandFilter.test.ts`:

```ts
describe('userId / userPickIds filter', () => {
  it('returns only bands in userPickIds when provided', () => {
    const pickIds = new Set(['b1', 'b3']);
    const result = filterBands(BANDS, EMPTY_FILTERS, NOW, pickIds);
    expect(result).toHaveLength(2);
    expect(result.map((b) => b.id)).toEqual(expect.arrayContaining(['b1', 'b3']));
  });

  it('combines userPickIds filter with other filters (stage)', () => {
    // b1 = Faster (passes stage), b3 = Louder (filtered by stage)
    const pickIds = new Set(['b1', 'b3']);
    const result = filterBands(BANDS, { ...EMPTY_FILTERS, stage: ['Faster'] }, NOW, pickIds);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('b1');
  });

  it('returns all bands when userPickIds is undefined (existing behaviour unchanged)', () => {
    expect(filterBands(BANDS, EMPTY_FILTERS, NOW, undefined)).toHaveLength(BANDS.length);
  });
});
```

- [ ] **Step 2.2 — Run tests to confirm they fail**

```bash
rtk npm test -- --reporter=verbose src/__tests__/bandFilter.test.ts
```

Expected: 3 new tests FAIL with "Expected 2, received 5" (function signature unchanged).

- [ ] **Step 2.3 — Implement the extension in `bandFilter.ts`**

Replace the entire file:

```ts
import type { Band } from '../types';
import type { BandFilterValue } from '../components/bandFilterValue';
import { bandDay } from './bandTime';

export function filterBands(
  bands: Band[],
  filters: BandFilterValue,
  now: Date,
  userPickIds?: Set<string>,
): Band[] {
  const q = filters.query.trim().toLowerCase();
  const result = bands.filter((b) => {
    if (userPickIds && !userPickIds.has(b.id)) return false;
    if (filters.day && bandDay(b) !== filters.day) return false;
    if (filters.stage.length > 0 && !filters.stage.includes(b.stage)) return false;
    if (filters.genre && b.genre !== filters.genre) return false;
    if (filters.upcoming && new Date(b.end_time) <= now) return false;
    if (q && !b.name.toLowerCase().includes(q)) return false;
    return true;
  });

  switch (filters.sortOrder) {
    case 'time-asc':
      result.sort((a, b) => a.start_time.localeCompare(b.start_time) || a.name.localeCompare(b.name));
      break;
    case 'time-desc':
      result.sort((a, b) => b.start_time.localeCompare(a.start_time) || a.name.localeCompare(b.name));
      break;
    case 'alpha':
      result.sort((a, b) => a.name.localeCompare(b.name));
      break;
  }

  return result;
}
```

- [ ] **Step 2.4 — Run tests to confirm they pass**

```bash
rtk npm test -- --reporter=verbose src/__tests__/bandFilter.test.ts
```

Expected: all tests pass, including the 3 new ones.

- [ ] **Step 2.5 — Commit**

```bash
rtk git add src/services/bandFilter.ts src/__tests__/bandFilter.test.ts
rtk git commit -m "feat(36.A): extend filterBands with optional userPickIds param"
```

---

## Task 3 — BandFilters CSS: user pill row + viewing banner

**Files:**
- Modify: `src/components/BandFilters.module.css`

- [ ] **Step 3.1 — Append the new CSS rules at the end of `BandFilters.module.css`**

```css
/* ============================================================
   USER FILTER — avatar pill row (drawer)
   ============================================================ */
.userPillRow {
  display: flex;
  gap: var(--s-2);
  overflow-x: auto;
  padding-bottom: 2px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}

.userPillRow::-webkit-scrollbar {
  display: none;
}

.userPill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px 5px 5px;
  border-radius: var(--r-pill);
  border: 1px solid var(--border-strong);
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
  transition: border-color 0.15s, background 0.15s;
}

.userPill:hover {
  border-color: var(--text-muted);
}

.userPillName {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
  white-space: nowrap;
  max-width: 15ch;
  overflow: hidden;
  text-overflow: ellipsis;
}

.userPillActive {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.userPillActive .userPillName {
  color: var(--text);
}

/* ============================================================
   USER FILTER — viewing banner (sticky bar)
   ============================================================ */
.viewingBanner {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-2) var(--s-3);
  background: var(--accent-soft);
  border: 1px solid var(--accent-muted);
  border-radius: var(--r-1);
}

.viewingBannerInfo {
  flex: 1;
  min-width: 0;
}

.viewingBannerLabel {
  font-family: var(--font-mono);
  font-size: 9px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--text-muted);
  margin-bottom: 1px;
}

.viewingBannerName {
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.viewingBannerCount {
  font-family: var(--font-mono);
  font-size: 9px;
  color: var(--text-muted);
  flex-shrink: 0;
}
```

- [ ] **Step 3.2 — Commit**

```bash
rtk git add src/components/BandFilters.module.css
rtk git commit -m "feat(36.A): add CSS for user pill row and viewing banner"
```

---

## Task 4 — BandFilters component: drawer section + viewing banner

**Files:**
- Modify: `src/components/BandFilters.tsx`

- [ ] **Step 4.1 — Add `CrewUser` import and `crewWithPicks` prop**

At the top of `src/components/BandFilters.tsx`, add the `CrewUser` import after the existing imports:

```ts
import type { CrewUser } from '../types';
```

Extend the `Props` type (currently ends with `filteredCount: number;`):

```ts
type Props = {
  value: BandFilterValue;
  onChange: (next: BandFilterValue) => void;
  days: DayOption[];
  stages: string[];
  genres: string[];
  filteredCount: number;
  crewWithPicks: CrewUser[];
};
```

Add `crewWithPicks` to the destructured props in the `BandFilters` function signature:

```ts
export default function BandFilters({
  value,
  onChange,
  days,
  stages,
  genres,
  filteredCount,
  crewWithPicks,
}: Props) {
```

- [ ] **Step 4.2 — Update `activeDrawerCount` to include the user filter**

Replace:

```ts
const activeDrawerCount =
  value.stage.length + (value.genre ? 1 : 0) + (value.upcoming ? 1 : 0);
```

With:

```ts
const activeDrawerCount =
  value.stage.length + (value.genre ? 1 : 0) + (value.upcoming ? 1 : 0) + (value.userId ? 1 : 0);
```

- [ ] **Step 4.3 — Update `clearAll` and `clearDrawer` to reset `userId`**

Replace `clearAll`:

```ts
function clearAll() {
  onChange({
    query: '',
    day: null,
    stage: [],
    genre: null,
    upcoming: false,
    sortOrder: value.sortOrder,
    userId: null,
  });
}
```

Replace `clearDrawer`:

```ts
function clearDrawer() {
  onChange({ ...value, stage: [], genre: null, upcoming: false, userId: null });
}
```

- [ ] **Step 4.4 — Add a `toggleUser` helper**

After `toggleGenre`, add:

```ts
function toggleUser(id: string) {
  update('userId', value.userId === id ? null : id);
}
```

- [ ] **Step 4.5 — Add the "Vira-lata" section in the drawer**

In the `{sheetOpen && ...}` drawer JSX, add the new section **between the upcoming toggle and `drawerActions`**. The section must only render when `crewWithPicks.length > 0`:

```tsx
{crewWithPicks.length > 0 && (
  <>
    <div className={styles.sectionHead}>
      <h4 className={styles.sectionTitle}>{t('viraLata')}</h4>
      {value.userId && (
        <button className={styles.sectionClear} onClick={() => update('userId', null)}>
          {t('limpar')}
        </button>
      )}
    </div>
    <div className={styles.userPillRow}>
      {crewWithPicks.map((user) => (
        <button
          key={user.id}
          className={`${styles.userPill} ${value.userId === user.id ? styles.userPillActive : ''}`}
          onClick={() => toggleUser(user.id)}
          aria-pressed={value.userId === user.id}
        >
          <Avatar size={24} src={user.avatar_url} initial={user.display_name.charAt(0).toUpperCase()} />
          <span className={styles.userPillName}>{user.display_name}</span>
        </button>
      ))}
    </div>
  </>
)}
```

Place this block between the existing `<button ... upcoming ...>` button and `<div className={styles.drawerActions}>`.

- [ ] **Step 4.6 — Add the viewing banner to the sticky bar**

In the `stickyBar` JSX, add the banner **between `<div className={styles.controls}>` and `{days.length > 0 && ...}`**:

```tsx
{value.userId && (() => {
  const user = crewWithPicks.find((u) => u.id === value.userId);
  if (!user) return null;
  return (
    <div className={styles.viewingBanner}>
      <Avatar size={28} src={user.avatar_url} initial={user.display_name.charAt(0).toUpperCase()} />
      <div className={styles.viewingBannerInfo}>
        <div className={styles.viewingBannerLabel}>{t('viewingPicksOf')}</div>
        <div className={styles.viewingBannerName}>{user.display_name}</div>
      </div>
      <span className={styles.viewingBannerCount}>
        {t('verBandasCount', { count: filteredCount })}
      </span>
    </div>
  );
})()}
```

- [ ] **Step 4.7 — Build check**

```bash
rtk npm run build 2>&1 | head -40
```

Expected: no TypeScript errors. The build may warn about `crewWithPicks` not yet passed from `LineupPage` — that's fine, it's just a prop.

- [ ] **Step 4.8 — Commit**

```bash
rtk git add src/components/BandFilters.tsx
rtk git commit -m "feat(36.A): add user picker section in drawer and viewing banner in sticky bar"
```

---

## Task 5 — BandCard: `sharedPick` prop + "Você ✓" badge

**Files:**
- Modify: `src/components/BandCard.tsx`
- Modify: `src/components/BandCard.module.css`

- [ ] **Step 5.1 — Add CSS for the badge and shared border**

Append to `src/components/BandCard.module.css`:

```css
/* ============================================================
   SHARED PICK MARKER (crew picks browser — Phase 36.A)
   ============================================================ */
.cardSharedPick {
  border-color: var(--signal-ok-muted);
}

.sharedPickBadge {
  font-family: var(--font-mono);
  font-size: 8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--signal-ok);
  line-height: 1;
  white-space: nowrap;
}
```

- [ ] **Step 5.2 — Add `sharedPick` to `BandCardProps`**

In `src/components/BandCard.tsx`, add to the `BandCardProps` type (after `ratingStats`):

```ts
/** When true, renders "Você ✓" badge — only used in crew-picks-browser mode */
sharedPick?: boolean;
```

Add `sharedPick = false` to the destructured props in the `BandCard` function signature (after `ratingStats`):

```ts
sharedPick = false,
```

- [ ] **Step 5.3 — Apply the shared border class**

In the `BandCard` function, find the `<button` or `<div` that applies the card classes (it renders `className` with `styles.card`, variant class, conflict class, etc.). Add `cardSharedPick` conditionally:

```tsx
className={[
  styles.card,
  getVariantClass(variant),
  getConflictCardClass(conflict),
  isBandEnded ? styles.cardEnded : '',
  sharedPick ? styles.cardSharedPick : '',
  interactive ? '' : styles.cardStatic,
].filter(Boolean).join(' ')}
```

Check the exact class-joining pattern in the current code and follow it.

- [ ] **Step 5.4 — Render the badge below the pick star**

Locate the `PickButton` rendering section (inside the card's pick column, conditionally rendered when `showPick`). After the `<PickButton .../>` call, add:

```tsx
{sharedPick && (
  <span className={styles.sharedPickBadge}>{t('youAlsoPicked')}</span>
)}
```

This badge only renders when `sharedPick` is true, so no regression in any other page.

- [ ] **Step 5.5 — Build check**

```bash
rtk npm run build 2>&1 | head -40
```

Expected: clean build.

- [ ] **Step 5.6 — Commit**

```bash
rtk git add src/components/BandCard.tsx src/components/BandCard.module.css
rtk git commit -m "feat(36.A): add sharedPick prop and você também badge to BandCard"
```

---

## Task 6 — LineupPage: wire everything together

**Files:**
- Modify: `src/pages/LineupPage.tsx`

- [ ] **Step 6.1 — Add new imports**

Add to the import block at the top of `LineupPage.tsx`:

```ts
import { useBandAttendees } from '../hooks/useBandAttendees';
import { useCrewUsersCache } from '../hooks/useSocialSnapshotSpecs';
import type { CrewUser } from '../types';
```

- [ ] **Step 6.2 — Add new hook calls inside `LineupPage`**

After the existing `const pendingBandIds = useOfflinePendingBandIds();` line, add:

```ts
const attendeesByBand = useBandAttendees();
const allCrewUsers = useCrewUsersCache() ?? [];
```

- [ ] **Step 6.3 — Derive `picksByUserId` and `crewWithPicks`**

After `allCrewUsers`, add two memos:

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

const crewWithPicks = useMemo<CrewUser[]>(
  () =>
    allCrewUsers
      .filter((u) => u.id !== userId && (picksByUserId.get(u.id)?.size ?? 0) > 0)
      .sort((a, b) => a.display_name.localeCompare(b.display_name)),
  [allCrewUsers, userId, picksByUserId],
);
```

- [ ] **Step 6.4 — Update `filtered` to pass the user pick set**

Replace:

```ts
const filtered = useMemo(
  () => filterBands(bands, filters, currentTime),
  [bands, filters, currentTime],
);
```

With:

```ts
const viewedUserPickIds = filters.userId ? picksByUserId.get(filters.userId) : undefined;

const filtered = useMemo(
  () => filterBands(bands, filters, currentTime, viewedUserPickIds),
  [bands, filters, currentTime, viewedUserPickIds],
);
```

- [ ] **Step 6.5 — Pass `crewWithPicks` to `BandFilters`**

Update the `<BandFilters ...>` call:

```tsx
<BandFilters
  value={filters}
  onChange={setFilters}
  days={festivalDays}
  stages={stages}
  genres={genres}
  filteredCount={filtered.length}
  crewWithPicks={crewWithPicks}
/>
```

- [ ] **Step 6.6 — Add `sharedPick` to `DuckableBandCard`**

Update the `DuckableBandCard` props type to include `sharedPick`:

```ts
function DuckableBandCard({
  band,
  isPicked,
  isLive,
  userId,
  sharedPick,
  ...rest
}: {
  band: Band;
  isPicked: boolean;
  isLive: boolean;
  userId: string | null;
  sharedPick?: boolean;
  count: number;
  onToggle: () => void;
  onClick: () => void;
  pending: boolean;
  isBandEnded: boolean;
  showDayLabel?: boolean;
}) {
```

Pass it through to `BandCard` inside `DuckableBandCard`:

```tsx
return (
  <BandCard
    band={band}
    isPicked={isPicked}
    onDuck={canDuck ? quack : undefined}
    duckCooldownUntil={isOnCooldown && cooldownUntil ? cooldownUntil : undefined}
    sharedPick={sharedPick}
    {...rest}
  />
);
```

- [ ] **Step 6.7 — Pass `sharedPick` per band in the rendered list**

In the `{filtered.map((band) => { ... })}` block, derive `sharedPick` and pass it:

```tsx
{filtered.map((band) => {
  const isLive =
    new Date(band.start_time) <= currentTime &&
    currentTime < new Date(band.end_time);
  const sharedPick =
    filters.userId !== null &&
    viewedUserPickIds !== undefined &&
    pickedIds.has(band.id);
  return (
    <DuckableBandCard
      key={band.id}
      band={band}
      isPicked={pickedIds.has(band.id)}
      isLive={isLive}
      userId={userId}
      sharedPick={sharedPick}
      count={pickCounts[band.id] ?? 0}
      onToggle={() => togglePick(band.id)}
      onClick={() => togglePick(band.id)}
      pending={pendingBandIds.has(band.id)}
      isBandEnded={new Date(band.end_time) < currentTime}
      showDayLabel={filters.day === null}
    />
  );
})}
```

- [ ] **Step 6.8 — Full build + test**

```bash
rtk npm run build && rtk npm test
```

Expected: clean build, all tests green.

- [ ] **Step 6.9 — Commit**

```bash
rtk git add src/pages/LineupPage.tsx
rtk git commit -m "feat(36.A): wire picksByUserId, crewWithPicks, and sharedPick into LineupPage"
```

---

## Task 7 — i18n: 4 new keys × 4 locales

**Files:**
- Modify: `src/i18n/br.json`
- Modify: `src/i18n/en.json`
- Modify: `src/i18n/es.json`
- Modify: `src/i18n/de.json`

- [ ] **Step 7.1 — Add keys to each locale's `SchedulePage` namespace**

In each file, find the `"SchedulePage"` object and add the four new keys. Add them anywhere in the object (alphabetical order is conventional).

**`src/i18n/br.json`:**
```json
"viraLata": "Vira-lata",
"viewingPicksOf": "Picks de",
"youAlsoPicked": "Você ✓",
"noPicksForUser": "{name} não tem picks"
```

**`src/i18n/en.json`:**
```json
"viraLata": "Crew member",
"viewingPicksOf": "Picks by",
"youAlsoPicked": "You too ✓",
"noPicksForUser": "{name} has no picks"
```

**`src/i18n/es.json`:**
```json
"viraLata": "Compañero",
"viewingPicksOf": "Picks de",
"youAlsoPicked": "Tú también ✓",
"noPicksForUser": "{name} no tiene picks"
```

**`src/i18n/de.json`:**
```json
"viraLata": "Crew-Mitglied",
"viewingPicksOf": "Picks von",
"youAlsoPicked": "Du auch ✓",
"noPicksForUser": "{name} hat keine Picks"
```

- [ ] **Step 7.2 — Build check (catches missing key TypeScript errors)**

```bash
rtk npm run build 2>&1 | head -40
```

Expected: clean build.

- [ ] **Step 7.3 — Commit**

```bash
rtk git add src/i18n/br.json src/i18n/en.json src/i18n/es.json src/i18n/de.json
rtk git commit -m "feat(36.A): add i18n keys for crew picks browser (4 locales)"
```

---

## Task 8 — Design System + PHASES.md

**Files:**
- Modify: `public/vira-lata-ds.html`
- Modify: `PHASES.md`

- [ ] **Step 8.1 — Update `public/vira-lata-ds.html`**

Read the `#ds-manifest` JSON block first to find the correct anchor for §04 (Band Card) and §06 (Filter / Search). Add documentation for:

1. **User Pill** (in the filter components section): avatar (24 px) + name (`max-width: 15ch`, ellipsis) + active state (`accent-soft` bg, `accent` border).
2. **Viewing Banner** (in filter section): row with avatar (28 px), "Vendo picks de" label, `font-display` name, band count. No dismiss button.
3. **Shared Pick Badge** (in Band Card section): `sharedPickBadge` class, `signal-ok` color, 8 px mono, "Você ✓" text below star. Card border tints to `signal-ok-muted` via `cardSharedPick`.

Update the `#ds-manifest` JSON to reflect the new components.

- [ ] **Step 8.2 — Update `PHASES.md`**

Replace the "No active phased work" line with:

```markdown
## Phase 36.A — Crew Picks Browser

**Status:** In progress

**Goal:** Let any vira-lata browse another crew member's picked bands from the schedule page, with a comparison layer showing shared picks.

**Spec:** `docs/superpowers/specs/2026-06-05-crew-picks-browser-design.md`

### Deliverables

- [ ] `BandFilterValue.userId` field + storage safety
- [ ] `filterBands(bands, filters, now, userPickIds?)` optional param
- [ ] "Vira-lata" drawer section: avatar pill row, horizontal scroll, single-select, 15-char name trim
- [ ] Viewing banner: "Vendo picks de / NAME · N bandas" (no clear — global LIMPAR handles it)
- [ ] `BandCard.sharedPick` prop: teal "Você ✓" badge below star + teal card border
- [ ] `LineupPage` wiring: `picksByUserId` derivation, `crewWithPicks`, `sharedPick` per band
- [ ] i18n: 4 keys × 4 locales
- [ ] Design System updated

### Acceptance Criteria

- [ ] Selecting a user in the drawer shows only their picked bands
- [ ] Viewing banner appears while filter is active; global LIMPAR clears it
- [ ] Other filters (day, stage, genre) still work on top of the user filter
- [ ] `userId` is not persisted to localStorage
- [ ] Shared bands show teal "Você ✓" badge
- [ ] Crew members with 0 picks do not appear in the picker
- [ ] Current user does not appear in the picker
- [ ] Works fully offline
- [ ] All 4 i18n keys present in br/en/es/de
- [ ] Design System updated

### Stretch — Phase 36.B (separate)

Tappable avatars everywhere → user peek bottom sheet → "Ver no lineup" CTA.
```

- [ ] **Step 8.3 — Final build + full test run**

```bash
rtk npm run build && rtk npm test
```

Expected: clean build, all tests green.

- [ ] **Step 8.4 — Commit**

```bash
rtk git add public/vira-lata-ds.html PHASES.md
rtk git commit -m "feat(36.A): update DS and PHASES.md for crew picks browser"
```

---

## Manual Testing Checklist

After all tasks are complete, verify in the browser:

1. Open `/schedule` → tap FILTROS → scroll drawer to "Vira-lata" section → avatar pills visible
2. Tap a crew member's pill → drawer closes → viewing banner appears with their name + band count
3. Band list now shows only that user's picks; day tabs, stage, genre filters still narrow it further
4. Bands you also picked show "Você ✓" teal badge and teal card border
5. Tap LIMPAR (controls row) → user filter clears, viewing banner disappears, all bands back
6. Navigate away and back to `/schedule` → no user filter re-applied (not persisted)
7. Crew members with 0 picks do not appear in the drawer
8. Go to DevTools → Network → Offline → repeat steps 1–5 → all works from IDB
