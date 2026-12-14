# Badge live vest flag + 2026 off live vest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an app-wide godlike `badges_enabled` hide/show for the live vest (default off), take `year: 2026` badges off the live vest without rewriting the badge engine, clarify Previously Achieved headings, and list Phase 52 (multi-festival badges) as next in `PHASES.md` without implementing it.

**Architecture:** New `app_settings.badges_enabled` column (fail-hidden) + `BadgesEnabledProvider` (same family as duck, default **false** while loading). Live vest listing changes only in `isLiveVestBadge()`: evergreen (`year == null`) only. `getCurrentFestivalYear()` stays max registry year for consolidate/test admin. `evaluateBadge`, `BADGES[]` 2026 rows, persist, and Edge Functions stay.

**Tech Stack:** React 18 + Vite, Vitest, Supabase Postgres (`app_settings` RLS already anyone-read / godlike-update), existing `src/lib/featureFlags.ts`.

**Spec:** `docs/superpowers/specs/2026-09-05-badge-flag-and-multifestival-design.md` (gitignored local scratch).

**Out of this plan:** Phase 52 implementation, engine/condition rewrite, deleting 2026 registry/PNG/i18n, wiping `user_badge_history`, `festival:reset`, Phase 51, adding a vest to `PlanningNowView` (it has none today).

---

## File map

| File | Role |
|---|---|
| `supabase/migrations/20260905000001_app_settings_badges_enabled.sql` | Add `badges_enabled boolean not null default false` |
| `src/lib/supabase.types.ts` | `app_settings` Row/Insert/Update |
| `src/lib/featureFlags.ts` | `FlagKey` + defaults + `getAll` select |
| `src/lib/appSettings.ts` | `getBadgesEnabled` / `setBadgesEnabled` |
| `src/contexts/BadgesEnabledContext.tsx` | Boot fetch + `useBadgesEnabled` / `useRefreshBadgesEnabled` |
| `src/App.tsx` | Mount provider beside duck (inside `ActiveFestivalProvider`) |
| `src/services/badges/currentFestivalYear.ts` | Evergreen-only `isLiveVestBadge` |
| `src/components/profile/FeatureFlagsSection.tsx` | Badges pill; optional duck row |
| `src/components/profile/GodlikeAdminPanel.tsx` | Always mount flags (not behind Duck) |
| `src/pages/ProfilePage.tsx` | Gate `#vest` / `BadgesDisplay` |
| `src/pages/RightNowPage.tsx` | Gate vest in `LiveNowView` only |
| `src/components/profile/EditProfileForm.tsx` | Gate vest pickers |
| `src/i18n/GodlikeAdmin_*.json` | Toggle copy |
| `src/i18n/ProfilePage_*.json` | `badgeHistoryYear` |
| `PHASES.md` | Phase 51 unchanged; append Phase 52 sketch |
| Wiki + `public/vira-lata-ds.html` | Live-year gate, flag, archive copy |

`BadgesDisplay.tsx` / `TestBadgeSection.tsx` already call `isLiveVestBadge` — no listing-logic change there after Task 1.

---

### Task 1: Evergreen-only live vest filter

**Files:**
- Modify: `src/services/badges/currentFestivalYear.ts`
- Test: `src/__tests__/currentFestivalYear.test.ts`

- [ ] **Step 1: Write the failing tests**

Replace the `isLiveVestBadge` describe in `src/__tests__/currentFestivalYear.test.ts` with:

```typescript
describe('isLiveVestBadge', () => {
  it('includes evergreen badges without year', () => {
    const evergreen = BADGES.find((b) => b.year == null);
    expect(evergreen).toBeDefined();
    expect(isLiveVestBadge(evergreen!)).toBe(true);
  });

  it('excludes year-tagged badges including current registry max year', () => {
    const yearBadge = BADGES.find((b) => b.year === getCurrentFestivalYear());
    expect(yearBadge).toBeDefined();
    expect(isLiveVestBadge(yearBadge!)).toBe(false);
    expect(isLiveVestBadge({
      slug: 'old-year',
      imagePath: '/badges/badge_old.png',
      labelKey: 'badgeOld',
      descriptionKey: 'badgeOldDescription',
      condition: { type: 'assigned' as const },
      year: 2026,
    })).toBe(false);
  });

  it('filterLiveVestBadges keeps only evergreen', () => {
    const filtered = filterLiveVestBadges(BADGES);
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((b) => b.year == null)).toBe(true);
    expect(filtered.some((b) => b.year === getCurrentFestivalYear())).toBe(false);
  });
});
```

