# Domain Model

## Purpose

Document the real-world entities, their relationships, business rules, and invariants.

---

## Relevant Source Files

- `src/types/index.ts` — Shared type re-exports
- `src/types/festival.ts` — `Festival`, `FestivalMembership`, `FestivalFeatureKey` (includes storage key `running_order`)
- `src/lib/festivalFeatures.ts` — Feature gate helpers (`hasFestivalFeature`, `canShowMap`, …, `hasRunningOrder`)
- `src/services/timedBand.ts` — `isTimedBand` / `timedBands` / `normalizeBandName` (trusted-clock hard wall)
- `src/services/announcementMatch.ts` — laptop name-match plan (`planNameMatches`)
- `src/services/announcementLineup.ts` — `/schedule` B2 sort + hero split
- `src/services/planningNow.ts` — planning newest-Band/countdown/roster/activity projections
- `src/components/profile/RunningOrderSection.tsx` — godlike Lineup era flip
- `supabase/migrations/20260904000000_announcement_lineup.sql` — nullable slots, partial unique, godlike festivals UPDATE
- `supabase/migrations/20260905000000_bands_created_at.sql` — canonical Band announcement timestamp, null backfill, `DEFAULT now()`, `NOT NULL`
- `src/lib/festivalCacheVersion.ts` — Per-Festival pack invalidation predicate
- `src/lib/db/festivals.ts` — Active Festival id/cache meta + `clearActiveFestivalPack()`
- `src/repositories/festivals.ts` — Catalog, memberships, Join/Leave, switch + pack load
- `src/components/festival/ActiveFestivalProvider.tsx` — Active Festival context
- `src/hooks/useActiveFestival.ts` — Context consumer
- `supabase/migrations/` — Database schema (source of truth)
- `src/repositories/` — Business rules enforcement
- `src/services/bandRatings.ts` — Eligibility, aggregates, Popular sort helpers
- `src/services/ratingStats.ts` — Wrap + badge rating snapshot (`buildRatingStatsSnapshot`)
- `src/repositories/ratings.ts` — Rating writes, offline queue, reconnect sync, Realtime
- `src/lib/db/ratings.ts` — IndexedDB `user_band_ratings` + `offline_band_ratings` stores
- `src/hooks/useBandRatings.ts` — UI hook over crew-wide IDB snapshot
- `src/contexts/BadgesEnabledContext.tsx` — App-wide, fail-hidden live-vest gate
- `src/services/badges/currentFestivalYear.ts` — Evergreen live filter plus independent archive-year selection

---

## High-Level Explanation

Viralatas Metaleiros is a small group (~20 people) of **vira-latas** who can opt into one or more **Festivals** (Phase 47 multi-festival). Wacken Open Air 2026 is the first Festival; more can be seeded. The domain models:

1. **Festival** — Concrete event instance (lineup, dates, features, cache version)
2. **FestivalMembership** — Opt-in that a vira-lata is going to a Festival
3. **User** — A vira-lata account (may have zero/many memberships; one Active Festival preference)
4. **Band** — An act on a Festival's lineup (scoped by `festival_id`)
5. **UserPick** — Interest in seeing a band (scoped; social counts are membership-gated)
6. **UserPresence** — Where the vira-lata is right now (camping / Metal Place — feature-gated)
7. **UserMissedBand** — A band the vira-lata actually watched (marked after the fact)
8. **DuckQuack** — Social "quack" during a live set (Phase 20; feature-gated)
9. **PushSubscription** — Device-level Web Push registration (Phase 20)
10. **Announcement** — Mural post on a Festival (scoped by `festival_id`)
11. **BlockedPoster** — Manager blocking moderation rules
12. **UserBadgeHistory** — Frozen year-badge row after godlike consolidation (Phase 29)
13. **UserBandRating** — 1–5 concert score (Phase 32)
14. **CampLocation** — Shared campground GPS (Phase 45; feature-gated)

Canonical product language: `CONTEXT.md` (Festival, Active Festival, Festival crew, Leave, membership-gated counts, Festival features, Active Festival pack, Festival cache version, **Band**, **Lineup era**, **Announcement Lineup**, **Schedule Lineup**, **Official running order**).

---

## Entities

### Festival

**Essence**: A concrete event instance with its own lineup, dates, attendees, mural, and optional feature flags — e.g. Wacken Open Air 2026. Not a repeating brand, and not the badge “festival year.”

```typescript
type FestivalFeatureKey =
  | 'metal_place' | 'map' | 'duck' | 'camp' | 'wrap' | 'remote_lineup'
  | 'running_order'; // storage key for Lineup era — not a Festival feature in product talk

type FestivalFeatures = Partial<Record<FestivalFeatureKey, boolean>>;

type Festival = {
  id: string;
  slug: string;                 // e.g. 'wacken-2026'
  name: string;
  timezone: string;             // e.g. 'Europe/Berlin'
  starts_at: string;            // ISO 8601
  ends_at: string;
  features: FestivalFeatures;   // optional capabilities; core schedule/picks/mural always on
  cache_version: string;        // Festival cache version (pack invalidation token)
  closed_at: string | null;     // set = Festival closed (hidden from vira-latas); null/missing = open
};
```

**Festival features** (optional extras): Metal Place, map, duck, camp, wrap, remote lineup. Core schedule / picks / `/now` / mural exist for every Festival. Wacken 2026 seeds those extras `true`. **Lineup era is not a Festival feature** — every Festival has one. The JSON still stores it as `running_order` on the same `features` object.

