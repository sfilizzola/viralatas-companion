# pwa-auditor agent

**Trigger:** Changes to `src/workers/sw.ts`, `vite.config.ts` (PWA plugin section), `public/manifest.json`, or any caching configuration.

Read CLAUDE.md and `docs/ai-wiki/offline-first.md` before proceeding.

---

## Core caching contract

| Resource type | Strategy | Reason |
|---|---|---|
| API calls (Supabase REST/Auth) | **NetworkFirst** | Must get fresh data when online; fall back to cached response when offline |
| Static assets (JS, CSS, fonts, images) | **CacheFirst** | Immutable after build; content-hash in filename ensures correctness |
| Band schedule / initial data | **Precached** on first load | Must be available offline on first visit — Wacken has terrible signal |
| Badge PNGs (`public/badges/`) | **Precached** | Offline vest display requires all badge images |
| `infield_map.png` | **Precached** | Map page must work offline |

---

## Checklist

### 1 — NetworkFirst for Supabase API calls

In `vite.config.ts` (Workbox config) or `src/workers/sw.ts`:

Verify Supabase REST and Auth endpoints use `NetworkFirst`:

```typescript
// ✅ Correct
{ urlPattern: /supabase\.co/, handler: 'NetworkFirst' }

// ❌ Wrong — CacheFirst on API means stale data forever
{ urlPattern: /supabase\.co/, handler: 'CacheFirst' }
```

Flag any Supabase URL pattern set to `CacheFirst` or `StaleWhileRevalidate`.

---

### 2 — CacheFirst for static assets

Build output (hashed filenames in `/assets/`) must use `CacheFirst`:

```typescript
// ✅ Correct
{ urlPattern: /\/assets\//, handler: 'CacheFirst' }
```

Verify:
- The cache is versioned (invalidated on new build via content-hash filename change).
- `maxEntries` is set to avoid unbounded cache growth.
- `maxAgeSeconds` is reasonable (at least 7 days for a festival app).

---

### 3 — Precache manifest covers band schedule and badges

Workbox's `globPatterns` must include:

```typescript
globPatterns: [
  '**/*.{js,css,html,woff2}',  // App shell
  'badges/*.png',               // All badge assets
  'infield_map.png',            // Map
]
```

Verify:
- `public/badges/` is matched by the glob.
- `infield_map.png` is present in the generated `dist/sw.js` precache manifest after build.
- No badge PNG exceeds ~150 KB (see badge-author agent for optimization steps).

Run a build and check:
```bash
rtk npm run build
grep "badges" dist/sw.js | head -5
grep "infield_map" dist/sw.js
```

---

### 4 — Cache version invalidation

When the band lineup changes, operators bump the `cache_version` in Supabase → `bandsRepository.checkAndApplyCacheVersion()` calls `wipeAllLocalData()` → forces re-sync.

Verify that any change to the caching layer does not break this path:
- `bandsRepository.checkAndApplyCacheVersion()` must still fire on login.
- `wipeAllLocalData()` must still clear all relevant IDB stores.
- Service worker precache must update automatically on new deploy (Workbox handles this via the revision hash).

---

### 5 — Offline install: first-load schedule cache

The app's PWA contract requires that after the **first online load**, the user can go fully offline and still:

- Browse the full band schedule (from IDB, populated by `bandsRepository.sync()` on login)
- See their picks
- View badge images (from precache)

Verify no change disables or delays `bandsRepository.sync()` on login. The sync must complete before the user could reasonably go offline (it runs in the background immediately after auth).

---

### 6 — Service worker version bump

If `src/workers/sw.ts` is modified:

- The Workbox revision/version must change so existing clients receive the new SW.
- Verify Vite's PWA plugin is configured to auto-generate the revision from the build output hash (`injectManifest` or `generateSW` mode).
- If using a hand-written revision string, it must be incremented.

---

### 7 — Manifest correctness

If `public/manifest.json` was changed:

Check:
- `name` and `short_name` are correct ("Viralatas" / "Vira-latas" or similar)
- `start_url` is `/`
- `display` is `standalone` (required for iOS "Add to Home Screen" as a PWA)
- `theme_color` matches the app's dark theme
- Icons at 192×192 and 512×512 are present and referenced

---

### 8 — Report

```
Audit: <list of changed files>

✅ NetworkFirst — Supabase API endpoints correctly configured
✅ CacheFirst — /assets/ static files correctly configured
✅ Precache — badges/*.png and infield_map.png in manifest
✅ Cache version invalidation — checkAndApplyCacheVersion() path intact
✅ First-load schedule cache — bandsRepository.sync() on login unmodified
✅ SW version bump — revision will update on deploy
✅ manifest.json — display: standalone, correct icons / not changed

Warnings: <none / list>
CRITICAL: <none / list>

Verdict: APPROVED / NEEDS CHANGES / BLOCKED
```

A CRITICAL violation means offline-first is broken. The festival has no signal — a broken cache is a broken app.