Keep the existing `getCurrentFestivalYear` test that expects **2026**.

- [ ] **Step 2: Run test to verify it fails**

Run: `rtk npx vitest run src/__tests__/currentFestivalYear.test.ts`

Expected: FAIL — `includes current festival year badges only` still in file or new cases expect `false` while `isLiveVestBadge` still returns `true` for 2026.

- [ ] **Step 3: Write minimal implementation**

In `src/services/badges/currentFestivalYear.ts` keep `getCurrentFestivalYear()` unchanged. Change:

```typescript
/** Live vest: evergreen only until Phase 52 restores a live festival-year cycle. */
export function isLiveVestBadge(badge: BadgeConfig): boolean {
  return badge.year == null;
}
```

Do not edit `engine.ts` or `registry.ts`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `rtk npx vitest run src/__tests__/currentFestivalYear.test.ts src/__tests__/badges.test.ts`

Expected: PASS. Engine tests must still pass (full registry evaluation unchanged).

- [ ] **Step 5: Commit**

```bash
rtk git add src/services/badges/currentFestivalYear.ts src/__tests__/currentFestivalYear.test.ts
rtk git commit -m "$(cat <<'EOF'
Stop listing year-tagged badges on the live vest.

Keep getCurrentFestivalYear() as registry max for consolidate/admin.

EOF
)"
```

---

### Task 2: `badges_enabled` column + featureFlags

**Files:**
- Create: `supabase/migrations/20260905000001_app_settings_badges_enabled.sql`
- Modify: `src/lib/featureFlags.ts`, `src/lib/appSettings.ts`, `src/lib/supabase.types.ts`
- Test: `src/__tests__/featureFlags.test.ts`

- [ ] **Step 1: Extend failing `featureFlags` tests**

In `src/__tests__/featureFlags.test.ts`:

1. Add after the moshsplit error default test:

```typescript
  it('returns FLAG_DEFAULT (false) for badges_enabled when Supabase errors', async () => {
    mocks.mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'network' } });
    await expect(featureFlags.get('badges_enabled')).resolves.toBe(false);
  });
```

2. In `getAll()` success fixture and `toEqual`, add `badges_enabled: false` (or a stored `true` in the success row and expect `true`).

3. In `returns all FLAG_DEFAULTS when Supabase errors`, add `badges_enabled: false`.

4. In null-columns test, add `badges_enabled: null` on data and `expect(result.badges_enabled).toBe(false)`.

- [ ] **Step 2: Run test to verify it fails**

Run: `rtk npx vitest run src/__tests__/featureFlags.test.ts`

Expected: FAIL — TypeScript/`get` reject unknown key `badges_enabled`.

- [ ] **Step 3: Migration + types + flags**

Create `supabase/migrations/20260905000001_app_settings_badges_enabled.sql`:

```sql
-- App-wide live vest hide/show. Default false: vest hidden until godlike enables.
-- Inherits existing RLS: app_settings_select (anyone reads),
-- app_settings_update (godlike sfilizzola@gmail.com only).

alter table public.app_settings
  add column if not exists badges_enabled boolean not null default false;

update public.app_settings
  set badges_enabled = false
  where badges_enabled is null;
```

`src/lib/featureFlags.ts`:

```typescript
export type FlagKey =
  | 'registration_enabled'
  | 'duck_enabled'
  | 'playlist_testing'
  | 'moshsplit_enabled'
  | 'badges_enabled';

const FLAG_DEFAULTS: Record<FlagKey, boolean> = {
  registration_enabled: true,
  duck_enabled: true,
  playlist_testing: true,
  moshsplit_enabled: false,
  badges_enabled: false, // fail-hidden: vest stays off on error
};
```

