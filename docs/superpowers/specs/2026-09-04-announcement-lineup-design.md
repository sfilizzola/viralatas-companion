# Announcement Lineup (running order not published)

**Date:** 2026-09-04  
**Status:** Locked after `/grill-with-docs` (2026-09-04). Product language: `CONTEXT.md`. ADRs: `docs/adr/0002`–`0007`.  
**Feature slug:** `announcement-lineup`  
**Phase:** 49 (current). Follow-ups: Phase 50 `/now` planning mode · Phase 51 My Picks planning mode.  
**Context:** Festivals often publish **who** is playing months before the official running order (stage + clock). Today a `Band` is an act at a stage and time (`slot_id` required). That blocks planning picks and forces fake slots. This spec adds a per-Festival **Lineup era** (**Announcement Lineup** vs **Schedule Lineup**) so vira-latas can browse and pick named **Bands** with no stage or time. Every Festival has a Lineup era — not only Wacken. Not **Official running order** (Wacken JSON feed). See `CONTEXT.md`.

**Visual:** **LOCKED B2 — crew billboard** (`docs/superpowers/prototypes/announcement-lineup/locked-b2.html`). Behavior (no times/stages) is in the sections below.

## Problem

`public.bands` requires `slot_id`, `stage`, `start_time`, and `end_time`. Wiki lineup pages are day × stage tables. `/schedule` filters and cards assume a grid. Conflicts, `/now`, map, and Stage Radar assume clocks.

Before an official running order:

- Stage **count and names** may still change.
- A day for a band, if rumored, is not trustworthy enough to seed.
- Vira-latas still need to **pick who they want**. Those picks must survive when times land.

## Goal

1. Per-Festival **Lineup era** (storage: `features.running_order`).
2. **Announcement Lineup:** `/schedule` is B2 (name, image, genre, pick, counts) — no stage, time, day grouping, or conflicts.
3. **Lineup wiki** + seed can store announced acts without slots (one normalized name per Festival).
4. Same **Band** keeps **Picks** when laptop **name match** fills slot fields; then godlike **Lineup era flip**.
5. No **trusted clock** in Announcement Lineup (even if columns are filled). Missing slots after Schedule Lineup must not crash.

## Non-goals (this spec)

- New planning UI for `/now` (Phase 50) or map (unscheduled).
- Storing festival **day** on the band. Rumored days are wiki footnotes only; the app list is flat.
- Separate `announced_acts` table.
- Fake TBA slots to keep `NOT NULL` columns.
- Changing Wacken remote lineup sync (stays `slot_id`-based).
- Auto-merge when one name maps to two official slots.
- Realtime on `public.festivals`.
- Redesigning My Picks beyond empty-safe rows (Phase 51 is the planning-mode UI). Popular stays counts-only in Phase 49.

## Locked decisions

Grill 2026-09-04. Implementation keys in parentheses.

| Topic | Choice |
|-------|--------|
| **Lineup era** | Every Festival: Announcement Lineup (who) or Schedule Lineup (day, time, stage). Not a Festival feature. Not **Official running order**. |
| Storage | `festivals.features.running_order` — `true` = Schedule Lineup; missing/false = Announcement Lineup |
| New vs existing | New Festival → Announcement. Wacken 2026 + Summer Breeze 2026 → Schedule until flip |
| **Trusted clock** | Era is the wall — filled times in Announcement Lineup are ignored (`isTimedBand`) |
| **Lineup era flip** | Godlike, Active Festival, online, **either direction**. Script never flips |
| Visibility | Festival cache version + catalog reload. No `festivals` Realtime. Lag OK |
| **Lineup wiki** | Human SoT for the seed. Incomplete Schedule rows **not added**. One normalized name per Festival in announcement wiki |
| Rumored days | Wiki footnotes only; not on the Band |
| **Leftover Band** | Report, never auto-delete. Still on Lineup / Popular / My Picks name-only until hand-delete |
| **Name match** | Laptop `seed:bands:sync` only. 1:1 → same Band. Official-only slot → INSERT. Ambiguous cluster → skip + exit 1 |
| Remote | Phone Remote lineup sync stays `slot_id`; no name-match |
| Route | Same `/schedule` → `LineupPage`; no new URL |
| Phase 49 other screens | Empty-safe only. `/now` no fake live (Phase 50). My Picks/Popular still list Picks (Phase 51 layout later) |
| RLS | Narrow godlike UPDATE of `festivals.features` + `cache_version` only |
| Approach | One `bands` row; slot fields optional until Schedule Lineup |

## Architecture

```
UI → IndexedDB (bands, picks, festival catalog)
 ↕ sync
 Supabase (nullable slot fields; features.running_order)
```

Announcement vs schedule is **not** inferred from empty columns alone. The flag is the wall (stage names may already sit in rows from a premature sync). Empty columns are the normal data shape before official order.

