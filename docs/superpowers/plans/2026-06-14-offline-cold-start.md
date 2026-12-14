# Offline Cold Start Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let returning Android PWA users cold-start the app offline by serving the precached shell before Chrome shows its native "You're Offline" page.

**Architecture:** Harden Service Worker delivery in two places — `sw.ts` takes control immediately (`skipWaiting` + `clientsClaim`) and serves `index.html` for all SPA navigation requests; `vite.config.ts` registers the SW inline in `<head>` instead of on `window.load`. No auth or IDB changes needed.

**Tech Stack:** Workbox 7 (via `vite-plugin-pwa` injectManifest), Vitest, Vite PWA plugin

**Spec:** `docs/superpowers/specs/2026-06-14-offline-cold-start-design.md`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/__tests__/offlineColdStart.test.ts` | Create | Static contract tests — SW + vite config contain required offline-cold-start hooks |
| `src/workers/sw.ts` | Modify | `skipWaiting`, `clients.claim()`, explicit `NavigationRoute` fallback |
| `vite.config.ts` | Modify | `injectRegister: 'inline'` for early SW registration |
| `docs/ai-wiki/decisions/workbox-caching-strategy.md` | Modify | Correct `injectManifest` claims; document new behavior |
| `docs/ai-wiki/offline-first.md` | Modify | Add cold-start PWA scenario |
| `docs/ai-wiki/changelog.md` | Modify | Dated entry |

---

### Task 1: Contract tests for offline cold-start hooks

**Files:**
- Create: `src/__tests__/offlineColdStart.test.ts`

- [ ] **Step 1: Write the failing test**

```typescript
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');

