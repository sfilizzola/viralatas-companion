# Phase 50 — `/now` planning mode (Announcement Lineup)

**Date:** 2026-09-04  
**Status:** Approved  
**Locked UI:** Variant B — Announcement Press (`docs/superpowers/prototypes/now-planning/announcement-press.html`)  
**Route:** `/now` (`RightNowPage`)  
**Gate:** `hasRunningOrder(festival) === false` (Announcement Lineup). Schedule Lineup (`true`) keeps today’s live `/now` unchanged.

## Problem

`/now` is the post-login home. In Announcement Lineup there is no trusted clock, so live/next, stage radar, and presence-on-stage are the wrong product. Phase 49 already walls those off (`isTimedBand`); the page is empty-safe. Phase 50 replaces that emptiness with a **planning home**: who in the pack joined this festival, what names just landed, and who just picked — without pretending anyone is on a stage.

## Locked product choices

- Mix of social + lineup news + personal mood, **pack owns the top**.
- Compact **one-screen** layout. Countdown is a header chip, not its own card.
- Visual language is **Announcement Press** (chosen over Pack Manifest and Kennel Signal): bone pack slab, red announcement ribbon, stacked Band rows.
- Under the pack hero: **just announced** (3 stacked names) then **pack picks** (3 rows).
- **Going** = festival memberships for the Active Festival (including members with zero picks). No new RSVP field.
- Explicitly **out:** pick-progress bar, pack favorites, unanimous list, zero-pick bait, mural teaser, live/next, radar, camping, My Picks planning (Phase 51).

## Architecture

`RightNowPage` is the only route switch:

```
hasRunningOrder?
  true  → existing live tree (useNowData / useNowPlans / radar / presence) — no planning chrome
  false → PlanningNow view + usePlanningNowData — must not call findLivePlan / live next for display
```

Two view trees. Do not sprinkle planning cards into `useNowPlans`. Leftover `start_time` on a band must never become “next” or feed the countdown.

UI reads IndexedDB only (Active Festival pack). Supabase remains the sync target. No new tables.

## Screen anatomy

Top to bottom, one phone screen:

1. **Chip** — era label “Announcement lineup” (or equivalent i18n) + **days until `festivals.starts_at`** in the festival timezone. Chip is not tappable.
2. **Pack hero** — bone slab: kicker “Pack status”, Oswald headline “N vira-latas going” (or “Just you so far”), up to 4 faces then `+` overflow, “See all”, ghosted two-digit count in the top-right of the slab. Tap opens a member sheet (names + avatars). No RSVP toggle.
3. **Just announced** — accent ribbon (`Just announced` + `N new names`, or `First wave` when empty) then newest **3** Bands as **stacked rows** with `01`/`02`/`03` indexes — not a single ` · `-joined line. A name tap opens the existing band detail / pick modal (`useBandDetailModal`), same as `/schedule` announcement grid. Not auto-pick. The prototype Band sheet is a stand-in for that modal.
4. **Pack picks** — last **3** pick **add** events by **other** members: `{displayName} picked {bandName}` plus a relative time. Row tap → same pick modal. If there are no such events, **omit the whole section** (no empty-state copy).

Bottom nav unchanged. `/schedule` remains the full poster.

## Data rules

### Pack / going

- Count and sheet: members of the Active Festival from the cached `crew_users` roster. `loadFestivalMemberships()` only lists festivals joined by the current user and must not be used for peer attendance.
- Membership-gated (same as popularity): people who Left do not appear until they Join again.
- Solo member: still show the hero with “Just you so far.” (i18n). Sheet still opens.

### Days chip

- Source: `Festival.starts_at` + `Festival.timezone`, using the same clock as the rest of the app (`useNow`, including godlike override).
- Display whole days remaining until the festival-local calendar date of `starts_at`.
- If `starts_at` is missing or unparseable: **“dates TBA”**. Never use band `start_time` / `end_time`.
- If the festival-local start calendar date is today or in the past and the festival is still Announcement Lineup: chip shows **today**. Do not flip to live `/now` from the countdown.

`Festival.starts_at` is required on the catalog type today; TBA is the defensive branch, not a new nullable column.

### Just announced

Postgres `bands.created_at` exists; the client `Band` type / IDB row **does not** yet. Phase 50 **must persist `created_at` on the packed Band** (type + catalog save/load + pack SELECT) so this list works offline.

- Sort: `created_at` descending, tie-break `name`.
- Take 3. Exclude nothing extra (ceremonies included if they are in the pack).
- Zero bands: one line “Lineup not posted yet.” (i18n). No placeholder names.
- A first-wave seed that stamps many rows at the same `now()` will look arbitrary among ties; later waves with later `created_at` surface correctly. Do not invent a separate “announcement wave” table.

### Pack picks

- Source: `user_picks` in the Active Festival pack.
- Filter: `user_id !== currentUser`, membership still valid.
- Sort: pick `created_at` descending.
- Take 3 distinct events (same person picking two bands can occupy two rows).
- Ignore un-picks; this is not an undo feed.
- Resolve names from packed crew users + bands. If a band or user is missing from cache, skip that row.

## Empty / error / offline

| Case | Behavior |
|------|----------|
| Never packed this festival | Existing empty/loading patterns for `/now`; no fake members |
| Offline with pack | Show last members, bands, picks |
| Sync failure | Existing queue/toast. No new error banner on this page |
| Stale pack | Acceptable — this era is not live stage truth |

## Components (suggested)

| Unit | Responsibility |
|------|----------------|
| `RightNowPage` | Switch on `hasRunningOrder` only |
| `PlanningNowPage` (name flexible) | Layout; no Supabase |
| `usePlanningNowData` | Members, days/TBA, newest 3 bands, last 3 others’ picks; IDB + existing window events |
| Presentational | Era line, bone pack hero, announced ribbon + stacked rows, activity rows, member sheet |

Reuse `useBandDetailModal` / `BandDetailModalHost`. Do not duplicate pick-write logic.

Copy in all four locales: **vira-latas**, not “crew”.

## Testing

- Flag **on:** existing live `/now` fixtures still pass; no planning chip/hero/announced/activity.
- Flag **off:** live/next, radar, camping/presence-on-stage **not rendered** even if bands have leftover times.
- Going count includes a member with zero picks; excludes a user who Left.
- Announced list is the 3 newest by `created_at` (after Band pack includes that field).
- Activity excludes self; empty → section omitted.
- Unparseable `starts_at` → “dates TBA”.
- Offline: hook returns packed data without network.

## Out of scope

- Phase 51 My Picks planning timeline vs list
- Progress bar, favorites, mural teaser, RSVP column
- New tables
- New visual variants beyond Announcement Press
- A planning-only pick CTA (reuse `BandDetailModalHost`)

## Success

A vira-lata with an Announcement Lineup Active Festival opens `/now` and immediately sees who joined, three newest names, and (if anyone else is picking) three recent picks — all from IndexedDB — and never sees a fake live set.
