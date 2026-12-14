# Design: Feature Flags Module + useNowData Split

**Date:** 2026-06-09  
**Scope:** Two independent refactors, to be executed in order (Candidate 1 → Candidate 3)  
**Source:** Architecture review `docs/superpowers/arch_problems/architecture-review-20260609.html`  
**Candidate 2** (presencePolicy seam) was implemented in a prior session.

---

## Candidate 1 — `featureFlags` unified module

### Problem

`src/lib/appSettings.ts` exports 8 named functions (4 get + 4 set pairs). Every pair performs the same pattern: fetch the settings row, read one column, return a default on error (for getters); fetch the row id, upsert one column + `updated_at` (for setters). Adding a new flag copies ~25 lines of boilerplate and adds two more named exports every caller must know about. Each flag also has its own default value (`true`/`true`/`true`/`false`) scattered across four separate catch blocks.

### Solution

**Phase 1 (this refactor):** Create `src/lib/featureFlags.ts` as the unified implementation. Keep `src/lib/appSettings.ts` as a thin-wrapper barrel — zero call-site changes.

**Phase 2 (follow-up commit):** Migrate the 8 external call sites to the new `featureFlags` API and delete the wrapper barrel.

### `featureFlags.ts` interface

```ts
type FlagKey =
  | 'registration_enabled'
  | 'duck_enabled'
  | 'playlist_testing'
  | 'moshsplit_enabled';

const FLAG_DEFAULTS: Record<FlagKey, boolean> = {
  registration_enabled: true,   // fail-open: network failure never locks users out
  duck_enabled:         true,   // fail-open: duck stays available offline
  playlist_testing:     true,   // fail-safe: true = restricted mode
  moshsplit_enabled:    false,  // fail-hidden: feature stays hidden on error
};

const featureFlags = {
  get(key: FlagKey): Promise<boolean>,
  set(key: FlagKey, value: boolean): Promise<void>,
  getAll(): Promise<Record<FlagKey, boolean>>,
};
```

**`get(key)`** — single `select(key)` from `app_settings`, returns `FLAG_DEFAULTS[key]` on any error.

**`set(key, value)`** — fetches the row id once, then upserts `{ [key]: value, updated_at: now }`. Throws on failure (same contract as existing setters).

**`getAll()`** — single `select('*')` fetch, applies defaults for any missing/null columns. The `FeatureFlagsSection` in `ProfilePage` currently fires 4 sequential reads; this collapses them to one.

### Wrapper barrel (`appSettings.ts` after Phase 1)

```ts
import { featureFlags } from './featureFlags';

export const getRegistrationEnabled = () => featureFlags.get('registration_enabled');
export const setRegistrationEnabled = (v: boolean) => featureFlags.set('registration_enabled', v).then(() => true as const);
export const getDuckEnabled         = () => featureFlags.get('duck_enabled');
export const setDuckEnabled         = (v: boolean) => featureFlags.set('duck_enabled', v).then(() => true as const);
export const getPlaylistTesting     = () => featureFlags.get('playlist_testing');
export const setPlaylistTesting     = (v: boolean) => featureFlags.set('playlist_testing', v).then(() => true as const);
export const getMoshSplitEnabled    = () => featureFlags.get('moshsplit_enabled');
export const setMoshSplitEnabled    = (v: boolean) => featureFlags.set('moshsplit_enabled', v).then(() => true);
```

### Files affected (Phase 1)

| Action | File |
|--------|------|
| Create | `src/lib/featureFlags.ts` |
| Replace body | `src/lib/appSettings.ts` (becomes wrapper barrel) |

### Files affected (Phase 2 — follow-up)

All 9 external callers swap named imports for `featureFlags.get/set`. Setter wrappers' `.then(() => true)` shim is removed; the test assertion in `duckKillswitch.test.tsx` is updated to `resolves.toBeUndefined()` (or the assertion is dropped).

- `src/pages/RegisterPage.tsx`
- `src/pages/LoginPage.tsx`
- `src/pages/ProfilePage.tsx`
- `src/components/PlaylistLaunchButton.tsx`
- `src/components/profile/FeatureFlagsSection.tsx`
- `src/contexts/DuckEnabledContext.tsx`
- `src/__tests__/registration.test.tsx`
- `src/__tests__/login.test.tsx`
- `src/__tests__/duckKillswitch.test.tsx`

### Benefits

- **Locality:** all flag fetch/error/default logic in one place; a DB schema change updates one module.
- **Leverage:** adding a new flag = add one key to `FlagKey` + one entry in `FLAG_DEFAULTS`. No new functions.
- **Performance:** `getAll()` collapses multi-flag pages from N reads to 1.
- **Testability:** mock one object (`featureFlags`) instead of 10 named functions.

---

## Candidate 3 — `useNowData` composition split

### Problem

`useNowData` (~234 lines) manages three independent concerns inline alongside its role as a data composer:

1. **Skip/undo state machine** — two timers (`undoTimerId`, `commitTimerRef`), `pendingWeakSkipRef`, `commitWeakSkip`, `clearSkipTimers`, `handleSkip`, `handleUndo`. The race condition (pick → skip → undo → skip again within the timer window) is not independently testable.
2. **Presence auto-sync effects** — two `useEffect`s that call `presenceService.validateAndAutoCheckout` and `presenceService.autoClearCampingOnCurrentBand` as fire-and-forget side effects.
3. **Data composition** (the intended job) — `useSocialSnapshot`, `useNowPlans`, `useNowCache`, `useMetalPlaceConfig`, `useLiveBandTestConfig`.

