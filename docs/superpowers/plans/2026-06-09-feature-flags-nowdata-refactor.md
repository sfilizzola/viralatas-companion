# Feature Flags Module + useNowData Split — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace 8-function `appSettings.ts` boilerplate with a unified `featureFlags` module (Phase 1 only — wrappers; callers migrate in a follow-up), then split `useNowData`'s skip/undo machine and presence auto-sync effects into focused sub-hooks.

**Architecture:** Two independent refactors in sequence. Part A (Candidate 1, Phase 1) creates `src/lib/featureFlags.ts` and replaces `appSettings.ts` with a thin wrapper barrel — zero external call-site changes. Part B (Candidate 3) extracts `useSkipUndo` and `usePresenceAutoSync` from `useNowData`, which becomes a thin composer; its `NowData` return type and its single consumer (`RightNowPage.tsx`) are untouched.

**Tech Stack:** TypeScript, React hooks, Vitest, @testing-library/react, Supabase JS client (`src/lib/supabase.ts` typed via `Database`).

**Spec:** `docs/superpowers/specs/2026-06-09-feature-flags-nowdata-refactor-design.md`

---

## Part A — Candidate 1, Phase 1: `featureFlags` unified module

### Task 1: Write failing tests for `featureFlags.ts`

**Files:**
- Create: `src/__tests__/featureFlags.test.ts`

- [ ] **Step 1.1: Create the test file**

```ts
// src/__tests__/featureFlags.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => {
  const mockSingle = vi.fn();
  const mockLimit = vi.fn(() => ({ single: mockSingle }));
  const mockEq = vi.fn().mockResolvedValue({ error: null });
  const mockUpdate = vi.fn(() => ({ eq: mockEq }));
  const mockSelect = vi.fn(() => ({ limit: mockLimit }));
  const mockFrom = vi.fn(() => ({ select: mockSelect, update: mockUpdate }));
  return { mockFrom, mockSingle, mockLimit, mockEq, mockUpdate, mockSelect };
});

vi.mock('../lib/supabase', () => ({
  supabase: { from: mocks.mockFrom },
}));

import { featureFlags } from '../lib/featureFlags';

describe('featureFlags.get()', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the stored value when the row resolves successfully', async () => {
    mocks.mockSingle.mockResolvedValueOnce({ data: { duck_enabled: true }, error: null });
    await expect(featureFlags.get('duck_enabled')).resolves.toBe(true);
    expect(mocks.mockFrom).toHaveBeenCalledWith('app_settings');
    expect(mocks.mockSelect).toHaveBeenCalledWith('duck_enabled');
  });

  it('returns false when the stored value is false', async () => {
    mocks.mockSingle.mockResolvedValueOnce({ data: { duck_enabled: false }, error: null });
    await expect(featureFlags.get('duck_enabled')).resolves.toBe(false);
  });

  it('returns FLAG_DEFAULT (true) for duck_enabled when Supabase errors', async () => {
    mocks.mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'network' } });
    await expect(featureFlags.get('duck_enabled')).resolves.toBe(true);
  });

  it('returns FLAG_DEFAULT (false) for moshsplit_enabled when Supabase errors', async () => {
    mocks.mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'network' } });
    await expect(featureFlags.get('moshsplit_enabled')).resolves.toBe(false);
  });

  it('returns FLAG_DEFAULT (true) for duck_enabled when Supabase throws', async () => {
    mocks.mockSingle.mockRejectedValueOnce(new Error('offline'));
    await expect(featureFlags.get('duck_enabled')).resolves.toBe(true);
  });

  it('returns FLAG_DEFAULT when the column is null', async () => {
    mocks.mockSingle.mockResolvedValueOnce({ data: { duck_enabled: null }, error: null });
    await expect(featureFlags.get('duck_enabled')).resolves.toBe(true);
  });
});

describe('featureFlags.set()', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches the row id then updates the correct column + updated_at', async () => {
    mocks.mockSingle.mockResolvedValueOnce({ data: { id: 'settings-row-id' }, error: null });

    await featureFlags.set('duck_enabled', false);

    expect(mocks.mockUpdate).toHaveBeenCalledTimes(1);
    const payload = (mocks.mockUpdate.mock.calls[0] as [Record<string, unknown>])[0];
    expect(payload.duck_enabled).toBe(false);
    expect(typeof payload.updated_at).toBe('string');
    expect(new Date(payload.updated_at as string).toString()).not.toBe('Invalid Date');
    expect(mocks.mockEq).toHaveBeenCalledWith('id', 'settings-row-id');
  });

  it('throws when the row lookup fails (no orphan UPDATE)', async () => {
    mocks.mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'not found' } });
    await expect(featureFlags.set('duck_enabled', true)).rejects.toBeTruthy();
    expect(mocks.mockUpdate).not.toHaveBeenCalled();
  });

  it('throws when the UPDATE itself fails', async () => {
    mocks.mockSingle.mockResolvedValueOnce({ data: { id: 'settings-row-id' }, error: null });
    mocks.mockEq.mockResolvedValueOnce({ error: { message: 'rls denied' } });
    await expect(featureFlags.set('duck_enabled', true)).rejects.toBeTruthy();
  });
});

describe('featureFlags.getAll()', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns all flag values from a single fetch', async () => {
    mocks.mockSingle.mockResolvedValueOnce({
      data: {
        registration_enabled: true,
        duck_enabled: false,
        playlist_testing: true,
        moshsplit_enabled: true,
      },
      error: null,
    });

    const result = await featureFlags.getAll();

    expect(result).toEqual({
      registration_enabled: true,
      duck_enabled: false,
      playlist_testing: true,
      moshsplit_enabled: true,
    });
    expect(mocks.mockFrom).toHaveBeenCalledTimes(1);
  });

  it('returns all FLAG_DEFAULTS when Supabase errors', async () => {
    mocks.mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'network' } });
    const result = await featureFlags.getAll();
    expect(result).toEqual({
      registration_enabled: true,
      duck_enabled: true,
      playlist_testing: true,
      moshsplit_enabled: false,
    });
  });

  it('applies per-flag defaults for any null columns', async () => {
    mocks.mockSingle.mockResolvedValueOnce({
      data: {
        registration_enabled: true,
        duck_enabled: null,
        playlist_testing: null,
        moshsplit_enabled: null,
      },
      error: null,
    });
    const result = await featureFlags.getAll();
    expect(result.duck_enabled).toBe(true);       // null → default true
    expect(result.playlist_testing).toBe(true);   // null → default true
    expect(result.moshsplit_enabled).toBe(false);  // null → default false
  });
});
```