**Lineup era** (every Festival): **Announcement Lineup** (named Bands only) or **Schedule Lineup** (day, time, and stage). Distinct from **Official running order** (Wacken JSON feed / `remote_lineup`). `features.running_order === true` → Schedule Lineup; missing/false → Announcement Lineup.

**Hard wall (`isTimedBand`):** live/next, conflicts, map, and schedule chrome require **both** Schedule Lineup **and** non-null `slot_id` / `stage` / `start_time` / `end_time`. Era is the flag — filled columns must not leak clocks in Announcement Lineup (including leftover Bands after a flip).

**Trusted clock / name match:** Laptop `seed:bands:sync` pairs one announced Band to one official slot by `normalizeBandName` (same Band, picks stay). Ambiguous name clusters are skipped (apply the rest, exit 1). Leftover Bands are reported, never auto-deleted, and stay listed on Lineup. Official-only slots INSERT a new Band (zero picks). Name match is laptop-only; Wacken remote lineup sync stays `slot_id`.

**Festival catalog**: Ops/seed-created list. Before membership, a vira-lata sees **metadata only** (name, dates, timezone) — not lineup, picks, or mural. How to add a Festival → [add-festival-ops.md](add-festival-ops.md).

**Invariants:**
- `slug` unique
- Catalog SELECT open to all authenticated users
- No client INSERT/DELETE (ops / service role)
- **Godlike exception:** UPDATE `features` + `cache_version` only (column GRANT after table UPDATE revoke) — Lineup era flip either direction and pack invalidation
- Godlike does **not** bypass membership for normal PWA reads/writes — must Join like anyone else
- `closed_at` is written only through the godlike `close_festival` / `reopen_festival` RPCs (the column GRANT is unchanged: still only `features`, `cache_version`)

**Lifecycle:**
1. Ops seeds Festival rows (`supabase/seed/festivals.ts`, demo festivals, etc.)
2. Cutover backfill grants membership on `wacken-2026` to existing accounts
3. New accounts after cutover start with **no** memberships — Join from `/festivals`
4. **Closing** (godlike, Profile admin): after a Festival has ended and its badges are consolidated, godlike closes it (`closed_at = now()`). The client filters closed Festivals out of the `/festivals` catalog (`catalog`; godlike sees them in `closedCatalog`), cannot Join or Activate them, and purges the local pack of a closed Active Festival (flush queued writes first). Server rows (bands, picks, announcements, memberships) are **not** deleted. Godlike can **reopen** (`closed_at = null`); clients re-see it and can Join/Activate again, rebuilding the pack from the server.
5. **Badges are untouched by closing.** `user_badge_history` (UserBadgeHistory), its IDB store and `BadgeHistorySection` live outside the Active Festival pack and keep showing on `/profile`.
6. **Temporary guard (until Phase 52):** `close_festival` only allows a Festival whose slug is `wacken-<end year>` and that has `user_badge_history` rows with `festival_slug` equal to the Festival slug, because consolidation is year-based and Wacken-only today. Phase 52 (multi-festival badges) replaces this slug check with a per-Festival consolidation check. Flow: [flows/close-festival.md](flows/close-festival.md).

---

### FestivalMembership

**Essence**: Opt-in that a signed-in vira-lata is going to a specific Festival (“I’m going”). Required to see that Festival’s lineup social surfaces.

```typescript
type FestivalMembership = {
  user_id: string;
  festival_id: string;
  opted_in_at: string;          // ISO 8601
};
```

**Invariants:**
- Composite PK `(user_id, festival_id)`
- Own-row INSERT/DELETE; SELECT own + peers who share a Festival (`is_festival_member`)
- Distinct from having an account — zero, one, or many memberships allowed

**Leave Festival:**
- Deletes the membership row (“Leave”)
- Picks and related per-band records are **kept** so re-Join restores them
- Kept picks do **not** count in popularity / who’s-going / `/now` until membership returns (**membership-gated counts**)
- Mural posts already made **remain** visible to the Festival crew (not auto-hidden on Leave)
- Leaving the Active Festival clears local Active Festival id (redirect → `/festivals` via `FestivalGate`)

---

### Active Festival / Active Festival pack / Festival cache version

**Active Festival**: Which Festival a given vira-lata is currently working in — a personal preference (`users.active_festival_id` + IDB meta), not a global app mode. Schedule, picks, mural, and `/now` social are scoped to it. Switching requires network to clear and reload the pack.

**Active Festival pack**: Offline IndexedDB dataset for the Active Festival only — bands, crew roster, picks, mural, reactions, missed, ratings, presence/config/camp stores listed in `FESTIVAL_PACK_OBJECT_STORES`. Cleared via `clearActiveFestivalPack()` on switch or Festival cache version mismatch. Session, meta, and badge history are kept.

**Festival cache version**: Per-Festival invalidation token on `festivals.cache_version`. When the Active Festival’s remote version differs from the local pack marker, the client clears and reloads **that** Festival’s pack only. Changing another Festival’s version must not wipe the Active pack (`shouldInvalidatePack`).

**Festival crew**: Vira-latas with membership on the Active Festival. `/now`, popular, and who’s-going use this set (friend/camping rules still apply inside it). `crew_users` IDB holds this roster — not the global account list.

---

### User

**Essence**: A vira-lata account (group identity). Not the same as Festival membership.

