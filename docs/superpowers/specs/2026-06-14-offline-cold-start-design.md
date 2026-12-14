# Design: Offline Cold Start (Android PWA)

**Date:** 2026-06-14  
**Status:** Approved  
**Feature slug:** `offline-cold-start`

---

## Summary

Returning users who kill the Android installed PWA and reopen it while offline see Chrome's native "You're Offline" page (small app icon + message). The React app never boots. Fix by hardening Service Worker shell delivery: early registration, immediate tab control, and explicit SPA navigation fallback to precached `index.html`.

**Requires at least one prior online visit** so the SW precache installs. First-visit-offline is out of scope (accepted).

---

## Problem

| Symptom | User opens installed Android PWA after killing it, with no network |
|---------|---------------------------------------------------------------------|
| Expected | Precached shell loads → React boots → session from IDB → pages read IDB → `OfflineBanner` only |
| Actual | Chrome native offline page; app unusable |

The in-app `OfflineBanner` copy ("No connection — offline mode") is **not** what users see. The string "You're Offline" does not exist anywhere in the React codebase.

---

## Root Cause

```
Kill PWA → reopen offline
    → Chrome navigation request (start_url /)
    → SW not controlling tab yet (registers on window.load)
    → Network fetch fails
    → Chrome native offline page
    → React never mounts
```

### Contributing gaps

| Gap | Current behavior | Impact |
|-----|------------------|--------|
| SW registration | `registerSW.js` waits for `window.load` | Too late for first navigation on cold start |
| SW activation | No `clientsClaim()` or `skipWaiting()` in `src/workers/sw.ts` | SW may not control the page immediately |
| Navigation routing | Only implicit handler from `precacheAndRoute` | No explicit SPA fallback for `/now`, `/schedule`, etc. |

**Not the primary cause:** Auth (`getSession`), IndexedDB reads, sync queues — these only run after the shell loads.

---

## Chosen Approach: A — Harden Service Worker Shell Delivery

Rejected alternatives:
- **B** — Custom `offline.html` fallback page (doesn't fix root cause; user still blocked)
- **C** — Inline bootstrap cache outside Workbox (over-engineered, duplicates precache)

---

## Implementation

### 1. `src/workers/sw.ts`

Add after existing imports:

```typescript
import { createHandlerBoundToURL } from 'workbox-precaching';
import { NavigationRoute } from 'workbox-routing';
```

After `precacheAndRoute(...)`:

```typescript
// Explicit SPA navigation fallback — serve precached index.html for all routes
const handler = createHandlerBoundToURL('/index.html');
const navigationRoute = new NavigationRoute(handler, {
  denylist: [/^\/api\//],
});
registerRoute(navigationRoute);

// Activate new SW immediately; take control of open clients on cold start
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
```

Keep existing `NetworkFirst` (Supabase) and `CacheFirst` (Wacken images) routes unchanged.

**Note:** The wiki ADR claims `vite-plugin-pwa` injects `skipWaiting` + `clientsClaim` automatically. That is **false** for `injectManifest` mode with a custom `sw.ts`. Must be added explicitly.

### 2. `vite.config.ts`

In the `VitePWA({ ... })` block, add:

```typescript
injectRegister: 'inline',
```

This injects SW registration into `<head>` instead of deferring to `window.load` via `registerSW.js`.

### 3. Wiki updates (on ship)

- `docs/ai-wiki/decisions/workbox-caching-strategy.md` — correct the claim that `injectManifest` auto-injects `skipWaiting`/`clientsClaim`; document inline registration and navigation fallback
- `docs/ai-wiki/offline-first.md` — add cold-start Android PWA scenario
- `docs/ai-wiki/changelog.md` — dated entry

---

## Out of Scope

- Auth `getSession` offline fallback (only relevant after shell loads)
- Custom branded offline HTML page
- First-visit-offline without prior precache install
- iOS-specific testing (reported on Android; fix benefits all platforms)

---

## Test Plan

| # | Step | Expected |
|---|------|----------|
| 1 | `npm run build` | `dist/sw.js` contains `clients.claim`, `skipWaiting`, navigation handler |
| 2 | Deploy or `vite preview` | SW registers inline in built `index.html` |
| 3 | Android PWA: open **online** once | SW installs; precache populates (~115 entries) |
| 4 | Kill app completely (swipe away from recents) | — |
| 5 | Enable airplane mode | — |
| 6 | Reopen from Home Screen | App loads `/now`; `OfflineBanner` visible; no Chrome offline page |
| 7 | Navigate `/schedule`, `/my-picks`, `/announcements` offline | All routes load from precached shell + IDB data |
| 8 | Disable airplane mode | Sync queues flush; app behaves normally |

### Regression watch

- Deploy updates: `skipWaiting` + `clientsClaim` may cause brief auto-reload when new SW activates — acceptable per existing ADR
- Navigation denylist must not intercept `/api/moshsplit` proxy paths

---

## Success Criteria

- [ ] Returning synced user can cold-start the Android installed PWA offline and reach `/now` with cached data
- [ ] Chrome native "You're Offline" page no longer appears after at least one online visit
- [ ] No regression in online-first load or SW update behavior
