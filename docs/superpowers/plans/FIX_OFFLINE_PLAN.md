# Offline Cold-Start Loading Fix — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` or `subagent-driven-development` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate intermittent infinite “Carregando…” on cold PWA start (airplane mode and flaky cellular) by unblocking auth bootstrap on IndexedDB and hardening data loaders.

**Architecture:** **Critical path** = read session from IDB only (never wait on `getSession()`). **Background path** = best-effort `getSession()` when `navigator.onLine`, plus on `online` event after airplane mode ends (3s timeout, silent failure). On hard invalid session after IDB bootstrap, stay in app and show a global dismissible banner — do not hard-redirect mid-festival. Full plan scope: auth + banner + IDB loader timeouts + defer sync orchestration.

**Tech Stack:** React 18, Supabase JS v2, IndexedDB (`idb`), Vitest.

**Related wiki:** `docs/ai-wiki/offline-first.md`, `docs/ai-wiki/flows/authentication.md`, `docs/ai-wiki/decisions/workbox-caching-strategy.md`

---

## Design decisions (grill 2026-06-23)

| # | Decision |
|---|----------|
| 1 | **Confirmed Layer A** — full black screen, centered `Carregando...`, no header/nav (screenshot 2026-06-23). Primary fix = auth bootstrap, not `/now` data loaders. |
| 2 | **IDB-first always (B)** — every cold start reads session from IDB first; `getSession()` is background-only, never on the critical path. |
| 3 | **Empty IDB (A)** — no IDB session → `loading: false` immediately → `/login`. Do not block on `getSession()`. |
| 4 | **Background refresh (C)** — run only when `navigator.onLine` at cold start; also on `window` `online` event. **3s timeout.** True airplane mode = no refresh attempt (battery). Flaky 4G (`onLine` but dead) = short attempt, silent fail. |
| 5 | **Session expired UX (C)** — on background `SIGNED_OUT` after IDB bootstrap: stay in app, show global dismissible banner with link to `/login`. Do not immediate redirect. |
| 6 | **Banner placement (A)** — mount in `App.tsx` alongside `OfflineBanner` / `SyncToast`. |
| 7 | **Banner detection (A+C)** — show only if `hadIdbSession` at bootstrap AND `SIGNED_OUT` without `userInitiatedSignOut` flag. Set flag in `signOut()` path. |
| 8 | **Banner dismiss (A)** — dismiss hides until next cold start; show again if still invalid. |
| 9 | **Scope (C)** — ship full plan: Tasks 1–10 (auth, banner, i18n, IDB timeouts, defer sync, cache-version guard, wiki). |
| 10 | **Phase 0 (B)** — DEV-only `[cold-start]` timing logs; skip manual repro matrix gate. |
| 11 | **PrivateRoute (A)** — i18n only for bootstrap copy; **no** 3s slow hint (YAGNI — critical path should be &lt;100ms). |

---

## Symptom layers (reference)

| Layer | UI | Blocker | Priority |
|-------|-----|---------|----------|
| **A — Auth** | Black screen, `Carregando...` | `useAuth.loading` + `getSession()` hang | **Confirmed — fix first** |
| **B — Data** | Header + nav + plan loading text | IDB loaders never settle | Harden anyway (Tasks 5–6) |

---

## File map

| File | Responsibility |
|------|----------------|
| `src/lib/authStorage.ts` | **New.** Shared `STORAGE_KEY`, `TOKEN_KEY`, `readSessionFromIdb()` — single parse contract with `supabase.ts` |
| `src/lib/authBootstrap.ts` | **New.** Critical-path IDB read only; returns `{ session, hadIdbSession }` |
| `src/lib/withTimeout.ts` | **New.** Shared `withTimeout(promise, ms)` |
| `src/lib/backgroundAuthRefresh.ts` | **New.** 3s `getSession()` + `online` listener; emits no UI |
| `src/hooks/useAuth.ts` | IDB critical path; background refresh; `hadIdbSession`; DEV logs |
| `src/hooks/useSignOut.ts` or logout call sites | Set `userInitiatedSignOut` before `supabase.auth.signOut()` |
| `src/components/SessionExpiredBanner.tsx` | **New.** Global dismissible banner |
| `src/App.tsx` | Mount banner; defer `SyncOrchestration` until auth ready |
| `src/components/AuthBootstrapShell.tsx` | **New.** Shared loading shell for `PrivateRoute` + `App` gate |
| `src/lib/supabase.ts` | Import shared storage keys; document `autoRefreshToken` |
| `src/components/PrivateRoute.tsx` | i18n bootstrap copy |
| `src/hooks/useIdbSubscription.ts` | 5s loader timeout + per-spec `fallback` |
| `src/hooks/useBands.ts` | 5s timeout; `loading` always clears |
| `src/hooks/useNowData.ts` | Drop `social === null` from loading predicate |
| `src/repositories/bands.ts` | Skip `checkAndApplyCacheVersion` when offline |
| `src/i18n/AuthPage_*.json` | `authBootstrapping`, `sessionExpired`, `sessionExpiredSignIn` |
| Tests + wiki | See tasks below |