- [ ] **Step 1.2: Run the tests and confirm they fail**

```bash
rtk npx vitest run src/__tests__/featureFlags.test.ts
```

Expected: FAIL — `Cannot find module '../lib/featureFlags'`

---

### Task 2: Implement `src/lib/featureFlags.ts`

**Files:**
- Create: `src/lib/featureFlags.ts`

- [ ] **Step 2.1: Create the module**

```ts
// src/lib/featureFlags.ts
import { supabase } from './supabase';

export type FlagKey =
  | 'registration_enabled'
  | 'duck_enabled'
  | 'playlist_testing'
  | 'moshsplit_enabled';

const FLAG_DEFAULTS: Record<FlagKey, boolean> = {
  registration_enabled: true,  // fail-open: network failure never locks users out
  duck_enabled: true,          // fail-open: duck stays available offline
  playlist_testing: true,      // fail-safe: true = restricted mode
  moshsplit_enabled: false,    // fail-hidden: feature stays hidden on error
};

async function get(key: FlagKey): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select(key)
      .limit(1)
      .single();

    if (error) return FLAG_DEFAULTS[key];
    return (data as Partial<Record<FlagKey, boolean | null>> | null)?.[key] ?? FLAG_DEFAULTS[key];
  } catch {
    return FLAG_DEFAULTS[key];
  }
}

async function set(key: FlagKey, value: boolean): Promise<void> {
  const { data: settings, error: fetchError } = await supabase
    .from('app_settings')
    .select('id')
    .limit(1)
    .single();

  if (fetchError || !settings) {
    throw fetchError ?? new Error('App settings row not found');
  }

  const { error } = await supabase
    .from('app_settings')
    .update({ [key]: value, updated_at: new Date().toISOString() })
    .eq('id', settings.id);

  if (error) throw error;
}

async function getAll(): Promise<Record<FlagKey, boolean>> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('registration_enabled, duck_enabled, playlist_testing, moshsplit_enabled')
      .limit(1)
      .single();

    if (error || !data) return { ...FLAG_DEFAULTS };

    return {
      registration_enabled: data.registration_enabled ?? FLAG_DEFAULTS.registration_enabled,
      duck_enabled: data.duck_enabled ?? FLAG_DEFAULTS.duck_enabled,
      playlist_testing: data.playlist_testing ?? FLAG_DEFAULTS.playlist_testing,
      moshsplit_enabled: data.moshsplit_enabled ?? FLAG_DEFAULTS.moshsplit_enabled,
    };
  } catch {
    return { ...FLAG_DEFAULTS };
  }
}

export const featureFlags = { get, set, getAll };
```