### Solution

Extract concerns 1 and 2 into focused sub-hooks. `useNowData` becomes a thin composer. The `NowData` return type and `RightNowPage.tsx` are unchanged.

### New hook: `useSkipUndo`

**File:** `src/hooks/useSkipUndo.ts`

```ts
function useSkipUndo(
  myPlan: LivePlan,
  userId: string | null,
): {
  undoState: { bandId: string; bandName: string } | null;
  handleSkip: () => Promise<void>;
  handleUndo: () => Promise<void>;
}
```

Owns internally:
- `usePickActions(userId)` — `unpickBand` and `pickBand` are only used by the skip/undo machine, so they move in here.
- Both timers (`undoTimerId` state + `commitTimerRef` ref)
- `pendingWeakSkipRef`
- `commitWeakSkip` and `clearSkipTimers` callbacks
- `handleSkip` and `handleUndo` callbacks
- Timer cleanup effects

Testable in isolation: pass a mock `myPlan` and `userId`, assert `undoState` transitions and that `unpickBand`/`pickBand` are called with correct timing.

### New hook: `usePresenceAutoSync`

**File:** `src/hooks/usePresenceAutoSync.ts`

```ts
function usePresenceAutoSync(params: {
  userId: string | null;
  metalPlaceConfig: MetalPlaceConfig | null;
  isCamping: boolean;
  myRawPlanStatus: string;
  isMetalPlaceWindowActive: boolean;
}): void
```

Owns the two fire-and-forget effects:
- `presenceService.validateAndAutoCheckout(metalPlaceConfig, userId)` on `[metalPlaceConfig, userId, isMetalPlaceWindowActive]`
- `presenceService.autoClearCampingOnCurrentBand(userId, isCamping, myRawPlanStatus)` on `[userId, isCamping, myRawPlanStatus]`

Returns nothing. Mirrors the pattern of `SyncOrchestration` encapsulating sync side effects.

### `useNowData` after split (~90 lines)

```ts
export function useNowData(): NowData {
  // auth + clock
  const { session, user } = useAuth();
  const now = useNow(30_000);

  // data composition (unchanged)
  const { snapshot: social, crewUsers, presence, picks, bands: rawBands, loading: socialLoading } = useSocialSnapshot(now);
  const { latestAnnouncement, cacheLoading: announcementLoading } = useNowCache();
  const metalPlaceConfig = useMetalPlaceConfig();
  const liveBandTestConfig = useLiveBandTestConfig();
  const { isMetalPlaceWindowActive, liveTestBand, myRawPlan, isFriend, isCamping,
          isAtMetalPlace, presenceValue, myPlan, crewPlans, crewGroups, duckBandId } = useNowPlans({ ... });

  // sub-hooks (extracted concerns)
  const { undoState, handleSkip, handleUndo } = useSkipUndo(myPlan, userId);
  usePresenceAutoSync({ userId, metalPlaceConfig, isCamping, myRawPlanStatus: myRawPlan.status, isMetalPlaceWindowActive });

  // simple inline derivations (stay here — no state, no effects)
  const handlePresenceChange = useCallback(async (nextValue) => {
    if (!userId) return;
    await presenceService.applyPresenceToggle(userId, nextValue, { myRawPlanStatus: myRawPlan.status, isAtMetalPlace, isCamping });
  }, [userId, myRawPlan.status, isAtMetalPlace, isCamping]);

  const nextBand = useMemo(() => { ... }, [picks, bands, myPlan.status, userId, now]);

  const { quack: duckQuack, cooldownUntil: duckCooldownUntil } = useDuckQuack(userId, duckBandId);

  return { ...all 22 NowData fields... };
}
```

`handlePresenceChange` stays inline — it's a single `useCallback` wrapping one service call with no state.

### Files affected

| Action | File |
|--------|------|
| Create | `src/hooks/useSkipUndo.ts` |
| Create | `src/hooks/usePresenceAutoSync.ts` |
| Modify | `src/hooks/useNowData.ts` (thin composer) |
| No change | `src/pages/RightNowPage.tsx` |
| No change | `src/__tests__/useNowData.test.ts` |

### Benefits

- **Locality:** skip/undo timer race condition lives in one file; changing weak-skip behavior can't accidentally break presence logic.
- **Leverage:** `useSkipUndo` reusable if a future "mini now" widget needs the same timer machine.
- **Testability:** skip state machine (pick → skip → undo → skip within window) independently unit-testable.
- **Readability:** `useNowData` reads as a composer of named responsibilities, not an implementation.

---

## Execution order

1. **Candidate 1, Phase 1** — create `featureFlags.ts`, replace `appSettings.ts` body with wrappers. Build + tests green. Commit.
2. **Candidate 3** — create `useSkipUndo.ts` + `usePresenceAutoSync.ts`, thin-down `useNowData.ts`. Build + tests green. Commit.
3. **Candidate 1, Phase 2** (follow-up) — migrate 9 callers to `featureFlags` API, delete wrapper exports. Commit.

---

## Out of scope

- Candidates 4, 5, 6 from the architecture review are not part of this spec.
- No DB migrations, no Supabase Edge Function changes, no new feature flags added.
- No changes to `NowData` type shape or `RightNowPage` props.