---

## Phase 0 — DEV observability only

No repro matrix gate. Layer A confirmed via screenshot.

- [ ] **Step 1:** In `useAuth.ts`, behind `import.meta.env.DEV`:

```typescript
const t0 = performance.now();
console.info('[cold-start] auth bootstrap begin');
// after loading false:
console.info('[cold-start] auth bootstrap done', {
  ms: Math.round(performance.now() - t0),
  hasSession: !!session,
  hadIdbSession,
});
```

- [ ] **Step 2:** Mirror in `useNowData.ts` when `loading` flips false (DEV only).

- [ ] **Step 3:** Include DEV log output in PR description from one on-device cold start.

---

## Task 1: Critical-path auth bootstrap (IDB only)

**Files:**
- Create: `src/lib/authStorage.ts`, `src/lib/authBootstrap.ts`
- Modify: `src/lib/supabase.ts` (use shared keys)
- Modify: `src/hooks/useAuth.ts`
- Test: `src/__tests__/authBootstrap.test.ts`

**Critical-path contract (must not await network):**

```
loadSession() → parse → session | null
hadIdbSession = session !== null
loading = false immediately
```

- [ ] **Step 1: Write failing tests**

```typescript
// src/__tests__/authBootstrap.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../lib/db', () => ({ loadSession: vi.fn() }));

import { loadSession } from '../lib/db';
import { readSessionFromIdb } from '../lib/authStorage';

const TOKEN_KEY = 'viralatas-auth-token';

describe('readSessionFromIdb', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns parsed session and hadIdbSession=true when token present', async () => {
    const fakeSession = {
      access_token: 'a',
      refresh_token: 'r',
      expires_at: 9_999_999_999,
      user: { id: 'u1', email: 'x@y.com' },
    };
    vi.mocked(loadSession).mockResolvedValue({
      [TOKEN_KEY]: JSON.stringify(fakeSession),
    });

    const result = await readSessionFromIdb();

    expect(result.session?.access_token).toBe('a');
    expect(result.hadIdbSession).toBe(true);
  });

  it('returns null session immediately when IDB empty', async () => {
    vi.mocked(loadSession).mockResolvedValue(null);

    const result = await readSessionFromIdb();

    expect(result.session).toBeNull();
    expect(result.hadIdbSession).toBe(false);
  });
});
```

- [ ] **Step 2: Run test — expect FAIL**

```bash
rtk npm test -- src/__tests__/authBootstrap.test.ts
```

- [ ] **Step 3: Implement `src/lib/authStorage.ts`**

```typescript
import type { Session } from '@supabase/supabase-js';
import { loadSession } from './db';

export const AUTH_STORAGE_KEY = 'viralatas-auth';
export const AUTH_TOKEN_KEY = `${AUTH_STORAGE_KEY}-token`;

export type IdbSessionRead = {
  session: Session | null;
  hadIdbSession: boolean;
};

export async function readSessionFromIdb(): Promise<IdbSessionRead> {
  const raw = await loadSession();
  if (!raw || typeof raw !== 'object') {
    return { session: null, hadIdbSession: false };
  }
  const tokenJson = (raw as Record<string, string>)[AUTH_TOKEN_KEY];
  if (!tokenJson) {
    return { session: null, hadIdbSession: false };
  }
  try {
    const parsed = JSON.parse(tokenJson) as Session;
    if (!parsed?.access_token) {
      return { session: null, hadIdbSession: false };
    }
    return { session: parsed, hadIdbSession: true };
  } catch {
    return { session: null, hadIdbSession: false };
  }
}
```

- [ ] **Step 4: Update `supabase.ts`** — `storageKey: AUTH_STORAGE_KEY`; storage `getItem` uses `AUTH_TOKEN_KEY` from shared module.

- [ ] **Step 5: Wire `useAuth.ts` critical path**

```typescript
import { readSessionFromIdb } from '../lib/authStorage';

// inside useEffect:
readSessionFromIdb()
  .then(({ session, hadIdbSession }) => {
    if (!active) return;
    setHadIdbSession(hadIdbSession); // ref or state for banner
    setState({ session, user: session?.user ?? null, loading: false });
    if (import.meta.env.DEV) {
      console.info('[cold-start] auth bootstrap done', { hasSession: !!session, hadIdbSession });
    }
  })
  .catch(() => {
    if (!active) return;
    setState({ session: null, user: null, loading: false });
  });
```

