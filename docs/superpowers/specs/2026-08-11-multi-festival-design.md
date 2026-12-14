# Multi-festival companion — design

**Date:** 2026-08-11  
**Status:** Approved (grill-with-docs folded 2026-08-11)  
**Feature slug:** `multi-festival`  
**Architecture choice:** Approach A — additive `festival_id` + feature flags  

## Goal

Evolve Viralatas Companion from a single hard-coded Wacken Open Air 2026 app into a **multi-festival** PWA: one account can plan and attend multiple festivals (e.g. Wacken 2027 and Hellfest 2027) with **different or overlapping attendee sets**, without forking the codebase per trip.

## Product decisions (locked)

| Topic | Decision |
|-------|----------|
| Usage model | Parallel festivals (B) toward multi-crew spaces (D): same user, multiple festivals; membership can be a subset or different people per festival |
| Festival | Concrete event instance (not badge “festival cycle”) — see `CONTEXT.md` |
| Membership | Self opt-in from a catalog; ≠ vira-lata identity |
| Festival creation | Ops / seed / laptop tooling only — no in-app create/edit |
| Active context | Single **Active Festival** + switcher; offline switch blocked |
| Catalog before Join | Metadata only (no lineup/social) |
| Leave | Soft leave (keep picks; mural posts remain); **membership-gated counts** |
| Cutover | Backfill all existing users → `wacken-2026`; **new signups get no membership** |
| Godlike | No PWA membership bypass |
| V1 scope | Portable **core pack** (bands, picks, mural, reactions, missed, ratings) + Festival features for Wacken extras; Presence is a feature |
| Cache invalidation | **Per-Festival cache version** (not global wipe for other Festivals) |
| Festival reset | Scoped to `--festival` |
| Badges | Defer multi-festival vest; explore “general vest” later |
| Friend | Global flag unchanged in v1 |
| Satellites | Setlist / MoshSplit not Festival-scoped in v1 |
| Migration | In-place: existing prod data becomes `wacken-2026` |
| Offline | **Active Festival pack** only |
| Social visibility | **Strict**: schedule/social only after opt-in |

## Approach

**A — Additive `festival_id` + feature flags** (chosen over capability-pack abstraction and hard tenant split).

- One Supabase project, one PWA install.
- New `festivals` + `festival_memberships`.
- Scope social/schedule tables with `festival_id`.
- `features` JSON (or equivalent) on each festival gates Wacken-only surfaces.
- Shared auth/profile; per-festival attendance via membership.

Rejected for v1:

- **B (capability packs):** cleaner long-term plugin boundary; extra abstraction before we need Hellfest parity for map/meetup/duck.
- **C (hard tenant split):** fights one-account parallel planning and shared profile.

## Domain & data model

### New tables

**`festivals`**

- `id` (uuid)
- `slug` (unique text, e.g. `wacken-2026`, `hellfest-2027`)
- `name` (display)
- `timezone` (IANA string; Wacken = Europe/Berlin)
- `starts_at` / `ends_at` (timestamptz)
- `features` (jsonb) — optional capability flags for **non-core** surfaces. Core schedule/picks/`/now`/mural/reactions/missed/ratings are always on for every festival in v1 (not behind flags). Example for `wacken-2026`:

```json
{
  "metal_place": true,
  "map": true,
  "duck": true,
  "camp": true,
  "wrap": true,
  "remote_lineup": true
}
```

- `cache_version` (text) — **per-Festival** invalidation token. Client clears/reloads the Active Festival pack only when *that* Festival’s version changes.

A minimal second festival (e.g. Hellfest) ships with all of the above features `false` or omitted.

**`festival_memberships`**

- `user_id`, `festival_id`, `opted_in_at`
- `UNIQUE (user_id, festival_id)`

### Scoped existing tables (add `festival_id`, backfill → wacken-2026)

- `bands`
- `user_picks`
- `announcements`

IndexedDB mirrors and offline queues for these domains must carry `festival_id` the same way.

### User

- `active_festival_id` (nullable FK → `festivals`)
  - Must reference a festival the user is a member of when set.
  - Persistence may also keep a local copy for fast boot; server/profile is source of truth when online.