- [ ] **Step 2.2: Run the new tests and confirm they pass**

```bash
rtk npx vitest run src/__tests__/featureFlags.test.ts
```

Expected: all tests PASS.

---

### Task 3: Replace `appSettings.ts` with a wrapper barrel

**Files:**
- Modify: `src/lib/appSettings.ts` (replace entire body)

- [ ] **Step 3.1: Replace the file body**

Replace the entire contents of `src/lib/appSettings.ts` with:

```ts
// src/lib/appSettings.ts
// Wrapper barrel — thin delegates to featureFlags.
// Phase 2 will migrate callers to featureFlags directly and delete this file.
import { featureFlags } from './featureFlags';

export const getRegistrationEnabled = () => featureFlags.get('registration_enabled');
export const setRegistrationEnabled  = (v: boolean) =>
  featureFlags.set('registration_enabled', v).then(() => true as const);

export const getDuckEnabled = () => featureFlags.get('duck_enabled');
export const setDuckEnabled = (v: boolean) =>
  featureFlags.set('duck_enabled', v).then(() => true as const);

export const getPlaylistTesting = () => featureFlags.get('playlist_testing');
export const setPlaylistTesting = (v: boolean) =>
  featureFlags.set('playlist_testing', v).then(() => true as const);

export const getMoshSplitEnabled = () => featureFlags.get('moshsplit_enabled');
export const setMoshSplitEnabled = (v: boolean) =>
  featureFlags.set('moshsplit_enabled', v).then(() => true as const);
```

Note on return types: setters return `Promise<true>` (not `Promise<void>`) to keep backward compat with `duckKillswitch.test.tsx` which asserts `resolves.toBe(true)`. This shim is removed in Phase 2.

- [ ] **Step 3.2: Run the existing appSettings/duck tests**

```bash
rtk npx vitest run src/__tests__/duckKillswitch.test.tsx src/__tests__/registration.test.tsx src/__tests__/login.test.tsx
```

Expected: all tests PASS (the wrappers preserve the exact API surface).

- [ ] **Step 3.3: Run the full test suite**

```bash
rtk npm test
```

Expected: all tests PASS.

---

### Task 4: Build check + commit Part A

- [ ] **Step 4.1: Build check**

```bash
rtk npm run build
```

Expected: build succeeds with no errors.

- [ ] **Step 4.2: Commit**

```bash
rtk git add src/lib/featureFlags.ts src/lib/appSettings.ts src/__tests__/featureFlags.test.ts
rtk git commit -m "refactor: unify appSettings into featureFlags module (Phase 1 — wrappers)"
```

---

## Part B — Candidate 3: `useNowData` composition split

### Task 5: Create `useSkipUndo.ts`

**Files:**
- Create: `src/hooks/useSkipUndo.ts`

This hook owns the full skip/undo state machine currently spread across `useNowData.ts` lines 67–173. It takes over the `usePickActions(userId)` call since `unpickBand`/`pickBand` are only used by this machine.

- [ ] **Step 5.1: Create the hook**