### Helpers (single meaning)

```ts
hasRunningOrder(festival) → festival.features.running_order === true

isTimedBand(band, festival) →
  hasRunningOrder(festival)
  && band.slot_id
  && band.stage
  && band.start_time
  && band.end_time
```

- **Lineup layout** branches on `hasRunningOrder`.
- **Clock and stage features** (`bandTime` current/next, `/now`, map, Stage Radar, conflict math) use `isTimedBand`. If false: do not treat the band as live, mapped, or conflicting.
- **Pick lists stay visible.** Lineup, Popular, and My Picks still include untimed bands (that is the planning point). They must not throw on null `start_time`. Popular sort: count, then name (no time tie-break for untimed rows). My Picks is not redesigned: if a row has no time, omit timeline chrome on that row rather than hiding the pick.

So: flag off + times already in DB → Lineup is still announcement; `/now` does not show a fake grid. Operator should still sync times and flip the flag in the same pass.

### Components

| Piece | Role |
|-------|------|
| `FestivalFeatureKey` + `hasFestivalFeature` | Add `running_order`; optional `canShowRunningOrder` alias |
| `LineupPage` | If flag off: announcement chrome (banner, search + genre, A–Z). If on: unchanged |
| `BandCard` / band modal | Hide stage, time, conflict, ended/missed, duck when `!isTimedBand` |
| `BandFilters` | Announcement: search + genre only; ignore saved day/stage/hour and `#day-N` |
| Godlike running-order row | Profile; label includes Active Festival name |
| `festivals` repository | Godlike PATCH features + cache_version (online only) |
| `seed:bands:sync` | New match path: announced rows (no `slot_id`) ↔ official rows by name |

No new route, object store, or Realtime topic.

### Data model

`Band` keeps `id` as identity forever.

Always set: `id`, `festival_id`, `name`, `image_url` (nullable as today), `genre` (nullable as today), `category`.

Nullable until official order: `slot_id`, `stage`, `start_time`, `end_time`.

SQL:

- Drop `NOT NULL` on those four columns.
- Replace `UNIQUE (festival_id, slot_id)` with a **partial** unique index `WHERE slot_id IS NOT NULL`.
- Multiple announced rows with `slot_id` NULL are allowed. Operators must not seed two announced rows with the same normalized name in one festival (sync dry-run flags it).

IndexedDB / TypeScript `Band` follow the same nullability. No extra day field.

### Wiki and seed

**Before official order** — `docs/ai-wiki/festivals/<slug>/lineup.md`:

- Flat announced list: name, genre, status (`CONFIRMED` / `TBD` / …), image URL.
- Optional human notes for rumored days — **not seeded**.
- `stages.md` may wait.
- Festival seed: `running_order: false` (or omit the key).

**After official order** — same file becomes day × stage tables with `slot_id` (current Wacken / Summer Breeze shape). Then dry-run sync, apply, then godlike flag on.

Wacken 2026 `docs/ai-wiki/lineup.md` and Summer Breeze 2026 wiki stay as they are.

## Lineup UI (flag off)

**Visual lock: B2 crew billboard** — `docs/superpowers/prototypes/announcement-lineup/locked-b2.html`.

- Banner: running order not published; you can still pick.
- Filters: search + 13 genre pills. No day, stage, or hour range.
- Grid: 2-col posters (`image_url`, initials fallback). Sort pick-count desc then name. **Hero** (full-width 16/9, “Crew favorite”) = first row if that count ≥ 1; if all counts are 0, equal 2-col A–Z and no badge.
- Stamp: count; filled when you picked. Tap stamp = toggle pick. Tap poster = sheet.
- Sheet: pick + who is going. Hidden: stage, time window, conflicts, ended/missed, duck.
- Offline: same as today (IDB bands, queued picks).
- Flag on: today’s Lineup, unchanged.

## Pick survival and sync

```
Announced Gojira (id=U, slot_id null)
  → user_picks (user, U, festival)
  → wiki rewritten to day × stage
  → seed:bands:sync dry-run / --apply
      UPDATE id=U SET slot_id, stage, start_time, end_time
  → godlike running_order = true
  → picks and counts already correct
```

**Name match** (inside one `festival_id`): trim, collapse internal whitespace, Unicode NFKC, case-insensitive.

| Dry-run case | Apply |
|--------------|--------|
| One announced ↔ one official | UPDATE announced row (keep `id`) |
| Official spelling differs | Operator renames announced row first (same `id`) |
| Official slot, no announced name | INSERT new band (zero picks) |
| Announced name, no official slot | **Leftover Band**: leave nullable; report; **never delete**; still on Lineup |
| Two official slots, one name (or two announced, one name) | **Ambiguous name cluster**: dry-run reports; `--apply` **skips it** (other matches still apply) and exits non-zero |

