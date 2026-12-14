---
description: Where things live in src/ and which file to open first
paths:
  - "src/**"
---

# Architecture map

Details and rationale: `docs/ai-wiki/architecture.md`, `docs/ai-wiki/routes.md`. Routes live in `src/App.tsx`; do not duplicate the route list here.

## Layout

```
src/
  components/      shared UI; components/sync/ = SyncOrchestration + per-domain sync
  pages/           route-level pages
  ui/              low-level primitives
  hooks/           custom hooks (useBadgeContext, useNowData composables, ...)
  repositories/    data access (picks, announcements, duck, ...)
  services/        domain services (badges, time, stage colors, livePreview, ...)
  lib/             supabase.ts, db.ts (shim -> db/), db/ (IndexedDB modules), realtimeSync.ts, sync.ts, pushSubscription.ts, i18n.ts
  workers/sw.ts    service worker
  types/           shared types
  i18n/            translations: br, en, es, de
  __tests__/       vitest tests
supabase/          migrations/ (source of truth), functions/ (one folder per EF), seed/
public/            shippable assets only (DS, badges, fonts, maps, manifest)
docs/ai-wiki/      architecture wiki; docs/superpowers/{specs,plans} = design provenance
```

## Which file first

| Area | Data / logic | Presentation |
|------|--------------|--------------|
| Badges | `useBadgeContext.ts`, `services/badges/` (`engine`, `persistMetadata`) | `BadgesDisplay.tsx`, `stackLayout.ts` |
| `/now` live view | `useNowData.ts` composes `useNowCache`, `useNowPlans`, `usePresenceRealtime`, config hooks; plans in `livePreview.ts` | `RightNowPage.tsx` |
| `/now` planning (Announcement Lineup) | `usePlanningNowData.ts`, `services/planningNow.ts` | `PlanningNowView` |
| Announcements mural | `useAnnouncements.ts`, `announcementsRepository` | `AnnouncementsPage.tsx` |
| Picks / schedule | `usePickActions`, `useBands`, `picksRepository` | Schedule / My Picks / Popular pages |
| Sync on reconnect | `components/sync/SyncOrchestration.tsx` + domain sync components | `App.tsx` mounts orchestration only |
| Realtime | `lib/realtimeSync.ts` -> `subscribePostgresChanges()` | hook/repository call sites |
| IndexedDB | `src/lib/db/*.ts` | never read Supabase directly from UI |

Crew location counts for badges use `computeCrewLocationCounts()` in `livePreview.ts` (same rules as `/now` Lost/Camping cards).

Stage colors live in `src/pages/LineupPage.tsx`; unknown stages fall back to `var(--accent)`. Stage tables per festival: `docs/ai-wiki/stages.md`, `docs/ai-wiki/lineup.md`, `docs/ai-wiki/festivals/<slug>/`.

## Prefer / avoid

Prefer repository abstractions, explicit domain logic, deterministic state transitions, optimistic UI updates. Avoid: server-dependent UI reads, bypassing sync abstractions, coupling components to Supabase, duplicating sync logic.