```ts
// src/hooks/useSkipUndo.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import type { LivePlan } from '../services/livePreview';
import { loadUserPicks } from '../lib/db';
import { WEAK_SKIP_UNDO_MS, recordCommittedSkip } from '../services/weakSkips';
import { usePickActions } from './usePickActions';

export function useSkipUndo(
  myPlan: LivePlan,
  userId: string | null,
): {
  undoState: { bandId: string; bandName: string } | null;
  handleSkip: () => Promise<void>;
  handleUndo: () => Promise<void>;
} {
  const { unpickBand, pickBand } = usePickActions(userId);
  const [undoState, setUndoState] = useState<{ bandId: string; bandName: string } | null>(null);
  const [undoTimerId, setUndoTimerId] = useState<ReturnType<typeof setTimeout> | null>(null);
  const pendingWeakSkipRef = useRef<{ bandId: string } | null>(null);
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerId) clearTimeout(undoTimerId);
    };
  }, [undoTimerId]);

  useEffect(() => {
    return () => {
      if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    };
  }, []);

  const commitWeakSkip = useCallback(
    async (bandId: string) => {
      if (!userId) return;
      const userPicks = await loadUserPicks(userId);
      if (userPicks.some((pick) => pick.band_id === bandId)) return;
      await recordCommittedSkip(userId, bandId);
    },
    [userId],
  );

  const clearSkipTimers = useCallback(() => {
    if (undoTimerId) clearTimeout(undoTimerId);
    if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    commitTimerRef.current = null;
    setUndoTimerId(null);
  }, [undoTimerId]);

  const handleSkip = useCallback(async () => {
    if (!myPlan.band || !userId) return;
    const bandId = myPlan.band.id;
    const bandName = myPlan.band.name;

    if (pendingWeakSkipRef.current) {
      await commitWeakSkip(pendingWeakSkipRef.current.bandId);
      pendingWeakSkipRef.current = null;
    }

    clearSkipTimers();
    await unpickBand(bandId);
    pendingWeakSkipRef.current = { bandId };
    setUndoState({ bandId, bandName });

    const nextUndoTimerId = setTimeout(() => {
      setUndoState(null);
    }, WEAK_SKIP_UNDO_MS);
    setUndoTimerId(nextUndoTimerId);

    commitTimerRef.current = setTimeout(() => {
      void commitWeakSkip(bandId).finally(() => {
        pendingWeakSkipRef.current = null;
        commitTimerRef.current = null;
      });
    }, WEAK_SKIP_UNDO_MS);
  }, [myPlan, userId, clearSkipTimers, unpickBand, commitWeakSkip]);

  const handleUndo = useCallback(async () => {
    if (!undoState || !userId) return;
    clearSkipTimers();
    pendingWeakSkipRef.current = null;
    await pickBand(undoState.bandId);
    setUndoState(null);
  }, [undoState, userId, clearSkipTimers, pickBand]);

  return { undoState, handleSkip, handleUndo };
}
```

- [ ] **Step 5.2: Run the existing useNowData tests to confirm nothing broke**

The hook hasn't been wired into `useNowData` yet — this is just a compilation check.

```bash
rtk npx vitest run src/__tests__/useNowData.test.ts
```

Expected: all tests PASS (no change to useNowData yet).

---

### Task 6: Create `usePresenceAutoSync.ts`

**Files:**
- Create: `src/hooks/usePresenceAutoSync.ts`

This hook owns the two fire-and-forget `useEffect`s currently on lines 112–122 of `useNowData.ts`.

- [ ] **Step 6.1: Create the hook**

```ts
// src/hooks/usePresenceAutoSync.ts
import { useEffect } from 'react';
import type { MetalPlaceConfig } from '../types';
import { presenceService } from '../services/presenceService';

interface UsePresenceAutoSyncParams {
  userId: string | null;
  metalPlaceConfig: MetalPlaceConfig | null;
  isCamping: boolean;
  myRawPlanStatus: string;
  isMetalPlaceWindowActive: boolean;
}

export function usePresenceAutoSync({
  userId,
  metalPlaceConfig,
  isCamping,
  myRawPlanStatus,
  isMetalPlaceWindowActive,
}: UsePresenceAutoSyncParams): void {
  useEffect(() => {
    if (!metalPlaceConfig || !userId) return;
    presenceService.validateAndAutoCheckout(metalPlaceConfig, userId).catch(() => {});
  }, [metalPlaceConfig, userId, isMetalPlaceWindowActive]);

  useEffect(() => {
    if (!userId) return;
    presenceService
      .autoClearCampingOnCurrentBand(userId, isCamping, myRawPlanStatus)
      .catch(() => {});
  }, [userId, isCamping, myRawPlanStatus]);
}
```