### Unchanged structurally (Wacken-gated Festival features)

Tables/flows such as `metal_place_config` / `metal_place_windows`, `user_presence`, camp location, duck/push, minimap asset usage, remote lineup plan builders stay as today. They are **enabled in UI/ops only when** the active festival’s `features` include the relevant flag (true for `wacken-2026`, false for a minimal Hellfest seed). **Presence** (camping / Metal Place groups) is not core — it requires those features.

### RLS (direction)

- Authenticated users may **read the festival catalog** (metadata for opt-in).
- Reads/writes of bands, picks, announcements (and crew-facing aggregates) require **membership** for that `festival_id`.
- Fail closed: no membership → no lineup/social for that festival.
- **Godlike does not bypass membership** in normal PWA RLS; ops use service role / laptop tools.
- Attendance aggregates are **membership-gated** (pick counts join current `festival_memberships`).

## UX & flows

### Catalog (`/festivals` or profile section)

- Lists festivals created by ops (metadata only before Join).
- Actions: **I’m going** / **Leave** → membership rows.
- **Leave** removes membership only; picks/ratings/missed kept; mural posts remain; counts stop including the leaver.
- No in-app festival editor.
- New accounts land here with zero memberships (after cutover).

### Active festival

- Switcher among **joined** festivals only (header and/or profile).
- Switch flow: flush current offline queues → require network → download target pack → swap IDB → resubscribe Realtime → persist `active_festival_id`.
- Zero memberships → catalog-first empty state; deep links to `/now` / picks / mural blocked or redirected.
- One membership → auto-activate.
- Leaving the active festival → choose another membership or return to catalog.

### Scoped while active (v1)

- `/now`, `/schedule`, `/my-picks`, `/popular`, `/announcements`
- **Festival crew** = members of the Active Festival (friend rules still apply inside that set).
- When Wacken-only features are off, `/now` still works for sets/conflicts but omits Presence / map / duck / wrap entry points.

### Naming

- Neutralize user-facing “My Wacken” → **My Picks** (components/i18n).
- Shared chrome uses active festival `name`, not hard-coded “Wacken”.

## Sync & offline

**Invariant unchanged:** `UI → IndexedDB ↕ Supabase`.

### Active Festival pack

On activate / reconnect, load for `active_festival_id`:

1. Verify membership.
2. Pull bands, picks (member pickers only), mural, reactions, missed, ratings, Festival crew.
3. Replace IDB domain stores for the pack (clear-and-reload).
4. Subscribe Realtime filtered by `festival_id`.
5. Track that Festival’s `cache_version` locally; invalidate pack only when **this** Festival’s version changes.

Other opted-in festivals are **not** kept cached.

### Switch rules

- Offline switch → **blocked** with a clear message.
- Queued pick/mural ops always include `festival_id`; flush never writes to the wrong festival; flush refuses if membership was revoked.

### Ops

- Seed / lineup / `festival:reset` tools become festival-aware (`--festival <slug>`).
- V1 default slug: `wacken-2026` when flag omitted.

## Feature triage

### Portable core (every festival, v1)

- Auth, global profile
- Festival catalog + opt-in + active switcher
- Lineup / schedule / my picks / popular / `/now` (without Presence groups unless features on)
- Mural + reactions; missed bands; ratings
- Ops seed of festivals + bands
- Per-Festival cache version

### Wacken-only for now (`features.*` on `wacken-2026`)

| Feature | Notes |
|---------|--------|
| Metal Place + windows | Presence / camping–lost cards depend on this world |
| Camp / Presence UI | Gate with `camp` and/or `metal_place` |
| Festival minimap | `infield_map.png` — asset is Wacken-specific |
| Camp HQ geolocation | Keep; gate by `camp` |
| Duck quack + related push | Gate by `duck` |
| Remote lineup sync | wacken.com JSON + godlike phone apply |
| Wrap | Post-festival recap; calendar assumptions |
| Arrival map | Hard-coded Wacken arrival days |
| Timeline gates | Tied to Active Festival bands / Wacken calendar assumptions |
| Official feed adapters | Laptop `lineup:check-official` etc. as Wacken feed adapters |