In `getAll()`, extend `.select(...)` with `badges_enabled` and map `data.badges_enabled ?? FLAG_DEFAULTS.badges_enabled`.

`src/lib/appSettings.ts` add:

```typescript
export const getBadgesEnabled = () => featureFlags.get('badges_enabled');
export const setBadgesEnabled = (v: boolean) =>
  featureFlags.set('badges_enabled', v).then(() => true as const);
```

`src/lib/supabase.types.ts` — add `badges_enabled: boolean` to `app_settings` Row; optional on Insert/Update.

- [ ] **Step 4: Run tests**

Run: `rtk npx vitest run src/__tests__/featureFlags.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
rtk git add supabase/migrations/20260905000001_app_settings_badges_enabled.sql src/lib/featureFlags.ts src/lib/appSettings.ts src/lib/supabase.types.ts src/__tests__/featureFlags.test.ts
rtk git commit -m "$(cat <<'EOF'
Add app_settings.badges_enabled defaulting to off.

EOF
)"
```

---

### Task 3: `BadgesEnabledProvider`

**Files:**
- Create: `src/contexts/BadgesEnabledContext.tsx`
- Create: `src/__tests__/badgesEnabled.test.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Write failing provider tests**

Create `src/__tests__/badgesEnabled.test.tsx` mirroring `duckKillswitch.test.tsx` probes, but **fail-hidden**:

- Mock `../lib/supabase` the same `vi.hoisted` from/select/single pattern (copy from `src/__tests__/featureFlags.test.ts`).
- Do **not** mock `useActiveFestival` (this provider must not depend on Festival features).

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor, act } from '@testing-library/react';
import { useEffect } from 'react';

const mocks = vi.hoisted(() => {
  const mockSingle = vi.fn();
  const mockLimit = vi.fn(() => ({ single: mockSingle }));
  const mockSelect = vi.fn(() => ({ limit: mockLimit }));
  const mockFrom = vi.fn(() => ({ select: mockSelect }));
  return { mockFrom, mockSingle, mockSelect };
});

vi.mock('../lib/supabase', () => ({
  supabase: { from: mocks.mockFrom },
}));

import {
  BadgesEnabledProvider,
  useBadgesEnabled,
  useRefreshBadgesEnabled,
} from '../contexts/BadgesEnabledContext';

function ProbeEnabled({ onValue }: { onValue: (v: boolean) => void }) {
  const enabled = useBadgesEnabled();
  useEffect(() => {
    onValue(enabled);
  }, [enabled, onValue]);
  return null;
}

function ProbeRefresh({ refReceiver }: { refReceiver: (fn: () => Promise<void>) => void }) {
  const refresh = useRefreshBadgesEnabled();
  useEffect(() => {
    refReceiver(refresh);
  }, [refresh, refReceiver]);
  return null;
}

describe('BadgesEnabledProvider', () => {
  beforeEach(() => vi.clearAllMocks());

  it('stays false while loading and after fetch false', async () => {
    mocks.mockSingle.mockResolvedValueOnce({
      data: { badges_enabled: false },
      error: null,
    });
    const observed: boolean[] = [];
    render(
      <BadgesEnabledProvider>
        <ProbeEnabled onValue={(v) => observed.push(v)} />
      </BadgesEnabledProvider>,
    );
    await waitFor(() => {
      expect(observed[observed.length - 1]).toBe(false);
    });
    expect(observed.every((v) => v === false)).toBe(true);
  });

  it('flips to true after fetch resolves true', async () => {
    mocks.mockSingle.mockResolvedValueOnce({
      data: { badges_enabled: true },
      error: null,
    });
    const observed: boolean[] = [];
    render(
      <BadgesEnabledProvider>
        <ProbeEnabled onValue={(v) => observed.push(v)} />
      </BadgesEnabledProvider>,
    );
    await waitFor(() => {
      expect(observed[observed.length - 1]).toBe(true);
    });
  });

  it('stays false if the initial fetch fails', async () => {
    mocks.mockSingle.mockRejectedValueOnce(new Error('offline'));
    const observed: boolean[] = [];
    render(
      <BadgesEnabledProvider>
        <ProbeEnabled onValue={(v) => observed.push(v)} />
      </BadgesEnabledProvider>,
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(observed.every((v) => v === false)).toBe(true);
  });

  it('refresh() picks up an admin toggle in the same session', async () => {
    mocks.mockSingle
      .mockResolvedValueOnce({ data: { badges_enabled: false }, error: null })
      .mockResolvedValueOnce({ data: { badges_enabled: true }, error: null });
    const observed: boolean[] = [];
    let refresh: () => Promise<void> = async () => {};
    render(
      <BadgesEnabledProvider>
        <ProbeEnabled onValue={(v) => observed.push(v)} />
        <ProbeRefresh refReceiver={(fn) => { refresh = fn; }} />
      </BadgesEnabledProvider>,
    );
    await waitFor(() => expect(observed[observed.length - 1]).toBe(false));
    await act(async () => {
      await refresh();
    });
    await waitFor(() => expect(observed[observed.length - 1]).toBe(true));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `rtk npx vitest run src/__tests__/badgesEnabled.test.tsx`

Expected: FAIL — module not found.

- [ ] **Step 3: Implement context + mount**

Create `src/contexts/BadgesEnabledContext.tsx`:

```tsx
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getBadgesEnabled } from '../lib/appSettings';