Keep `onAuthStateChange` subscription as today (updates session on `TOKEN_REFRESHED`, etc.).

- [ ] **Step 6: Run tests + commit**

```bash
rtk npm test -- src/__tests__/authBootstrap.test.ts src/__tests__/login.test.tsx
rtk git add src/lib/authStorage.ts src/lib/authBootstrap.ts src/lib/supabase.ts src/hooks/useAuth.ts src/__tests__/authBootstrap.test.ts
rtk git commit -m "fix: IDB-only critical path for auth cold start"
```

---

## Task 2: Background auth refresh (non-blocking)

**Files:**
- Create: `src/lib/backgroundAuthRefresh.ts`, `src/lib/withTimeout.ts`
- Modify: `src/hooks/useAuth.ts`
- Test: `src/__tests__/backgroundAuthRefresh.test.ts`

**Contract:**
- Call only when `hadIdbSession && navigator.onLine` after critical path completes.
- `withTimeout(supabase.auth.getSession(), 3_000)` — swallow errors.
- Register `window.addEventListener('online', ...)` — same refresh when airplane mode ends.
- Cleanup listener on unmount.

- [ ] **Step 1: Write failing test** for 3s timeout resolve without throw.

- [ ] **Step 2: Implement `backgroundAuthRefresh.ts`**

```typescript
import { supabase } from './supabase';
import { withTimeout } from './withTimeout';

const BACKGROUND_REFRESH_MS = 3_000;

export async function refreshAuthSessionInBackground(): Promise<void> {
  if (!navigator.onLine) return;
  try {
    await withTimeout(supabase.auth.getSession(), BACKGROUND_REFRESH_MS);
  } catch {
    // silent — stale IDB session remains valid for offline UX
  }
}

export function watchOnlineAuthRefresh(onRefresh: () => void): () => void {
  const handler = () => onRefresh();
  window.addEventListener('online', handler);
  return () => window.removeEventListener('online', handler);
}
```

- [ ] **Step 3: Call from `useAuth`** after `loading: false` when `hadIdbSession`.

- [ ] **Step 4: Commit**

```bash
rtk git commit -m "fix: background getSession with 3s timeout and online listener"
```

---

## Task 3: Session-expired banner

**Files:**
- Create: `src/components/SessionExpiredBanner.tsx`, `src/components/SessionExpiredBanner.module.css`
- Modify: `src/App.tsx`, `src/hooks/useAuth.ts`
- Modify: logout path (find all `signOut` call sites — `ProfilePage`, etc.)
- Modify: `src/i18n/AuthPage_*.json` (all 4 locales)
- Test: `src/__tests__/sessionExpiredBanner.test.tsx`

**Show banner when:**
1. `hadIdbSession === true` at bootstrap, AND
2. `onAuthStateChange` fires `SIGNED_OUT`, AND
3. `sessionStorage.getItem('userInitiatedSignOut') !== 'true'`

**On explicit sign-out:**
```typescript
sessionStorage.setItem('userInitiatedSignOut', 'true');
await supabase.auth.signOut();
// clear flag on successful SIGNED_IN
```

**Dismiss:** `sessionStorage.setItem('sessionExpiredBannerDismissed', 'true')` — clear this key on cold start (app mount in `App.tsx` or `useAuth` init).

- [ ] **Step 1: i18n keys (all locales)**

| Key | en example |
|-----|------------|
| `sessionExpired` | Session expired — sign in again when you have signal. |
| `sessionExpiredSignIn` | Sign in |
| `sessionExpiredDismiss` | Dismiss |

- [ ] **Step 2: Implement banner** — reuse `OfflineBanner` layout patterns; `role="alert"`; link to `/login`.

- [ ] **Step 3: Mount in `App.tsx`** next to `OfflineBanner`.

- [ ] **Step 4: Tests** — banner shows on SIGNED_OUT with hadIdbSession; hidden after user sign-out flag; hidden when dismissed.

- [ ] **Step 5: Commit**

```bash
rtk git commit -m "feat: global session-expired banner for background auth failure"
```

---

## Task 4: Supabase client documentation

**Files:** `src/lib/supabase.ts`

- [ ] Add explicit `auth` options with comment: `autoRefreshToken: true` for online use; critical path does not await refresh.

- [ ] **Commit:** `docs: clarify supabase auth options for IDB-first bootstrap`

---

## Task 5: PrivateRoute i18n (no slow hint)

**Files:** `src/components/PrivateRoute.tsx`, `src/i18n/AuthPage_*.json`, `src/__tests__/componentsShell.test.tsx`

- [ ] Add `authBootstrapping` key (br: `Carregando...`, en: `Loading...`, etc.).

- [ ] Replace hardcoded string with `useI18n('AuthPage')`.

- [ ] **Do not** add 3s slow-hint timer.