These are **not deleted**; they are parked behind flags so Hellfest (or any minimal festival) does not show them until redesigned as packs later.

### Deferred

- Multi-festival badge vest (“general vest for all festivals”)
- Generalizing map / meetup / duck into reusable packs for non-Wacken festivals
- Renaming/generalizing `wacken_years` / `wacken_arrival_day` (leave columns; Wacken-gated UI in v1)

### Rename / neutralize (v1 polish)

- `MyWacken*` → My Picks
- User-facing copy that assumes a single festival name

## Error handling

- No memberships → catalog only; schedule/social routes blocked.
- Switch while offline → blocked.
- Leave active → must select another joined festival or catalog.
- Queued write without membership → fail visibly / do not apply.
- Wacken-only route when flag off → hide nav + soft-redirect to `/now`.
- Ops tools without `--festival` → default `wacken-2026` (v1).

## Testing (acceptance bar)

- Migration backfill: existing bands/picks/announcements → `wacken-2026`; all existing users enrolled once.
- New signup: zero memberships → catalog.
- RLS/membership: non-member cannot read that festival’s lineup/mural/crew picks; godlike without Join same.
- Opt-in → set active → IDB pack contains only that festival’s core data.
- Offline pick flush preserves `festival_id`.
- Leave: picks kept; counts drop; mural posts remain.
- Hellfest (or second festival) with flags off: Metal Place / map / duck / wrap / Presence UI absent.
- Two festivals with different members: `/now` Festival crews differ.
- Per-Festival cache version: bumping Festival B does not wipe Active=A pack.

Out of scope for v1 tests: badge multi-festival, generalized map packs, hard tenant isolation.

## Migration sketch

1. Create `festivals`; insert `wacken-2026` with full Wacken feature flags on.
2. Add `festival_id` nullable → backfill all existing scoped rows → set `NOT NULL` + FKs/indexes.
3. Create `festival_memberships`; enroll existing real users (policy TBD in plan: all non-test users, or all users with picks, etc.).
4. Set `active_festival_id` to `wacken-2026` for enrolled users.
5. Ship catalog + switcher (single festival until a second is seeded).
6. Gate Wacken-only nav/screens on `features`.
7. When ready: seed `hellfest-2027` (or similar) with core+mural flags only + bands via ops.

## Explicit non-goals (v1)

- In-app festival CRUD
- Multi-active / mixed-festival feeds
- Prefetch all opted-in festivals for offline
- Badge system redesign
- Separating Supabase projects per festival
- Full feature parity (map, Metal Place, duck, wrap) on non-Wacken festivals
- Per-Festival Friend flag
- Festival-scoped Setlist / MoshSplit
- Godlike implicit membership / spectator without Join
- Global `cache_version` as the only invalidation mechanism once multiple Festivals exist

## Implementation shape (for the plan)

This is one product design but **too large for a single undifferentiated PR**. The implementation plan should phase roughly as:

1. Schema + migrate `wacken-2026` + membership backfill (no UX change yet, or hidden).
2. Active festival context in client (IDB pack + repos filter) while still single festival.
3. Catalog + opt-in + switcher UI.
4. Feature-flag gates for Wacken-only nav/screens.
5. Ops `--festival` wiring + seed a second festival to prove the path.

## Open points for implementation plan (not blocking design)

Resolved in grill + plan (2026-08-11): enrollment backfill + signup A1; `active_festival_id` dual storage; Realtime filter; clear-and-reload pack; membership-gated `band_attendance`; Festival crew sync; soft Leave; per-Festival `cache_version`; Presence as feature; godlike no bypass.

Remaining engineering detail (choose during tasks, not product forks):

- Exact IDB store names cleared in `clearActiveFestivalPack`
- Whether `app_config.cache_version` remains a legacy mirror during transition
- How reactions/missed/ratings queries join festival when they lack a `festival_id` column (via `band_id` / announcement → festival)

## Success criteria

- User can opt into two festivals, switch active festival online, and see correct schedule/picks/mural/crew for each.
- Offline use still works for the **active** festival after first pack load.
- Current Wacken 2026 data and Wacken-only features continue to work when `wacken-2026` is active.
- A second festival can be added via seed without an app fork, with Wacken-only UI hidden.
