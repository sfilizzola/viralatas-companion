# Flow: Close a past Festival

## Purpose
After a Festival ends, godlike can close it so vira-latas stop seeing it and each device drops its local pack. Consolidated badges stay. Reversible via reopen.

## Trigger
Godlike opens Profile -> Godlike Admin -> "Close a past Festival" (`CloseFestivalSection`) and confirms; later, every client's next Festival sync/hydrate.

## Happy Path (Online, Connected)
1. Godlike picks an ended Festival and confirms in the modal.
2. `festivalsRepository.closeFestival(id)` calls RPC `close_festival(p_festival_id)`, then `syncCatalog()`.
3. RPC checks: godlike, Festival exists, `ends_at` past, badges consolidated (temporary Wacken-slug guard, see below). Sets `closed_at = coalesce(closed_at, now())`.
4. Other clients: `ActiveFestivalProvider.hydrate` syncs the catalog; `catalog` (open only) drops the Festival from `/festivals`; godlike sees it in `closedCatalog` with a Reopen button.
5. If it was the client's Active Festival: `purgeIfActiveClosed` flushes queued writes, verifies none pending, clears the pack and Active id; `FestivalGate` redirects to `/festivals`.

## Offline Behavior (Disconnected)
- Godlike close/reopen needs signal (`offline` error -> `closeFestivalErrorOffline`).
- Normal clients keep working from IndexedDB; purge does not run offline and the closed Active pack stays until the next online hydrate.

## Sync Behavior (Reconnect)
Next online hydrate runs the purge: `runReconnectSync` flush -> `countPendingFestivalQueueItems() === 0` -> `clearActiveFestivalPack()` -> `clearActiveFestivalId()` -> best-effort `users.active_festival_id = null`. If the flush fails or items remain queued, the pack is kept and the purge retries on the next hydrate. Local/server Active-id reconcile is skipped while a closed Active Festival is pending purge.

## Relevant Source Files
- `supabase/migrations/20261214000000_festival_closed_at.sql` — column, RPCs, membership insert policy
- `src/lib/festivalClosure.ts` — `isClosed`, `openFestivals`, `closedFestivals`
- `src/repositories/festivals.ts` — `closeFestival`, `reopenFestival`, `purgeIfActiveClosed`, `setActiveFestival` closed check
- `src/lib/db/festivals.ts` — `countPendingFestivalQueueItems`
- `src/components/festival/ActiveFestivalProvider.tsx` — hydrate purge, `catalog` / `closedCatalog`
- `src/components/profile/CloseFestivalSection.tsx`; strings in `src/i18n/GodlikeAdmin_*.json` (`closeFestival*`)

## Data Flow Diagram
```
godlike -> close_festival RPC -> festivals.closed_at
client hydrate -> syncCatalog -> closed Active? -> flush queue -> 0 pending? -> clear pack + active id -> /festivals
```

## Edge Cases
- RPC errors: `not_godlike`, `festival_not_found`, `festival_not_ended`, `badges_not_consolidated` (mapped to localized copy; plain-object errors handled).
- Join on a closed Festival: blocked by the membership insert policy; `setActiveFestival` throws `Festival is closed`.
- The `festivals` SELECT policy is deliberately unchanged: clients need `closed_at` to purge.
- Closing twice keeps the original `closed_at`.
- **Temporary guard:** only `wacken-<end year>` with `user_badge_history` rows whose `festival_slug` equals the Festival slug can be closed (migration `20261214000100`, not applied until the user runs it). Phase 52 (multi-festival badges) replaces this.
- **Known limitation:** a permanently server-rejected queued item keeps the pending count above 0, so the purge never completes (no dead-letter policy yet).
- Badges: `user_badge_history` / `BadgeHistorySection` are untouched by closing (the guard only reads history rows).

## Important Hooks / Services / Repositories
`festivalsRepository`, `useActiveFestival()` (`catalog`, `closedCatalog`), `syncCoordinator.runReconnectSync`.

## Open Questions
- Dead-letter policy for permanently rejected queue items.
- Per-Festival consolidation check (Phase 52).