```typescript
type User = {
  id: string;                           // uuid from Supabase Auth
  email: string;                        // Unique, from auth.users
  display_name: string | null;          // Self-chosen name
  avatar_url: string | null;            // Avatar image URL
  preferred_language: 'br' | 'en' | 'es' | 'de';
  is_test_user: boolean;                // Created for testing
  is_friend?: boolean | null;           // Attending but not camping; excludes from camping/lost groups and location badges
  role: UserRole;                       // 'normal' | 'manager' | 'godlike'
  created_at: string;                   // ISO 8601
  wacken_years: number[];               // [2018, 2019, 2022, 2024]
  country: Country | null;              // 'br', 'de', 'us', etc.
  wacken_arrival_day?: string | null;   // Date (e.g., '2026-07-27') for badges
  active_festival_id?: string | null;   // Active Festival preference (must be a membership)
};

type UserRole = 'normal' | 'manager' | 'godlike';
type Country = 'de' | 'es' | 'br' | 'us' | 'co' | 'be' | 'other';
```

**Invariants:**
- Exactly one user per email (Supabase Auth enforces)
- `sfilizzola@gmail.com` is always role='godlike' (trigger `handle_new_user()`)
- All other signups are role='normal'
- Only godlike can assign badges, edit test configs, time travel
- Only manager+ can block posters
- `is_friend = true` → user does not appear in camping/lost crew groups; `PresenceToggle` is hidden; location badges (`metal-place-2026`, `bbq-crew`, `lost-together`) cannot be earned; they are excluded from `crewLocationCounts` (via `computeCrewLocationCounts` / `groupCrewLivePlans`) used to gate crew-location badges for others
- `is_friend = true` → user is excluded from the `ArrivalMap` (`/announcements`) — rows, avatar clusters, and the collapsed-view "X arrived · Y to arrive" totals all derive from non-friend crew members only. The matching arrival-day picker in `EditProfileForm` (`/profile`) is also hidden for friend users; `wacken_arrival_day` is set to `null` on save when the picker is hidden so a stale value cannot be re-published.
- Only godlike can toggle `is_friend` (via admin panel)
- `NULL` and `false` are both treated as non-friend
- `active_festival_id` when non-null must reference a Festival the user is a member of (`enforce_active_festival_membership` trigger)
- Godlike does **not** get implicit membership on every Festival

**Lifecycle:**
1. User signs up (email/password via Supabase Auth)
2. `auth.on_auth_state_changed` fires
3. `handle_new_user()` trigger creates row in `public.users` (no auto membership after cutover)
4. User Joins from Festival catalog → optional set Active Festival → pack loads
5. User profile hydrates from IndexedDB + Supabase

---

### CrewUser (crew profile cache)

**Essence**: Lightweight **Festival crew** roster row cached in IndexedDB (`crew_users` store) for social features — `/now`, live vest, wrap stats, arrival map. Holds members of the **Active Festival**, not every account. Synced from `public.users` (scoped) on reconnect / pack load.

```typescript
type CrewUser = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  wacken_arrival_day?: string | null;
  is_friend?: boolean | null;
  special_badges?: string[];   // Godlike-assigned badge slugs (Phase 31)
};
```

**Invariants:**
- Replaced atomically on each `usersRepository.syncCrew()` (clear + put all rows)
- Missing `special_badges` on legacy rows → `[]` (schemaless store; no IDB version bump)
- Live vest display reads `special_badges` and `is_friend` from this cache — not live Supabase queries
- Auth metadata hydrated from crew row on reconnect when drift detected

**Lifecycle:**
1. `runReconnectSync()` or cache-version invalidation calls `syncCrew()`
2. `saveCrewUsers()` writes roster + emits `CREW_USERS_CHANGED_EVENT`
3. `useSocialSnapshot` / hooks read via `useCrewUsersCache()`