- [ ] **Commit:** `ui: localize PrivateRoute bootstrap copy`

---

## Task 6: IDB loader timeouts

**Files:** `src/lib/withTimeout.ts`, `src/hooks/useIdbSubscription.ts`, `src/hooks/useBands.ts`, `src/hooks/useAllPicks.ts`, `src/hooks/useSocialSnapshotSpecs.ts`

**Design:** 5s timeout per loader → explicit `fallback` (`[]`). DEV `console.warn` on timeout.

- [ ] Extend `IdbSubscriptionSpec` with `fallback: T`.

- [ ] Update callers with typed fallbacks.

- [ ] Harden `useBands.ts` with `finally { setLoading(false) }`.

- [ ] **Commit:** `fix: bound IDB loader time so /now cannot spin forever`

---

## Task 7: Relax `useNowData` loading predicate

**Files:** `src/hooks/useNowData.ts`, `src/__tests__/useNowData.test.ts`

- [ ] Change to `const loading = socialLoading || announcementLoading;`

- [ ] **Commit:** `fix: stop /now loading gate on null snapshot after IDB settled`

---

## Task 8: Defer sync until auth ready

**Files:** `src/App.tsx`, `src/components/AuthBootstrapShell.tsx`

- [ ] Extract shared shell from `PrivateRoute` loading UI.

- [ ] Gate: while `useAuth().loading`, render `AuthBootstrapShell` only — **no** `SyncOrchestration`, **no** routes.

- [ ] After auth ready, mount `SyncOrchestration` + routes.

- [ ] **Commit:** `perf: defer sync orchestration until auth bootstrap completes`

---

## Task 9: Cache version check — offline guard

**Files:** `src/repositories/bands.ts`, `src/__tests__/bandsRepository.test.ts`

- [ ] `if (!navigator.onLine) return;` at top of `checkAndApplyCacheVersion()`.

- [ ] Test: does nothing when offline.

- [ ] **Commit:** `fix: skip cache version wipe when offline`

---

## Task 10: Wiki + changelog

**Files:** `docs/ai-wiki/flows/authentication.md`, `docs/ai-wiki/offline-first.md`, `docs/ai-wiki/changelog.md`

Document:
- IDB-first critical path; empty IDB → instant login
- Background refresh: `onLine` + `online` event, 3s timeout
- Session-expired banner behavior (stay in app, dismiss until cold start)
- `userInitiatedSignOut` + `hadIdbSession` detection

- [ ] **Commit:** `docs: offline cold-start bootstrap and session-expired banner`

---

## Task 11: Verification (required before merge)

- [ ] `rtk npm run build`
- [ ] `rtk npm test`

**Manual checklist:**

| # | Scenario | Expected |
|---|----------|----------|
| 1 | Login online → kill app → airplane mode → open | `/now` in &lt;1s, `OfflineBanner`, no infinite `Carregando...` |
| 2 | Same on flaky 4G (onLine, no real route) | Same — IDB unblocks UI; background refresh fails silently in ≤3s |
| 3 | Airplane → open → disable airplane | Background refresh on `online` event updates token |
| 4 | Revoked session after IDB bootstrap | Banner appears; app stays usable offline; dismiss hides until cold start |
| 5 | Explicit sign out | `/login`, no banner |
| 6 | Empty IDB / fresh install | Instant `/login`, no hang |
| 7 | `/now` with cached IDB | No infinite plan loading (Tasks 6–7) |
| 8 | Login / register / logout online | No regression |

---

## Out of scope

- Workbox strategy changes
- `getDBWithTimeout` / “Reset local data” (follow-up if DEV logs show IDB `openDB` hang)
- PrivateRoute 3s slow hint
- `public/vira-lata-ds.html` (no new DS components)

---

## Risk notes

| Risk | Mitigation |
|------|------------|
| Stale JWT offline | Wiki-accepted; refresh on `online` |
| Parse drift from Supabase format | Shared `authStorage.ts` + fixture test with real-shaped session JSON |
| Banner on intentional logout | `userInitiatedSignOut` flag |
| Empty IDB fallback masks corruption | DEV warnings; empty schedule beats infinite spinner |
| IDB `openDB` hang on critical path | Rare; follow-up `getDBWithTimeout` if DEV logs show &gt;1s IDB read |

---

## Suggested PR title

`fix: IDB-first cold start, session-expired banner, bounded IDB loaders`

## Execution order

1. Phase 0 (DEV logs — can land with Task 1)
2. Task 1 → Task 2 → Task 3 (auth stack + banner)
3. Task 8 (defer sync — reduces cold-start contention)
4. Task 9 (cache version guard)
5. Tasks 6 → 7 (IDB data hardening)
6. Tasks 4 → 5 (polish)
7. Task 10 → Task 11 (docs + verify)