- [ ] **Step 6.2: Run the existing useNowData tests again**

```bash
rtk npx vitest run src/__tests__/useNowData.test.ts
```

Expected: all tests PASS (still no change to useNowData).

---

### Task 7: Thin down `useNowData.ts`

**Files:**
- Modify: `src/hooks/useNowData.ts`

Replace the full file with the thin composer version. The `NowData` type is unchanged. `RightNowPage.tsx` is untouched.

- [ ] **Step 7.1: Replace `useNowData.ts`**

```ts
// src/hooks/useNowData.ts
import { useCallback, useMemo } from 'react';
import type { Announcement, Band, LiveBandTestConfig, MetalPlaceConfig, UserPick } from '../types';
import type { CrewLiveGroup, CrewLivePlan, LivePlan, PresenceLocation } from '../services/livePreview';
import { presenceService } from '../services/presenceService';
import { useAuth } from './useAuth';
import { useLiveBandTestConfig } from './useLiveBandTestConfig';
import { useMetalPlaceConfig } from './useMetalPlaceConfig';
import { useNowCache } from './useNowCache';
import { useNowPlans } from './useNowPlans';
import { useNow } from './useNow';
import { useSocialSnapshot } from './useSocialSnapshot';
import { useSkipUndo } from './useSkipUndo';
import { usePresenceAutoSync } from './usePresenceAutoSync';
import { useDuckQuack } from './useDuckQuack';

export type NowData = {
  userId: string | null;
  user: ReturnType<typeof useAuth>['user'];
  userDisplayName: string | null;
  isFriend: boolean;
  bands: Band[];
  picks: UserPick[];
  crewUsers: ReturnType<typeof useSocialSnapshot>['crewUsers'];
  presence: ReturnType<typeof useSocialSnapshot>['presence'];
  latestAnnouncement: Announcement | null;
  now: Date;
  loading: boolean;
  undoState: { bandId: string; bandName: string } | null;
  metalPlaceConfig: MetalPlaceConfig | null;
  liveBandTestConfig: LiveBandTestConfig | null;
  liveTestBand: Band | null;
  isMetalPlaceWindowActive: boolean;
  presenceValue: PresenceLocation;
  myPlan: LivePlan;
  nextBand: Band | null;
  crewPlans: CrewLivePlan[];
  crewGroups: CrewLiveGroup[];
  handleSkip: () => Promise<void>;
  handleUndo: () => Promise<void>;
  handlePresenceChange: (nextValue: PresenceLocation) => Promise<void>;
  duckBandId: string | null;
  duckQuack: () => Promise<void>;
  duckCooldownUntil: number | null;
};

export function useNowData(): NowData {
  const { session, user } = useAuth();
  const userId = session?.user?.id ?? null;
  const userDisplayName =
    (user?.user_metadata?.['display_name'] as string | undefined) ?? user?.email ?? null;

  const now = useNow(30_000);
  const {
    snapshot: social,
    crewUsers,
    presence,
    picks,
    bands: rawBands,
    loading: socialLoading,
  } = useSocialSnapshot(now);
  const bands = useMemo(
    () => rawBands.slice().sort((a, b) => a.start_time.localeCompare(b.start_time)),
    [rawBands],
  );
  const metalPlaceConfig = useMetalPlaceConfig();
  const liveBandTestConfig = useLiveBandTestConfig();
  const { latestAnnouncement, cacheLoading: announcementLoading } = useNowCache();
  const loading = socialLoading || announcementLoading || social === null;

  const {
    isMetalPlaceWindowActive,
    liveTestBand,
    myRawPlan,
    isFriend,
    isCamping,
    isAtMetalPlace,
    presenceValue,
    myPlan,
    crewPlans,
    crewGroups,
    duckBandId,
  } = useNowPlans({
    social: social ?? {
      metalPlaceWindowActive: false,
      liveTestBandId: null,
      crewPlans: [],
      crewGroups: [],
      crewLocationCounts: { camping: 0, metal_place: 0, lost: 0 },
    },
    bands,
    picks,
    crewUsers,
    presence,
    userId,
    userDisplayName,
    now,
  });

  const { undoState, handleSkip, handleUndo } = useSkipUndo(myPlan, userId);

  usePresenceAutoSync({
    userId,
    metalPlaceConfig,
    isCamping,
    myRawPlanStatus: myRawPlan.status,
    isMetalPlaceWindowActive,
  });

  const handlePresenceChange = useCallback(
    async (nextValue: PresenceLocation) => {
      if (!userId) return;
      await presenceService.applyPresenceToggle(userId, nextValue, {
        myRawPlanStatus: myRawPlan.status,
        isAtMetalPlace,
        isCamping,
      });
    },
    [userId, myRawPlan.status, isAtMetalPlace, isCamping],
  );

  const nextBand = useMemo(() => {
    if (myPlan.status === 'current' || !userId) return null;
    const upcomingBands = picks
      .filter((pick) => pick.user_id === userId)
      .map((pick) => bands.find((b) => b.id === pick.band_id))
      .filter((b): b is Band => b !== undefined && b.start_time > now.toISOString())
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
    return upcomingBands[0] ?? null;
  }, [picks, bands, myPlan.status, userId, now]);

  const { quack: duckQuack, cooldownUntil: duckCooldownUntil } = useDuckQuack(userId, duckBandId);

  return {
    userId,
    user,
    userDisplayName,
    isFriend,
    bands,
    picks,
    crewUsers,
    presence,
    latestAnnouncement,
    now,
    loading,
    undoState,
    metalPlaceConfig,
    liveBandTestConfig,
    liveTestBand,
    isMetalPlaceWindowActive,
    presenceValue,
    myPlan,
    nextBand,
    crewPlans,
    crewGroups,
    handleSkip,
    handleUndo,
    handlePresenceChange,
    duckBandId,
    duckQuack,
    duckCooldownUntil,
  };
}
```