See also: **Crew profile cache** in `CONTEXT.md`; Phase 31 in [architecture.md](architecture.md#social-snapshot-flow-phase-31).

---

### Band

**Essence**: A named act on a **Festival**’s lineup. Identity is the act (`id`), not a stage or time slot. In **Announcement Lineup** the Festival knows the Band; in **Schedule Lineup** it also knows day, time, and stage. Slot fields are nullable (Phase 49).

```typescript
type Band = {
  id: string;                  // uuid
  festival_id: string;         // FK → festivals (scoped lineup)
  slot_id: string | null;      // unique per festival where not null
  name: string;                // "Slipknot", "Alestorm", etc.
  stage: string | null;
  start_time: string | null;   // ISO 8601 when scheduled
  end_time: string | null;
  image_url: string | null;    // Thumbnail from wacken.com
  genre: string | null;        // One of 13 canonical labels (Phase 25 collapse)
  category: BandCategory | null; // 'band' | 'ceremony'
  created_at: string;          // Required in freshly packed client rows
};
```

**Canonical genres (13)** — after Phase 25 collapse, every band carries one of:

`Black Metal` · `Death Metal` · `Doom Metal` · `Folk Metal` · `Hard Rock` · `Heavy Metal` · `Metal` · `Metal Battle` · `Metalcore` · `Party Metal` · `Power Metal` · `Punk` · `Thrash Metal`

Full old→new mapping: **[genre-collapse-mapping.md](genre-collapse-mapping.md)** (wiki lookup table) · `src/services/genreGuide.ts` (`GENRE_COLLAPSE_MAP`). **Why collapse:** [ADR: Genre Collapse to 13 Canonical Labels](decisions/genre-collapse-canonical-labels.md).

**Party Metal** is locked to Alestorm + Airbourne only (badge condition unchanged).

**Invariants:**
- `(festival_id, slot_id)` unique **where `slot_id IS NOT NULL`** (partial unique index). Many announced Bands may share null `slot_id`.
- Band list mutable by godlike / remote lineup sync / laptop seed only
- RLS: SELECT only for Festival members (`is_festival_member(festival_id)`) — no godlike bypass
- Performances don't overlap by stage within a Festival (timed Bands only)
- PostgreSQL `category` is nullable. PostgreSQL `created_at` is `NOT NULL DEFAULT now()`, matching the required generated/client pack string
- Legacy IndexedDB rows may still omit/null `created_at`; `newestAnnouncedBands()` treats missing, null, or invalid timestamps as oldest rather than promoting them

**Stages** (Wacken 2026 — 8 total):
```
Main Infield (3):  Faster (blue), Harder (orange), Louder (purple)
Outside (2):       W.E.T. (red), Headbangers (teal)
Specialized (3):   Wasteland (dark blue), Wackinger (gray), Welcome to the Jungle (gold)
```

**Lifecycle:**
1. Godlike/ops seeds bands for a Festival (`npm run seed:bands` / sync / remote lineup)
2. Active Festival pack caches complete Band rows, including `category` and `created_at`, to IndexedDB on Join/switch
3. User references bands by id in picks (same `festival_id`)

---

### UserPick

**Essence**: A vira-lata has decided to watch a band on a Festival.

```typescript
type UserPick = {
  user_id: string;             // uuid, foreign key to users
  band_id: string;             // uuid, foreign key to bands
  festival_id: string;         // denormalized from band; membership-scoped
  created_at: string;          // ISO 8601, when pick was made
};
```

**Invariants:**
- Exactly one pick per (user_id, band_id) pair
- User can't pick the same band twice
- Unpicking is deletion (not soft-delete)
- INSERT/DELETE require membership on `festival_id`; band must belong to that Festival

**Business Rules:**
- User can pick any number of bands on Festivals they have joined
- Can unpick at any time (even during the performance)
- Social attendance uses **membership-gated counts** — only pickers who currently have Festival membership count in popular / who’s-going / `band_attendance`

**Lifecycle:**
1. User toggles a band in any view (Schedule, My Picks, etc.)
2. `picksRepository.toggle()` writes to IndexedDB immediately (optimistic)
3. Async Supabase call made; if fails, queued to offline_picks
4. Other users see the pick via Realtime subscription within ~3s

---

### UserBandRating

**Essence**: After a set ends, a vira-lata scores how good the concert was (1–5 paw icons). One row per `(user_id, band_id)`.

```typescript
type BandRatingScore = 1 | 2 | 3 | 4 | 5;

type UserBandRating = {
  user_id: string;             // uuid, foreign key to users
  band_id: string;             // uuid, foreign key to bands
  score: BandRatingScore;      // 1 (worst) … 5 (best)
  rated_at: string;            // ISO 8601, last score change
};
```

**Eligibility** (`canRateBand()` in `src/services/bandRatings.ts` — all must pass):

| Rule | Rationale |
|------|-----------|
| `band.category !== 'ceremony'` | Ceremony slots are not rateable concerts |
| User has an active pick for the band | Must have intended to watch it |
| Band is not marked missed for this user | "Didn't see" disqualifies rating |
| `band.end_time < now` | Rating unlocks only after the set ends |

Rating UI appears only in `BandDetailModal` when `canRate` is true. No inline rating on schedule cards.

**Clear / purge rules** (row deleted locally + on Supabase):

| Trigger | Behavior |
|---------|----------|
| Tap the same paw score again | Toggle off — clears rating (`toggleRating`) |
| "Clear" text button in `BandRatingInput` | Sets score to `null` |
| Unpick band | `usePickActions` → `ratingsRepository.clearRating()` |
| Mark band as missed | `useBandDetailModal` → `clearRating()` on first miss |

**Change rules:**

- Any eligible score 1–5 can be set or changed at any time while still eligible
- Tapping a different score replaces the previous score (upsert)

**Aggregates** (client-side, not stored in Postgres):

```typescript
type BandRatingAggregate = { avg: number; count: number };
```

- `computeRatingAggregates(allRatings)` groups all crew rows by `band_id`
- **Average includes every rater**, including the current user; a solo rating → `avg === score`, `count === 1`
- `/popular` rating mode sorts bands with `count ≥ 1` by: **avg desc → count desc → `start_time` asc**
- Ceremony bands excluded from the rated list even if rows existed
- Display uses `formatRatingAvg()` (one decimal, trailing zero trimmed); sort uses raw `avg`

**Invariants:**

- Composite primary key `(user_id, band_id)` — at most one score per user per band
- `score` constrained to 1–5 in DB and TypeScript
- Ratings are crew-visible (SELECT open to all authenticated users)

**Offline-first lifecycle:**

1. UI reads crew-wide ratings from IndexedDB store `user_band_ratings` (IDB v11)
2. `setRating` / `clearRating` / `toggleRating` write IDB immediately → `RATINGS_CHANGED_EVENT`
3. Online: upsert/delete on `public.user_band_ratings`; on failure → `offline_band_ratings` queue
4. Offline: queue only; `runReconnectSync()` flushes queue then `syncCrewFromRemote()` full replace
5. Peer changes arrive via Realtime → `ratingsRepository.subscribeToRealtime()` → IDB patch

**Relevant source files:**

- `supabase/migrations/20260528100000_phase32_user_band_ratings.sql`
- `src/components/BandRatingInput.tsx`, `src/components/icons/PawIcon.tsx`
- `src/hooks/useBandRatings.ts`, `src/hooks/useBandDetailModal.ts`
- `src/pages/PopularPage.tsx` — dual sort mode + aggregate display on cards

**Out of scope (Phase 32):** read-only rating on My Picks, `/wrap` stats, badge conditions → `FUTURE_IDEAS.md` #8–#10.

---

### UserPresence

**Essence**: Where is the vira-lata right now?

```typescript
type UserPresence = {
  user_id: string;             // uuid
  is_camping: boolean;         // True if at the campground
  is_at_metal_place?: boolean; // True if at the Metal Place (festival area)
  updated_at: string;          // ISO 8601, last status change
};
```

**Invariants:**
- Only one presence row per user
- `is_at_metal_place` is set only during festival day window (godlike-configurable)

**Business Rules:**
- Camping status is user-set (PresenceToggle component)
- Metal Place status is godlike-controlled via configurable windows (`metal_place_windows` rows)
- Presence is visible to all crew (for "where is everyone?" context)
- All decision logic lives in `src/services/presencePolicy.ts` (pure, no I/O): window check, toggle resolution, auto-clear camping, auto-checkout. Orchestration (policy → repo) lives in `src/services/presenceService.ts`. `presenceRepository` is pure I/O only. (Phase 42.A)

**Lifecycle:**
1. User checks in to camping/Metal Place
2. `presenceService` evaluates policy, then calls `presenceRepository`
3. Presence updates immediately in IndexedDB
4. Async write to Supabase; if offline, queued
5. Other crew see the change via Realtime

**Derived minimap placement (Phase 35):** The `/map` route derives a user's stage position from `UserPick` + `Band.stage` rather than storing a `current_stage` field on `UserPresence`. A dot appears at a stage zone only when that user has a picked band that is live now. `UserPresence` (`is_camping`, `is_at_metal_place`) accounts for the Camping and Metal Place zones. Users with no live pick and no camping/Metal Place presence appear in the `elsewhere` (lost) zone. This is a pure client-side derivation via `buildPlacements()` (`src/services/minimapPlacement.ts`) over the same `crewGroups` used by `/now` — no new schema column exists.

---

### UserMissedBand

**Essence**: A vira-lata actually watched a band (after the fact).

```typescript
type UserMissedBand = {
  user_id: string;             // uuid
  band_id: string;             // uuid
  marked_at: string;           // ISO 8601
};
```

**Purpose**: Used to determine which bands the user has actually seen (vs. which they picked but skipped). This unlocks bands-seen badges.

**Invariants:**
- A user can mark a band as "seen" (or "missed", confusing name) only once
- Marking the same band twice is an upsert (idempotent)

**Lifecycle:**
1. During the performance, user opens BandDetailModal
2. Taps "Não vi essa banda" (I didn't watch this one)
3. Record created in IndexedDB immediately
4. Async write to Supabase; if offline, queued

---

### DuckQuack

**Essence**: A social signal emitted by a vira-lata to say "I'm live at this band right now — come join me!" Delivered in-app via Supabase Realtime and as a Web Push system notification to devices in background/closed state.

```typescript
type DuckQuack = {
  id: string;         // uuid, auto-generated
  user_id: string;    // uuid FK → users — who quacked
  band_id: string;    // uuid FK → bands — which band
  quacked_at: string; // ISO 8601 — when the quack was sent
};
```

**Invariants:**
- A quack is INSERT-only; there is no update or delete
- RLS: INSERT own (user_id = auth.uid()); SELECT all authenticated users
- Realtime is enabled on the table so all connected clients receive INSERTs
- The quacker never receives their own notification (filtered in `useDuckNotifications` and `send-duck-push`)

**Business Rules:**
- Duck button is only visible when: band is currently live AND the logged-in user has picked that band AND the band is not `category = 'ceremony'`
- 90-second per-user per-band cooldown enforced client-side via `localStorage` key `duck_cooldown:{userId}:{bandId}`
- Cooldown is per-user; other users' cooldowns are independent
- Offline quacks are queued in the `offline_duck_quacks` IndexedDB store and flushed on reconnect (even if the band set has ended — stale but harmless)

**Delivery paths:**
1. **In-app (foreground):** `useDuckNotifications` → Realtime INSERT event → `viralatas:duck-quack` window event → `DuckToast` shows floating duck notification
2. **Background / closed app:** `send-duck-push` Edge Function (triggered by Database Webhook on INSERT) → Web Push via VAPID → Service Worker `push` event → OS system notification

**Lifecycle:**
1. User presses duck button on a live picked band
2. `useDuckQuack.quack()` called → cooldown set in localStorage
3. `duckRepository.quackBand(userId, bandId)` → INSERT to Supabase (or enqueue offline)
4. Supabase Database Webhook fires `send-duck-push` Edge Function
5. Edge Function queries other pickers of same band (excluding quacker), fetches their `push_subscriptions`, sends Web Push
6. Other users' devices with app open: receive Realtime event → DuckToast appears
7. Other users' devices with app backgrounded/closed: receive OS system notification

**Relevant source files:**
- `src/repositories/duck.ts` — `quackBand`, `flushOfflineDucks`
- `src/hooks/useDuckQuack.ts` — cooldown management + quack call
- `src/hooks/useDuckNotifications.ts` — Realtime listener, window event dispatcher
- `src/components/DuckButton.tsx` — UI with drain animation
- `src/components/DuckToast.tsx` — in-app floating notification
- `supabase/functions/send-duck-push/index.ts` — Web Push Edge Function
- `supabase/functions/send-test-push/index.ts` — Admin diagnostic: sends a test push to the caller's own device

---

### PushSubscription

**Essence**: A device-level registration that lets Supabase Edge Functions send Web Push notifications to a specific user's device even when the app is closed.

```typescript
type PushSubscription = {
  id: string;        // uuid, auto-generated
  user_id: string;   // uuid FK → users
  endpoint: string;  // UNIQUE — push service URL (browser-specific)
  p256dh: string;    // ECDH public key for payload encryption
  auth: string;      // Auth secret for payload encryption
  created_at: string; // ISO 8601
};
```

**Invariants:**
- `endpoint` is UNIQUE — one row per browser/device registration
- RLS: INSERT own; DELETE own; SELECT own only (other users never see your subscription)
- One user can have multiple rows (multiple devices)

**Business Rules:**
- Created when `subscribeToPush(userId)` is called in `PushSetup` (mounted in `App.tsx` after auth)
- Requires: `VITE_VAPID_PUBLIC_KEY` env var on the client; `VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY` + `VAPID_SUBJECT` Supabase secrets on the server
- On iOS, the PWA must be installed to the Home Screen (not just opened in Safari) before push permission can be granted
- `subscribeToPush` is idempotent: reuses an existing `PushManager` subscription if one exists
- If `VITE_VAPID_PUBLIC_KEY` is absent, `subscribeToPush` exits silently (no error)
- Stale subscriptions (device uninstalled/expired) cause `send-duck-push` to receive a 410 Gone; those rows should ideally be cleaned up (currently not implemented)

**Lifecycle:**
1. User logs in → `PushSetup` calls `subscribeToPush(userId)`
2. `Notification.requestPermission()` — prompts the user
3. `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` → browser registers with push service
4. `push_subscriptions` row upserted on `endpoint` conflict
5. When a `duck_quacks` INSERT fires, `send-duck-push` queries this table to find recipient subscriptions

**Relevant source files:**
- `src/lib/pushSubscription.ts` — `subscribeToPush(userId)`
- `src/workers/sw.ts` — `push` event handler (shows OS notification), `notificationclick` handler
- `supabase/functions/send-duck-push/index.ts` — reads this table to send quack pushes
- `supabase/functions/send-test-push/index.ts` — reads this table to send a diagnostic test push

---

### Announcement

**Essence**: A public message from a vira-lata to the **Festival crew** of one Festival.

```typescript
type Announcement = {
  id: string;                  // uuid, auto-generated
  festival_id: string;         // FK → festivals
  author_id: string;           // uuid, foreign key to users
  content: string;             // The text (UI length capped)
  created_at: string;          // ISO 8601
  deleted_at: string | null;   // Soft-delete timestamp (null = not deleted)
};
```

**Invariants:**
- author_id must exist (foreign key)
- deleted_at is never unset (soft-delete only)
- Only author or manager+ can delete
- SELECT/INSERT require Festival membership; no godlike membership bypass

**Business Rules:**
- Any Festival member can post
- Manager+ can hide other users' posts (soft-delete)
- Godlike can unblock posters
- Posts are visible in reverse-chronological order within the Active Festival pack
- On Leave: existing posts remain visible to remaining Festival crew

**Lifecycle:**
1. User types message in AnnouncementsPage
2. Calls `announcementsRepository.post()`
3. Written to IndexedDB immediately
4. Async write to Supabase; if offline, queued to pending_announcements
5. Other crew see via Realtime within ~3s
6. On reconnect, pending announcements flushed

---

### AnnouncementReaction

**Essence**: A per-user emoji stamp on a mural post (toggle semantics).

```typescript
type AnnouncementReactionRow = {
  announcement_id: string;   // uuid, FK → announcements
  user_id: string;           // uuid, FK → users
  emoji: string;             // one of 8 fixed emojis (see REACTION_EMOJIS)
  created_at: string;        // ISO 8601
};
```

**Invariants:**
- Composite primary key `(announcement_id, user_id, emoji)` — one row per user per emoji per post
- `emoji` must be in `REACTION_EMOJIS`: `🤘`, `🍺`, `🐶`, `💀`, `🔥`, `😂`, `👎`, `👍`
- `announcement_id` must exist (foreign key); server CASCADE on post delete

**Business Rules:**
- Toggle: same user + same emoji + same post → DELETE (remove stamp)
- Users may react on their own posts
- UI aggregates client-side via `buildReactionSummaries()` — no server-side counts

**Lifecycle:**
1. User taps stamp or picks emoji in `EmojiPicker` → `reactionsRepository.toggle()`
2. Optimistic INSERT/DELETE in IndexedDB → `ANNOUNCEMENTS_CHANGED_EVENT` refreshes feed
3. Online: immediate Supabase write; offline: `offline_announcement_reactions` queue (`byId` dedup)
4. On reconnect: reactions flushed **after** announcements flush, then full pull after `announcementsRepository.sync()`
5. Other crew see via Realtime INSERT/DELETE within ~3s
6. Post hard-delete or Realtime DELETE → `removeAnnouncementReactionsForPost()` purges local rows

**Relevant source files:**
- `src/lib/db/reactions.ts` — IDB CRUD + offline queue
- `src/repositories/reactions.ts` — toggle, flush, pull, Realtime
- `src/services/announcementsDisplay.ts` — `buildReactionSummaries()`
- `src/components/announcements/ReactionBar.tsx` — Pit stamps UI

---

### BlockedPoster

**Essence**: A manager has blocked a user from posting.

```typescript
type BlockedPoster = {
  user_id: string;             // uuid, the blocked user
  blocked_by: string;          // uuid, the manager who blocked them
  blocked_at: string;          // ISO 8601
};
```

**Invariants:**
- A user can be blocked once
- Only manager+ can block

**Business Rules:**
- Blocked users can still post (soft moderation)
- Their posts are hidden from other crew until unblocked
- They themselves see their own posts (for context)

---

### MetalPlaceConfig

**Essence**: Godlike settings for when the Metal Place check-in is available across the festival.

```typescript
type MetalPlaceWindow = {
  id: string;                          // Stable UUID (client assigns on "Add window")
  festival_day: number;                // 1, 2, 3, or 4
  start_time: string;                  // HH:MM (Europe/Berlin wall clock)
  end_time: string;                    // HH:MM, same day only (≤ 23:59)
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
};

type MetalPlaceConfig = {
  id?: number;                         // Always 1 in Supabase
  label?: string;                      // Reserved metadata; no companion UI
  windows: MetalPlaceWindow[];         // Up to 8 slots; empty = disabled
  updated_by?: string;
  updated_at?: string;
};
```

**Purpose**: Defines when vira-latas can check in at Metal Place (vs. camping/exploring). Policy helpers (`isMetalPlaceWindowActive`, `findActiveMetalPlaceWindow`) treat the config as active when **any** window matches the current festival day and `[start, end)` in Europe/Berlin.

**Invariants**:
- Max 8 windows; same-day overlaps rejected on save
- `start_time < end_time`; `end_time ≤ 23:59` (no overnight slots)
- Zero windows → toggle hidden, no Metal Place crew group, auto-checkout clears stale check-ins
- IndexedDB stores merged `{ label, windows[], … }` at key `'current'`; legacy cached single-window shape is shimmed in memory on read until online sync overwrites

---

### LiveBandTestConfig

**Essence**: Godlike override for testing live band logic.

```typescript
type LiveBandTestConfig = {
  id?: number;
  band_id?: string | null;             // Which band is "live now"
  enabled?: boolean;                   // True to use override
  updated_by?: string;                 // uuid
  updated_at?: string;
};
```

**Purpose**: For testing `/now` without waiting for real time.

---

### CampLocation (Phase 45)

**Essence**: The vira-latas' shared campground GPS coordinates — one pair for the whole crew, not per-user.

```typescript
type CampLocation = {
  lat: number;   // decimal degrees, e.g. 54.037809
  lng: number;   // decimal degrees, e.g. 9.368845
};
```

**Persistence:**
- **Supabase** — `public.app_settings.camping_latitude` / `camping_longitude` (nullable; both null = no camp UI)
- **IndexedDB** — `camp_location` store, key `'current'` → `{ lat, lng }`

**Invariants:**
- Both lat and lng must be non-null for UI to render (`isCampLocation()`); partial null treated as unset
- Godlike-only write (existing `app_settings` RLS)
- Unrelated to `UserPresence.is_camping` (presence toggle vs. shared HQ GPS)

**Business Rules:**
- Godlike sets/clears via `CampingLocationAdminSection` on `/profile`
- All vira-latas open Google Maps from `CampNavStrip` on `/announcements` (C+) or `/map` (D1)
- No camp UI on `/now`
- `festival:reset` preserves `app_settings` — camp coords survive pre-festival wipe

**Lifecycle:**
1. Godlike Save → `campLocationRepository.saveCampLocationRemote()` → Supabase UPDATE + IDB write → `CAMP_LOCATION_CHANGED_EVENT`
2. Consumer mount → `useCampLocation()` → IDB read immediately → background `syncCampLocation()` when online
3. Other clients see new coords after page navigation (no Realtime on `app_settings` v1)

**Relevant source files:** `docs/ai-wiki/flows/camp-location.md`, `src/repositories/campLocation.ts`, `src/lib/db/campLocation.ts`, `src/hooks/useCampLocation.ts`

---

### UserBadgeHistory

**Essence**: A frozen snapshot of one earned year-badge, written when godlike consolidates a festival year. Survives `festival:reset` and outlives live vest metadata.

```typescript
type UserBadgeHistoryRow = {
  id: string;                  // uuid
  user_id: string;             // uuid FK → users
  festival_year: number;       // e.g. 2026
  festival_slug: string;       // Festival's own slug, e.g. 'wacken-2026' (label only until Phase 52)
  festival_name: string;       // display label, e.g. 'Wacken Open Air 2026'
  slug: string;                // badge registry slug
  image_path: string;          // frozen at consolidate time (P1 asset immutability)
  label_key: string;           // frozen i18n key at consolidate time
  consolidated_at: string;     // ISO 8601
};
```

**Invariants:**
- `UNIQUE (user_id, festival_slug, slug)` — idempotent re-consolidation. Scoring is still year-based, so two Festivals of the same year cannot be consolidated yet (Phase 52)
- IndexedDB key is `[user_id, festival_slug, slug]` (DB v16)
- Test users (`is_test_user = true`) excluded from consolidation
- Evergreen badges (`!year` on `BadgeConfig`) never archived
- `festival:reset` never deletes or modifies rows

**Business Rules:**
- Godlike-only consolidation via `consolidate-year-badges` Edge Function
- Run after `isFestivalEnded()` and before next `festival:reset` (force bypass available)
- Live vest is an app-wide optional surface: it mounts only when `app_settings.badges_enabled` is true and shows only evergreen definitions (`BadgeConfig.year == null`)
- Every year-tagged definition, including the retained 2026 registry rows, is excluded from the live vest; frozen year rows appear in **Previously Achieved** on `/profile`
- `getCurrentFestivalYear()` remains the registry maximum (currently 2026) for consolidation and archive-test selection; it does not make that year live
- Client reads IDB first; Supabase pull on profile mount / reconnect (no offline queue)

**Lifecycle:**
1. Year-tagged registry definitions remain available for badge-engine evaluation, consolidation, and godlike archive preview, but never render in the live vest
2. After festival ends, godlike runs **Consolidar badges YYYY**
3. Edge Function evaluates badge engine per non-test user; upserts frozen rows to Supabase
4. Client `useUserBadgeHistory` syncs rows into IndexedDB `user_badge_history` store
5. `BadgeHistorySection` renders the frozen rows in **Previously Achieved** (collapsed by default), grouped by `festival_slug`, newest Festival first, with a Festival chip filter and dividers
6. `festival:reset` leaves archive rows untouched; toggling the live-vest flag also leaves the archive visible

**Relevant source files:**
- `supabase/migrations/20260527000001_user_badge_history.sql`
- `supabase/functions/consolidate-year-badges/`
- `src/repositories/badgeHistoryRepository.ts`
- `src/hooks/useUserBadgeHistory.ts`
- `src/components/BadgeHistorySection.tsx`
- `src/lib/db/badgeHistory.ts` (`normalizeBadgeHistoryRow`, `legacyFestivalSlug/Name`)
- `src/services/badges/historyGroups.ts`
- `supabase/migrations/20261214000100_badge_history_festival.sql`

---

## Relationships

```
Festival (1) ──┬─→ (∞) Band
               ├─→ (∞) Announcement
               └─→ (∞) FestivalMembership ←─ (∞) User

User (1) ──┬─→ (∞) FestivalMembership → Festival
           ├─→ (0..1) Active Festival [active_festival_id]
           ├─→ (∞) UserPick ←─ (∞) Band
           ├─→ (1) UserPresence
           ├─→ (∞) Announcement [via author_id]
           ├─→ (∞) BlockedPoster [via user_id or blocked_by]
           ├─→ (∞) UserMissedBand ←─ (∞) Band
           ├─→ (∞) UserBandRating ←─ (∞) Band
           └─→ (∞) UserBadgeHistory


Announcement
    │
    └─→ (1) Festival
    └─→ (1) User [via author_id]
    └─→ (1) User [via BlockedPoster.blocked_by]
```

---

## Computed Entities

### BandAttendance (Membership-gated view)

Postgres view `public.band_attendance` (`security_invoker = true`) counts picks only from users who currently hold Festival membership on the pick’s Festival:

```sql
SELECT up.band_id, count(*)::bigint AS going_count
FROM user_picks up
INNER JOIN festival_memberships m
  ON m.user_id = up.user_id AND m.festival_id = up.festival_id
GROUP BY up.band_id;
```

Client popular / who’s-going paths also filter to Festival crew. Cached in `usePickCounts()` / pick caches, updated via Realtime.

### BandRatingAggregate (Computed)

Not stored in PostgreSQL; derived in the client from all `UserBandRating` rows in IndexedDB:

```typescript
// Per band_id: { avg: total / count, count }
computeRatingAggregates(allRatings)
```

Consumed by `useBandRatings().aggregates` and `/popular` rating sort mode. Updated on `RATINGS_CHANGED_EVENT` and Realtime patches.

### BandConflict (Computed)

Bands that overlap in time and a user has picked both:

```typescript
type BandConflict = {
  bandIds: string[];    // Bands that overlap
  severity: 'soft' | 'hard';
  overlapMinutes: number;
};
```

Computed in `useBandConflicts()` using `bandTime.ts` utilities. No database representation.

### CurrentBand / NextBand (Computed)

For a given user, their current or next performance:

```typescript
type CurrentBandInfo = {
  band: Band;
  startsIn: number;    // minutes
  isNow: boolean;      // true if within performance window
  endsIn: number;      // minutes until it ends
};
```

Computed in `useNowData()` using current time + user picks.

---

## Business Rules by Role

### normal
- Pick/unpick bands
- View crew attendance
- Post announcements
- Check in to camping/Metal Place
- Mark bands as seen/missed
- View own profile
- Change display name, language, avatar

### manager
- All `normal` permissions
- Block/unblock posters
- Soft-delete announcements

### godlike
- All permissions above
- Edit band lineup (seed)
- Control Metal Place check-in window
- Time travel (test mode)
- Assign special joke badges
- Flip Active Festival **Lineup era** (`RunningOrderSection` — online; bumps `cache_version`)
- Consolidate year-badges into archive (`ConsolidateBadgesSection`)
- Configure live band test override
- Set/clear shared campground GPS (`CampingLocationAdminSection`, Phase 45)
- Edit test user flag
- Modify other users' profiles (future)

---

## Domain Invariants (Constraints)

| Invariant | Enforcement | Risk |
|-----------|-------------|------|
| Unique user per email | Supabase Auth + DB unique | High |
| Exactly one presence per user | DB unique (user_id) | Medium |
| Unique pick per band per user | DB unique ([user_id, band_id]) | Medium |
| Author exists for announcement | Foreign key | Low (soft moderation) |
| Band exists for pick | Foreign key (optional enforcement) | Low (orphaned picks OK) |
| Godlike role limited to 1 email | Trigger on signup | High |
| Badge history unique per user/Festival slug/badge slug | DB unique constraint | Medium |
| Archive survives festival reset | `festival:reset` scope guard | High |

---

## Data Consistency Model

**Eventual Consistency**:
- Offline, user sees cached crew attendance (stale by hours/days)
- Reconnect, attendance counts refresh within 3s via Realtime
- No strong consistency guarantees
- No transactional isolation (multiple tables)

**Acceptable for**:
- Small group, low contention
- Non-critical (entertainment use)
- Tolerance for stale data

**Not acceptable for**:
- Financial transactions
- Authorization (mitigated by RLS + Supabase auth)

---

## Open Questions

- Should `UserMissedBand` be renamed to `UserSeenBand` (clearer semantics)?
- Should band picks enforce referential integrity or allow orphans?
- Should announcements support threading/replies (future)?
- Should presence track time-series history (past band visits)?

---

**Last updated:** 2026-12-14 — Badge history redesign (Festival-keyed history, vest wall).