type BadgesEnabledContextValue = {
  badgesEnabled: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
};

const DEFAULT_VALUE: BadgesEnabledContextValue = {
  badgesEnabled: false,
  loading: true,
  refresh: async () => {},
};

const BadgesEnabledContext = createContext<BadgesEnabledContextValue>(DEFAULT_VALUE);

export function BadgesEnabledProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [badgesEnabled, setBadgesEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const value = await getBadgesEnabled();
    setBadgesEnabled(value);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh().catch(() => {
      setBadgesEnabled(false);
      setLoading(false);
    });
  }, [refresh]);

  const contextValue = useMemo(
    () => ({ badgesEnabled, loading, refresh }),
    [badgesEnabled, loading, refresh],
  );

  return (
    <BadgesEnabledContext.Provider value={contextValue}>
      {children}
    </BadgesEnabledContext.Provider>
  );
}

export function useBadgesEnabled(): boolean {
  return useContext(BadgesEnabledContext).badgesEnabled;
}

export function useRefreshBadgesEnabled(): () => Promise<void> {
  return useContext(BadgesEnabledContext).refresh;
}

export { BadgesEnabledContext };
```

In `src/App.tsx`, import `BadgesEnabledProvider` and wrap **inside** `ActiveFestivalProvider`, **around** `DuckEnabledProvider` (or as a sibling wrapping the same children). Example:

```tsx
    <ActiveFestivalProvider>
      <BadgesEnabledProvider>
        <DuckEnabledProvider>
```

Close the extra tag next to the existing `DuckEnabledProvider` close.

- [ ] **Step 4: Run tests**

Run: `rtk npx vitest run src/__tests__/badgesEnabled.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
rtk git add src/contexts/BadgesEnabledContext.tsx src/__tests__/badgesEnabled.test.tsx src/App.tsx
rtk git commit -m "$(cat <<'EOF'
Add BadgesEnabledProvider with fail-hidden default.

EOF
)"
```

---

### Task 4: Godlike pill always visible

**Files:**
- Modify: `src/components/profile/FeatureFlagsSection.tsx`
- Modify: `src/components/profile/GodlikeAdminPanel.tsx`
- Modify: `src/i18n/GodlikeAdmin_en.json`, `GodlikeAdmin_br.json`, `GodlikeAdmin_es.json`, `GodlikeAdmin_de.json`

- [ ] **Step 1: Add i18n keys** (no test file for JSON)

`GodlikeAdmin_en.json` (place with other toggles):

```json
  "badgesToggle": "Live vest (patches)",
  "badgesToggleDescription": "Show or hide the live patches vest on /now and /profile. Previously Achieved archive stays visible. Off by default.",
  "badgesToggleError": "Update failed. Try again.",
