# Mural cache-first load — design spec

**Date:** 2026-06-14  
**Status:** Approved (brainstorming)  
**Feature slug:** `mural-cache-first-load`

---

## Problem

Opening `/announcements` shows a full-page “Loading mural…” spinner for several seconds even when announcements are already in IndexedDB.

**Root cause:** `useAnnouncements.refreshFromCache()` reads IDB quickly but keeps `loading === true` until `usersRepository.fetchUserRolesMap()` — a Supabase network call — completes.

**User symptom:** Option A — spinner for seconds, then posts appear (confirmed).

**Desired behavior:** Show cached feed immediately; refresh metadata and (when needed) remote announcements in the background with a subtle “Updating…” hint.

---

## Goals

1. **Instant first paint** from IndexedDB when cache has data (~50ms).
2. **Stale-while-revalidate** for roles, blocked state, and empty-cache sync.
3. **Subtle feedback** while background work runs (`refreshing` + header hint).
4. **Preserve offline-first** — no network on UI read path; network is background only.

## Non-goals

- Caching user roles in IndexedDB (future enhancement).
- Sync on every mural visit when cache already has posts.
- Pull-to-refresh UI.
- E2E tests for this change.

---

## Current architecture (baseline)

| Layer | Behavior |
|-------|----------|
| `useAnnouncements` | On mount: `refreshFromCache()` loads IDB + blocks on `fetchUserRolesMap()` |
| `ReconnectSync` | On login + `online`: `runReconnectSync()` → `announcementsRepository.sync()` |
| `RealtimeSync` | INSERT/UPDATE/DELETE → IDB → `ANNOUNCEMENTS_CHANGED_EVENT` |
| `AnnouncementsPage` | `loading ? spinner : feed` |

---

## Proposed architecture

### Two-phase load in `useAnnouncements`

```
Mount /announcements
        │
        ▼
┌─────────────────────────┐
│ Phase A — IDB only      │  ~50ms
│ • loadAnnouncementsFromCache
│ • loadCrewUsers
│ • loadOfflineAnnouncementsQueue
│ • loadAllAnnouncementReactions
└───────────┬─────────────┘
            │ loading = false → feed visible
            ▼
┌─────────────────────────┐
│ Phase B — background    │  parallel, non-blocking
│ • fetchUserRolesMap()
│ • fetchCurrentUserRole(userId)
│ • fetchIsBlocked(userId)
│ • fetchBlockedPosters()
│ • announcementsRepository.sync() IF online AND cache empty
└───────────┬─────────────┘
            │ IDB writes → ANNOUNCEMENTS_CHANGED_EVENT
            │ refreshing = false
            ▼
       Feed updates in place
```

### Hook state

| State | Meaning |
|-------|---------|
| `loading` | True until Phase A completes. Gates first paint only. |
| `refreshing` | True during Phase B. Drives header “Updating…” hint. |

### Hook API changes

**Split functions:**

- `refreshFromCache()` — Phase A only (IDB reads). Still wired to `ANNOUNCEMENTS_CHANGED_EVENT`.
- `refreshRemote(userId)` — Phase B (network metadata + conditional sync). Runs on mount and on `window` `online` event.

**Return value:** add `refreshing: boolean`.

**Consolidate effects:** Fold existing separate effects for `fetchCurrentUserRole`, `fetchIsBlocked`, and `fetchBlockedPosters` into `refreshRemote` to avoid duplicate Supabase calls.

### Background sync rule

Call `announcementsRepository.sync()` during Phase B **only when**:

- `navigator.onLine === true`, **and**
- `loadAnnouncementsFromCache()` returned **0** announcements.

When cache already has posts, rely on `ReconnectSync` + Realtime — no redundant sync on every mural open.

### Race / lifecycle

- Use `isMounted` (or `AbortController` pattern) in Phase B; do not set state after unmount.
- Concurrent `ReconnectSync.sync()` + mural empty-cache sync is safe: both write IDB; event-driven `refreshFromCache` reconciles.

---

## UI

### Header hint

**Location:** `AnnouncementsPage` header, below `<h1>` title.

**Visibility:** `refreshing === true`.

**Copy (i18n key `updating`):**

| Locale | Text |
|--------|------|
| EN | Updating… |
| BR | Atualizando… |
| ES | Actualizando… |
| DE | Wird aktualisiert… |

**Style:** Match useful-links kicker — `font-mono`, 10px, `--text-muted`, uppercase optional. No spinner.

**A11y:** `aria-live="polite"` on the hint element.

### Feed behavior

- Posts, post box, useful links render as soon as `loading === false`.
- Role chips use `userRoles[authorId] ?? 'normal'` until map arrives; upgrade in place.
- `canModerate` derived from `role` state (set in Phase B) — mod controls appear when role fetch completes.
- **Empty cache + online:** show empty state immediately after Phase A; Phase B sync may populate feed without spinner.

### Design system

Add a brief note under **Offline & sync states** in `public/vira-lata-ds.html`: mural header kicker “Updating…” during background refresh (not a toast).

---

## Error handling

| Failure | Behavior |
|---------|----------|
| Phase A (IDB) | Keep `loading` until resolve; on hard failure log + empty state. No toast. |
| Phase B (network) | Swallow; clear `refreshing`; keep cache UI. Roles default to `'normal'`. |
| Offline | Phase B skips network calls; `refreshing` stays false; feed from cache only. |
| `fetchCurrentUserRole` fails | `role` stays `'normal'` (safe default). |

---

## Files to change

| File | Change |
|------|--------|
| `src/hooks/useAnnouncements.ts` | Split Phase A/B; add `refreshing`; consolidate remote fetches |
| `src/pages/AnnouncementsPage.tsx` | Render `updating` hint when `refreshing` |
| `src/pages/AnnouncementsPage.module.css` | `.updatingHint` styles |
| `src/i18n/AnnouncementsPage_*.json` | Add `updating` key (4 locales) |
| `src/__tests__/useAnnouncements.test.ts` | Tests for loading/refreshing timing |
| `docs/ai-wiki/flows/announcements.md` | Document stale-while-revalidate load |
| `docs/ai-wiki/changelog.md` | Entry on ship |
| `public/vira-lata-ds.html` | DS sync note |

---

## Testing plan

### Unit (`useAnnouncements.test.ts`)

1. **Cache-first:** Seed IDB with announcements; mock `fetchUserRolesMap` with delayed resolve; assert `loading` becomes `false` before roles resolve and announcements are visible.
2. **Refreshing flag:** Assert `refreshing === true` while Phase B in flight, `false` after.
3. **Empty cache sync:** Mock `navigator.onLine`; empty IDB; assert `announcementsRepository.sync` called during Phase B.
4. **Cached posts, no redundant sync:** IDB has posts; assert `sync` not called on mural mount.

---

## Alternatives considered

| Approach | Verdict |
|----------|---------|
| **1. Split cache vs network (this spec)** | ✅ Recommended — minimal, fixes spinner |
| **2. Cache roles in IDB** | Deferred — better repeat offline, larger scope |
| **3. Defer roles only, no UI hint** | Rejected — user wanted “Updating…” (option C) |

---

## Acceptance criteria

1. Repeat visit with cached announcements: feed visible in &lt;200ms; no full-page spinner.
2. While roles/sync fetch runs, header shows “Updating…” (online only).
3. Offline: feed from cache; no stuck spinner; no error toast.
4. First visit empty cache online: empty state immediately, then posts appear when sync completes.
5. Existing Realtime, post, delete, reactions, moderation flows unchanged.