Wacken **remote** lineup sync stays on `slot_id` (festivals that already have an order). Destructive `seed:bands` still wipes picks — unchanged warning.

Operator order: wiki → dry-run → apply → flip flag. Do not flip on with an empty slot grid unless leftover untimed rows are acceptable (they stay on Lineup without times via `isTimedBand`).

## Godlike toggle and RLS

Today: no client UPDATE on `public.festivals` (ops / service role only).

This spec:

- Policy: godlike may `UPDATE` **only** `features` and `cache_version`.
- UI: Godlike admin on Profile, not global `app_settings`. Shows Active Festival name. Offline → need-signal toast.
- After write: bump that festival’s `cache_version` so crew pack-check reloads catalog + bands (same as lineup sync). No `festivals` Realtime.

Turning the flag **off** again restores announcement Lineup and makes `isTimedBand` false for everyone (hard wall if a festival republishes stages).

## Empty-safe

`isTimedBand` is the only gate. Incomplete rows after the flag is on (unmatched announced names) hide stage/time on cards/modals and stay out of `/now` / map / conflicts.

## Error handling

| Case | Behavior |
|------|----------|
| Toggle offline | No write; need-signal |
| Toggle RLS / network fail | Error on the row; flag unchanged locally until retry |
| Sync ambiguous names | Dry-run lists them; `--apply` skips that cluster, applies the rest, exits non-zero |
| Pack not yet refreshed | User may see old era until cache_version check (acceptable; same as band sync) |
| `#day-N` while announcement | Ignore |

## Testing

- Festival invariants list includes `running_order`.
- `hasRunningOrder` / `isTimedBand` unit tests (flag off with filled times → untimed; flag on with nulls → untimed).
- Lineup: announcement chrome when off; schedule chrome when on.
- `bandTime` / conflict helpers ignore untimed bands; Popular / My Picks still list them.
- Name-match dry-run: hit, miss, rename-needed, ambiguous.
- Partial unique index: two NULL `slot_id` rows same festival allowed; duplicate non-null `slot_id` rejected.
- i18n: banner + godlike label + hint in `br`, `en`, `es`, `de`.

Manual: seed a festival with `running_order` off and untimed bands; pick; apply a fake official order; flip flag; picks still there. Confirm `/now` empty before flip even if an operator pasted times early.

## Acceptance criteria

1. Active Festival in **Announcement Lineup**: `/schedule` is B2 (hero + 2-col, search + genre, pick + counts, no stage/time/day/conflict).
2. Picks persist after **name match** fills slots and godlike **Lineup era flip** to Schedule Lineup.
3. Godlike can flip the Active Festival era online (either direction); others see it after `cache_version` pack **and** catalog reload.
4. No **trusted clock** → no live/conflict/map; Lineup / Popular / My Picks still show the Band. **Leftover Bands** still on `/schedule` after Schedule Lineup.
5. Wacken / Summer Breeze 2026 start **Schedule Lineup**; new Festivals start **Announcement Lineup**.
6. Wiki contract: flat announced `lineup.md` vs day × stage; rumored days footnotes; leftovers reported not deleted.
7. Offline announcement Lineup still works from IDB.

## Relevant existing code

- `src/pages/LineupPage.tsx` — `/schedule`; i18n `SchedulePage`; CSS `SchedulePage.module.css`
- `src/components/BandCard.tsx`, band detail modal, `BandFilters`
- `src/types/festival.ts` — `FestivalFeatureKey`
- `src/lib/festivalFeatures.ts`
- `src/components/profile/FeatureFlagsSection.tsx` / `GodlikeAdminPanel.tsx` — pattern for toggles; this flag is **festival-scoped**, not `app_settings`
- `src/repositories/festivals.ts` — catalog sync; add godlike feature write
- `src/services/bandTime.ts` — current/next/conflict
- `supabase/migrations/` — `bands` NOT NULL + unique slot; `festivals` RLS
- `supabase/seed/` — `seed:bands:sync`, `seed:festival` feature JSON
- Wiki: `domain-model.md` (Band), `supabase-schema.md`, `routes.md` (`/schedule`), `add-festival-ops.md`, `lineup-sync.md`, `docs/ai-wiki/lineup.md` (Wacken, already timed)

## Implementation notes (for planning)

- Prefer one `isTimedBand` helper over scattered null checks so the hard wall cannot drift.
- Huashu prototypes after the written plan, before production React.
- After ship: wiki (Band nullability, feature key, `/schedule` announcement mode, sync name-match, godlike RLS) + changelog. DS section when Lineup visuals land (`public/vira-lata-ds.html` + `#ds-manifest`).
- Do not run destructive `seed:bands` against production as part of this work.