```

BR: `"Colete ao vivo (patches)"` / `"Mostra ou esconde o colete de patches em /now e /perfil. Conquistas Anteriores continua visível. Desligado por padrão."` / `"Falha ao atualizar. Tente novamente."`

ES: `"Chaleco en vivo (parches)"` / `"Muestra u oculta el chaleco de parches en /now y /perfil. Logros Anteriores sigue visible. Desactivado por defecto."` / `"Error al actualizar. Inténtalo de nuevo."`

DE: `"Live-Weste (Patches)"` / `"Blendet die Live-Patch-Weste auf /now und /profil ein oder aus. Frühere Erfolge bleiben sichtbar. Standard: aus."` / `"Aktualisierung fehlgeschlagen. Erneut versuchen."`

- [ ] **Step 2: FeatureFlagsSection**

Add prop `showDuckToggle?: boolean` (default `true` only if you must; Godlike will pass explicitly).

State + effects + `handleToggleBadges` cloned from MoshSplit (use `getBadgesEnabled` / `setBadgesEnabled` / `useRefreshBadgesEnabled`). After successful set, `await refreshBadgesEnabled()`.

Pill ON means vest **visible** (`isOn={badgesFeatureEnabled}`), unlike playlist which inverts.

Render badges `FlagRow` **first** in the list (highest relevance to this work). Duck `FlagRow` only if `showDuckToggle`:

```tsx
        {showDuckToggle && (
        <FlagRow
          label={t('duckToggle')}
          hint={t('duckToggleDescription')}
          isOn={duckFeatureEnabled}
          isLoading={duckFeatureLoading}
          error={duckFeatureError}
          onToggle={handleToggleDuckFeature}
        />
        )}
```

Skip duck `useEffect` fetch when `!showDuckToggle` (guard in the effect).

- [ ] **Step 3: GodlikeAdminPanel**

Change flags mount from `{showDuckAdmin && ( <FeatureFlagsSection .../> )}` to **always**:

```tsx
            <FeatureFlagsSection
              t={t}
              showDuckToggle={showDuckAdmin}
              onDuckEnabledChange={setDuckFeatureEnabled}
            />
```

Leave Test Quack / duck-only admin behind `showDuckAdmin`. Leave `ConsolidateBadgesSection` and `TestBadgeSection` mounted (spec: admin tools stay).

- [ ] **Step 4: Typecheck**

Run: `rtk npx tsc --noEmit`

Expected: no errors from the new prop.

- [ ] **Step 5: Commit**

```bash
rtk git add src/components/profile/FeatureFlagsSection.tsx src/components/profile/GodlikeAdminPanel.tsx src/i18n/GodlikeAdmin_en.json src/i18n/GodlikeAdmin_br.json src/i18n/GodlikeAdmin_es.json src/i18n/GodlikeAdmin_de.json
rtk git commit -m "$(cat <<'EOF'
Expose live-vest flag in godlike tools even without Duck.

EOF
)"
```

---

### Task 5: Hide live vest + vest pickers when flag off

**Files:**
- Modify: `src/pages/ProfilePage.tsx`
- Modify: `src/pages/RightNowPage.tsx` (`LiveNowView` only)
- Modify: `src/components/profile/EditProfileForm.tsx`

- [ ] **Step 1: Gate UI**

`ProfilePage.tsx` `ProfileForm`: `const badgesEnabled = useBadgesEnabled();`

```tsx
      {badgesEnabled && (
        <section id="vest" className={styles.pfSection}>
          <BadgesDisplay user={user} />
        </section>
      )}
