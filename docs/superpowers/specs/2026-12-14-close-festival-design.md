# Close a past Festival — design (short)

Status: draft, awaiting approval. Date: 2026-12-14. Size: small-to-medium change (one migration, one godlike action, one client purge path).

## Intent and why

After a Festival ends, vira-latas no longer need its lineup, picks, mural or `/festivals` entry. They should keep only their consolidated badges. Reasons given: save local storage on each device, and keep the Festival list clean.

## Goals

- Godlike can **close** a past Festival.
- Closed Festivals disappear from `/festivals` and from every normal user's reach.
- Each client drops that Festival's IndexedDB pack on its next sync.
- Consolidated badges (`user_badge_history`) remain visible on `/profile`.
- Godlike can **reopen** (reversible).

## Non-goals

- Deleting server rows (bands, picks, announcements, memberships). Not needed for the stated reasons.
- Redesigning badges. A future phase (Phase 52, multi-festival badges) owns that.
- Letting normal users hide or close festivals themselves.

## Anti-goals

- Closing a Festival whose badges were never consolidated (would orphan the data badges derive from).
- Any close path that silently drops queued offline picks or posts.
- A second badge archive alongside `user_badge_history`.

## Constraints

- Offline-first: the UI reads IndexedDB only. Closing reaches clients through the existing Festival sync and cache-version path. `shouldInvalidatePack` semantics stay: another Festival's change never wipes the Active pack.
- Prod Supabase has no point-in-time restore. The close is a column flip, so it is reversible.
- Migrations go through `migration-validator`. This design writes no prod-affecting command. Migration is applied by the user, never by an agent (`supabase db push` is denied).

## Approaches considered

1. **Soft close + client purge (chosen).** `closed_at` on the Festival, RLS/list hide it, clients purge the local pack. Reversible, cheap.
2. Hard close with server deletion. Rejected: irreversible, extra safety machinery, no benefit for the stated goal.
3. Client-only hide. Rejected: per-user, no consolidation guard, not a Festival-level action.

## Design

- **Schema:** `festivals.closed_at timestamptz null`. Godlike-only write (same column-GRANT pattern as `features` / `cache_version`).
- **Visibility:** the Festival catalog read and the membership-scoped reads exclude rows with `closed_at` set for non-godlike users. Godlike still sees them in an admin "Closed" list.
- **Close action (godlike, admin panel):** allowed only if the Festival has ended and its badges are consolidated. Today consolidation is year-based, so only Wacken 2026 qualifies. Other Festivals stay blocked until Phase 52 makes their badges consolidatable. The guard is an explicit check, not a silent skip. Error copy explains why.
- **Client purge:** on Festival sync, a Festival with `closed_at` set is dropped from the local catalog and its pack is cleared. If it was the Active Festival, clear the local Active Festival id and redirect to `/festivals` via `FestivalGate`. Pending queued writes for that Festival are flushed first if online, otherwise purge waits until they flush. Never dropped silently.
- **Badges:** untouched. `user_badge_history`, the IDB badge store and `BadgeHistorySection` keep working, because they are outside the Active Festival pack.
- **Reopen:** godlike clears `closed_at`. Clients re-see the Festival and can Join or load it again. Local packs are rebuilt from the server.
- **Copy:** user-facing strings say vira-latas. Four languages (br, en, es, de).

## Left to the builder (marked as proposals)

- Exact RLS shape (policy change vs. filtered view).
- Where the guard reads "badges consolidated" from (a count of `user_badge_history` rows for that year vs. a flag).
- Admin UI placement and confirmation pattern.
- Tests: closed Festival hidden from list, pack purge, Active Festival redirect, queued-write safety, consolidation guard, reopen.

## Docs to update when built

`docs/ai-wiki` pages (domain-model, supabase-schema, sync-engine, routes, flows), `changelog.md`, `public/vira-lata-ds.html` if UI changes.