- [ ] **Step 7.2: Run the full useNowData test suite**

```bash
rtk npx vitest run src/__tests__/useNowData.test.ts
```

Expected: all tests PASS. The existing tests exercise `handleSkip`, `handleUndo`, `undoState`, `handlePresenceChange`, the camping auto-clear effect, and `validateAndAutoCheckout` — all now delegated to the new sub-hooks but behaviorally identical.

---

### Task 8: Build check + full test suite

- [ ] **Step 8.1: Build check**

```bash
rtk npm run build
```

Expected: build succeeds with no errors or new TypeScript errors.

- [ ] **Step 8.2: Full test suite**

```bash
rtk npm test
```

Expected: all tests PASS.

---

### Task 9: Commit Part B

- [ ] **Step 9.1: Commit**

```bash
rtk git add src/hooks/useSkipUndo.ts src/hooks/usePresenceAutoSync.ts src/hooks/useNowData.ts
rtk git commit -m "refactor: split useNowData into focused sub-hooks (useSkipUndo + usePresenceAutoSync)"
```

---

## Summary

| Commit | Files changed | What it does |
|--------|--------------|--------------|
| Part A | `src/lib/featureFlags.ts` (create), `src/lib/appSettings.ts` (wrapper), `src/__tests__/featureFlags.test.ts` (create) | Unified flag module; zero caller changes |
| Part B | `src/hooks/useSkipUndo.ts` (create), `src/hooks/usePresenceAutoSync.ts` (create), `src/hooks/useNowData.ts` (thin composer) | Decompose god-hook; NowData type unchanged |

**Out of scope (Phase 2 follow-up):** Migrate 9 callers from `appSettings` named exports to `featureFlags.get/set`; update `duckKillswitch.test.tsx` setter assertion from `toBe(true)` to `resolves.toBeUndefined()`; delete wrapper barrel.