```

Do **not** wrap `BadgeHistorySection`.

`RightNowPage.tsx` `LiveNowView`: import `useBadgesEnabled`. Replace `{user && <BadgesDisplay user={user} />}` with `{user && badgesEnabled && <BadgesDisplay user={user} />}`.

Do not add `BadgesDisplay` to `PlanningNowView`.

`EditProfileForm.tsx`: `const badgesEnabled = useBadgesEnabled();` wrap the patches background **label block** (picker + layout toggle) so the “patches background” row disappears when off:

```tsx
        {badgesEnabled && (
        <div className={styles.label}>
          {t('patchesBackground')}
          <div className={pickerStyles.vestPrefsRow}>
            <PatchesBackgroundPicker t={t} />
            <PatchesLayoutToggle t={t} />
          </div>
        </div>
        )}
```

- [ ] **Step 2: Smoke tests that still compile**

Run: `rtk npx vitest run src/__tests__/RightNowPage.planning.test.tsx src/__tests__/badgesEnabled.test.tsx src/__tests__/currentFestivalYear.test.ts`

Expected: PASS (`PlanningNowView` still mocks `BadgesDisplay`; live vest gate does not affect that tree).

- [ ] **Step 3: Commit**

```bash
rtk git add src/pages/ProfilePage.tsx src/pages/RightNowPage.tsx src/components/profile/EditProfileForm.tsx
rtk git commit -m "$(cat <<'EOF'
Hide live vest and vest pickers when badges_enabled is off.

EOF
)"
```

---

### Task 6: Archive heading copy

**Files:**
- Modify: `src/i18n/ProfilePage_en.json`, `ProfilePage_br.json`, `ProfilePage_es.json`, `ProfilePage_de.json`

`BadgeHistorySection.tsx` already uses `t('badgeHistoryYear', { year })`. Change values only:

| Locale | New `badgeHistoryYear` |
|---|---|
| en | `Achieved in Wacken {year}` |
| br | `Conquistado no Wacken {year}` |
| es | `Logrado en Wacken {year}` |
| de | `Erreicht bei Wacken {year}` |

- [ ] **Step 1: Edit the four JSON files**

- [ ] **Step 2: Commit**

```bash
rtk git add src/i18n/ProfilePage_en.json src/i18n/ProfilePage_br.json src/i18n/ProfilePage_es.json src/i18n/ProfilePage_de.json
rtk git commit -m "$(cat <<'EOF'
Spell archive groups as Achieved in Wacken {year}.

EOF
)"
```

---

### Task 7: Phase 52 next in `PHASES.md` (do not implement)

**Files:**
- Modify: `PHASES.md`

- [ ] **Step 1: Keep Phase 51 as current.** After the Phase 51 block (before `## When completing a phase`), append:

```markdown
---

## Phase 52 — Multi-festival badges (next; do not start)

**Status:** Spec approved; **do not implement** until Phase 51 is done and this phase is planned in detail.

**Goal:** One badge engine. Catalog entries gain festival scope (`festivalId` / slug). Live vest (when `badges_enabled`) = evergreen + badges for the **Active Festival**. Wacken 2026 year-tagged defs become Wacken-2026-scoped or archive-only — do not copy that vest onto other festivals. Consolidation per festival instance. Archive headings generalize to **Achieved in {festival name} {year}**. Keep `badges_enabled` as the app-wide live-vest killswitch.

**Depends on:** Unphased live-vest flag + evergreen-only live listing (already shipped). Phase 51 does not block the spec; it blocks *starting* this phase.

**Locked approach:** Single engine + `festivalId` on `BadgeConfig`. Rejected: per-festival registry files; badges as Postgres rows.

**Out of scope unless reopened:** Postgres catalog, per-festival vest flags, persist/EF rewrite beyond new config fields, a second evaluator.

**Local spec (gitignored):** `docs/superpowers/specs/2026-09-05-badge-flag-and-multifestival-design.md` — wiki must still explain the intent without that path.

### Acceptance (draft — lock in `/brainstorming` + `/writing-plans` when this phase starts)

- [ ] Live vest = evergreen + Active Festival badges when flag ON
- [ ] Switching Active Festival swaps festival-layer patches only
- [ ] Wacken-grounds conditions are badge data, not global “app is Wacken”
- [ ] Archive grouping names the festival, not a bare year
- [ ] Offline vest from IDB + registry; consolidate still network-only
- [ ] Wiki + DS + changelog
```