describe('offline cold start — SW shell contract', () => {
  it('sw.ts skips waiting, claims clients, and adds SPA navigation fallback', () => {
    const src = readFileSync(resolve(ROOT, 'src/workers/sw.ts'), 'utf8');
    expect(src).toContain('skipWaiting');
    expect(src).toContain('clients.claim');
    expect(src).toContain('NavigationRoute');
    expect(src).toContain('createHandlerBoundToURL');
    expect(src).toContain('/index.html');
    expect(src).toMatch(/denylist:\s*\[/);
  });

  it('vite.config.ts registers the service worker inline (not on window.load)', () => {
    const src = readFileSync(resolve(ROOT, 'vite.config.ts'), 'utf8');
    expect(src).toContain("injectRegister: 'inline'");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `rtk npm test -- src/__tests__/offlineColdStart.test.ts`

Expected: FAIL — `skipWaiting`, `NavigationRoute`, and/or `injectRegister: 'inline'` not found in source files.

- [ ] **Step 3: Commit**

```bash
rtk git add src/__tests__/offlineColdStart.test.ts
rtk git commit -m "test: add offline cold-start SW contract tests"
```

---

### Task 2: Harden `src/workers/sw.ts`

**Files:**
- Modify: `src/workers/sw.ts`

- [ ] **Step 1: Update imports**

Replace the existing import block at the top of `src/workers/sw.ts`:

```typescript
import { precacheAndRoute, createHandlerBoundToURL } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
```

(Remove the standalone `import { registerRoute } from 'workbox-routing'` line — it's merged above.)

- [ ] **Step 2: Add navigation fallback and activation handlers**

Insert immediately after `precacheAndRoute((self as any).__WB_MANIFEST ?? []);`:

```typescript
// Explicit SPA navigation fallback — serve precached index.html for all routes
const navigationHandler = createHandlerBoundToURL('/index.html');
registerRoute(
  new NavigationRoute(navigationHandler, {
    denylist: [/^\/api\//],
  }),
);

// Activate new SW immediately; take control of open clients on cold start
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
```

Leave the existing `NetworkFirst` (Supabase), `CacheFirst` (Wacken images), `push`, and `notificationclick` handlers unchanged below this block.

- [ ] **Step 3: Run contract tests**

Run: `rtk npm test -- src/__tests__/offlineColdStart.test.ts`

Expected: PASS for `sw.ts` assertions; `vite.config.ts` assertion still FAILS.

- [ ] **Step 4: Commit**

```bash
rtk git add src/workers/sw.ts
rtk git commit -m "fix(sw): claim clients and add SPA navigation fallback for offline cold start"
```

---

### Task 3: Early SW registration in `vite.config.ts`

**Files:**
- Modify: `vite.config.ts`

- [ ] **Step 1: Add `injectRegister: 'inline'`**

In the `VitePWA({ ... })` block, add `injectRegister: 'inline'` as the first option (before `strategies`):

```typescript
VitePWA({
  injectRegister: 'inline',
  strategies: 'injectManifest',
  srcDir: 'src/workers',
  // ... rest unchanged
}),
```

- [ ] **Step 2: Run contract tests**

Run: `rtk npm test -- src/__tests__/offlineColdStart.test.ts`

Expected: PASS (all assertions).

- [ ] **Step 3: Commit**

```bash
rtk git add vite.config.ts
rtk git commit -m "fix(pwa): register service worker inline for offline cold start"
```

---

### Task 4: Build verification

**Files:**
- Verify: `dist/sw.js`, `dist/index.html` (build artifacts — not committed)

- [ ] **Step 1: Build**

Run: `rtk npm run build`

Expected: exit 0; PWA precache reports ~115 entries.

- [ ] **Step 2: Verify built SW contains activation hooks**

Run:

```bash
rtk node -e "
const fs = require('fs');
const sw = fs.readFileSync('dist/sw.js', 'utf8');
for (const needle of ['skipWaiting', 'clients.claim', 'NavigationRoute', 'index.html']) {
  if (!sw.includes(needle)) throw new Error('missing: ' + needle);
}
console.log('dist/sw.js OK');
"
```

Expected: prints `dist/sw.js OK`.

- [ ] **Step 3: Verify inline registration in built HTML**

Run:

```bash
rtk node -e "
const fs = require('fs');
const html = fs.readFileSync('dist/index.html', 'utf8');
if (!html.includes('serviceWorker') || html.includes('registerSW.js')) {
  throw new Error('expected inline SW registration, not registerSW.js');
}
console.log('dist/index.html OK');
"
```

Expected: prints `dist/index.html OK` — inline script in `<head>`, no separate `registerSW.js` reference.

- [ ] **Step 4: Run full test suite**

Run: `rtk npm test`

Expected: all tests pass (including new contract tests).

- [ ] **Step 5: Commit** (only if build fixes were needed)

Skip if build passed without code changes.

---

### Task 5: Wiki updates

**Files:**
- Modify: `docs/ai-wiki/decisions/workbox-caching-strategy.md`
- Modify: `docs/ai-wiki/offline-first.md`
- Modify: `docs/ai-wiki/changelog.md`

- [ ] **Step 1: Fix `workbox-caching-strategy.md`**

In the **Update Strategy** section (~line 186), replace the incorrect claim:

> `vite-plugin-pwa` injects `skipWaiting` + `clientsClaim`

With:

> `injectManifest` mode with a custom `src/workers/sw.ts` does **not** auto-inject `skipWaiting` or `clientsClaim` — both are explicit in `sw.ts`. SW registration uses `injectRegister: 'inline'` so registration runs in `<head>`, not on `window.load`.

Add a new subsection **Cold-start navigation fallback** under **Configuration**:

```markdown
### Cold-Start Navigation Fallback

`src/workers/sw.ts` registers an explicit `NavigationRoute` via `createHandlerBoundToURL('/index.html')` with `denylist: [/^\/api\//]`. This ensures Android PWA cold starts offline serve the precached shell for `/`, `/now`, `/schedule`, and all SPA routes instead of Chrome's native offline page.

Requires at least one prior online visit so the precache installs.
```

- [ ] **Step 2: Add cold-start scenario to `offline-first.md`**

Under **Why Offline-First?** or a new **Cold Start** subsection, add:

```markdown
### Cold Start (PWA killed → reopened offline)

| Scenario | Behavior |
|----------|----------|
| First visit, never online | Chrome native offline page — precache not installed yet (expected) |
| Returning user, synced before, killed app, reopen offline | Precached shell loads via SW → React boots → IDB session + data → `OfflineBanner` only |

If users see Chrome's "You're Offline" page with the small app icon after a prior sync, the Service Worker failed to serve the shell — see `workbox-caching-strategy.md` cold-start section.
```

- [ ] **Step 3: Append changelog entry**

Add under `## 2026-06-14`:

```markdown
### Fixed
- Offline cold start on Android installed PWA — `sw.ts` now calls `skipWaiting()` + `clients.claim()` and registers an explicit `NavigationRoute` to precached `index.html`; `vite.config.ts` uses `injectRegister: 'inline'` so SW registration runs in `<head>` instead of `window.load`

### Changed
- `docs/ai-wiki/decisions/workbox-caching-strategy.md` — corrected `injectManifest` skipWaiting/clientsClaim claim; documented cold-start navigation fallback
- `docs/ai-wiki/offline-first.md` — cold-start PWA scenario table
```

- [ ] **Step 4: Commit**

```bash
rtk git add docs/ai-wiki/decisions/workbox-caching-strategy.md docs/ai-wiki/offline-first.md docs/ai-wiki/changelog.md
rtk git commit -m "docs: offline cold-start SW behavior and changelog"
```

---

### Task 6: Manual verification (Android PWA)

No code changes — operator checklist after deploy to staging/production.

- [ ] **Step 1: Install precache (online)**

On Android Chrome: open deployed app → log in → browse `/schedule` briefly → confirm SW active in DevTools → Application → Service Workers.

- [ ] **Step 2: Kill and go offline**

Swipe app away from recents. Enable airplane mode.

- [ ] **Step 3: Cold start offline**

Reopen from Home Screen.

Expected:
- App loads `/now` (not Chrome "You're Offline" page)
- `OfflineBanner` visible
- Schedule and picks show cached data

- [ ] **Step 4: Reconnect**

Disable airplane mode. Confirm sync toast / data refresh works.

---

## Spec Coverage Checklist

| Spec requirement | Task |
|------------------|------|
| `skipWaiting` + `clients.claim()` in `sw.ts` | Task 2 |
| Explicit `NavigationRoute` → `index.html` | Task 2 |
| `injectRegister: 'inline'` in vite config | Task 3 |
| Build produces correct `dist/sw.js` | Task 4 |
| Wiki: workbox ADR correction | Task 5 |
| Wiki: offline-first cold-start scenario | Task 5 |
| Changelog entry | Task 5 |
| Android PWA manual test | Task 6 |
| Auth hardening | Out of scope (per spec) |
| First-visit-offline | Out of scope (per spec) |

## Success Criteria (from spec)

- [ ] Returning synced user cold-starts Android PWA offline → `/now` with cached data
- [ ] Chrome native "You're Offline" page does not appear after prior online visit
- [ ] No regression in online load or SW update behavior