Do not remove or rewrite Phase 51. Do not add now-work as a numbered phase.

- [ ] **Step 2: Commit**

```bash
rtk git add PHASES.md
rtk git commit -m "$(cat <<'EOF'
List Phase 52 multi-festival badges as next, unimplemented.

EOF
)"
```

---

### Task 8: Wiki, DS, changelog

**Files:**
- Modify: `docs/ai-wiki/badges.md` — live vest vs archive table; `isLiveVestBadge` = evergreen only; `badges_enabled`; archive heading; file table add `BadgesEnabledContext.tsx`
- Modify: `docs/ai-wiki/supabase-schema.md` — `badges_enabled` on `app_settings` SQL + column bullet (fail-hidden, godlike pill, not Realtime)
- Modify: `docs/ai-wiki/domain-model.md` — UserBadgeHistory business rule: live vest evergreen-only + flag
- Modify: `docs/ai-wiki/architecture.md` — feature flags bullet include `badges_enabled`
- Modify: `docs/ai-wiki/changelog.md` — dated **2026-09-05** unphased entry (do not call it Phase 51/52)
- Modify: `CONTEXT.md` if it still says live vest shows current year cycle / duplication with 2026 live+archive
- Modify: `public/vira-lata-ds.html` — Previously Achieved copy + live filter sentence + demo headings `Achieved in Wacken 2027` / `Achieved in Wacken 2026`; table cell Year heading; prepend changelog **v3.15**; bump `#ds-manifest` `"version"` to `"3.15"` (do not renumber sections)

Wiki bullets to insert (adapt to surrounding voice):

Live vest: `BadgesDisplay` only if `useBadgesEnabled()`; earned list `isLiveVestBadge` → `year == null`. `getCurrentFestivalYear()` still max registry year for consolidate. Year-2026 rows remain in `BADGES[]` for archive art/history, not live listing.

- [ ] **Step 1: Edit wiki + CONTEXT + DS**

- [ ] **Step 2: Full verification**

Run: `rtk npm test`

Expected: all green.

Run: `rtk npm run build`

Expected: success.

Apply migration on the linked local/dev project if you are verifying the flag against a real DB (`supabase db push` or SQL editor). Do **not** run production destructive seeds.

Manual (browser when executing): godlike profile — flags card visible with Duck off; toggle vest on `/profile` and `/now` live era; Previously Achieved still listed; heading **Achieved in Wacken 2026**; Test Badges earned list has no year chips.

- [ ] **Step 3: Commit**

```bash
rtk git add docs/ai-wiki/badges.md docs/ai-wiki/supabase-schema.md docs/ai-wiki/domain-model.md docs/ai-wiki/architecture.md docs/ai-wiki/changelog.md CONTEXT.md public/vira-lata-ds.html
rtk git commit -m "$(cat <<'EOF'
Document live-vest flag, evergreen-only listing, and Phase 52 intent.

EOF
)"
```

If `architecture.md` has no feature-flag sentence to patch, skip that file rather than inventing a new section.

---

## Spec coverage (self-review)

| Spec requirement | Task |
|---|---|
| `badges_enabled` default false, `featureFlags` | 2 |
| Provider, same-session refresh, fail-hidden | 3 |
| Godlike pill not nested under Duck | 4 |
| Vest off `/now` live + `/profile`; no empty `#vest` | 5 |
| Vest pickers hidden | 5 |
| Previously Achieved still shown | 5 (untouched) |
| Admin test/assign/consolidate stay | 4 |
| Evergreen-only `isLiveVestBadge`; engine untouched | 1 |
| `getCurrentFestivalYear()` still 2026 | 1 |
| Archive “Achieved in Wacken {year}” | 6 + 8 DS |
| Phase 51 current; Phase 52 next unimplemented | 7 |
| Wiki + changelog + DS | 8 |
| No Phase 52 code | all |
| Planning `/now` vest not added | 5 |
