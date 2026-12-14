# Routes & Navigation

## Purpose

Document all app routes, their purpose, access control, and key components.

---

## Relevant Source Files

- `src/App.tsx` — Route definitions (React Router setup)
- `src/components/PrivateRoute.tsx` — Auth guard component
- `src/components/FestivalGate.tsx` — Membership + feature route guards (Phase 47)
- `src/components/festival/ActiveFestivalProvider.tsx` — Active Festival context (Phase 47)
- `src/components/FestivalSwitcher.tsx` — Active Festival switcher (Phase 47)
- `src/components/BottomNav.tsx` — Navigation tabs
- `src/pages/LineupPage.tsx` — `/schedule` (Announcement Lineup B2 vs Schedule Lineup)
- `src/components/AnnouncementPosterGrid.tsx` — B2 poster grid when `!hasRunningOrder`
- `src/services/announcementLineup.ts` — poster sort + hero split
- `src/pages/MyPicksPage.tsx` — `/my-picks` (timed day groups + untimed name-only list)
- `src/components/profile/RunningOrderSection.tsx` — godlike Lineup era flip
- `src/pages/RightNowPage.tsx` — `/now` component-boundary era branch
- `src/hooks/usePlanningNowData.ts` — IDB-only Announcement Lineup projection
- `src/components/now/PlanningNowView.tsx` — Announcement Press planning home
- `src/components/now/PlanningMemberSheet.tsx` — cached Festival roster sheet

---

## Route Map

```
/login               → LoginPage (public)
/register            → RegisterPage (public)
/festivals           → FestivalsPage (protected) — catalog Join/Leave/Activate; no FestivalGate
/now                 → RightNowPage (protected + FestivalGate) ← landing when Active Festival set
/schedule            → LineupPage (protected + FestivalGate)
/my-picks            → MyPicksPage (protected + FestivalGate)
/popular             → PopularPage (protected + FestivalGate)
/announcements       → AnnouncementsPage (protected + FestivalGate)
/map                 → MapPage (protected + FestivalGate + FeatureRoute "map")
/profile             → ProfilePage (protected) — no FestivalGate (reachable with zero memberships)
/wrap                → WrapPage (protected + FestivalGate + FeatureRoute "wrap")
/*                   → Redirect to /now
```

**Guards (Phase 47):**
- `PrivateRoute` — session required
- `FestivalGate` — requires ≥1 membership and an Active Festival id; else `<Navigate to="/festivals" />`
- `FeatureRoute feature="…"` — requires Active Festival `features[key] === true`; else `<Navigate to="/now" />`

---

## Public Routes

### /login

**Component**: `src/pages/LoginPage.tsx`

**Purpose**: User signs in with email/password

**Features**:
- Email + password inputs
- "Sign up" link
- Error message display
- Loading state
- Persists session to IndexedDB

**Flow**:
1. User enters email/password
2. Calls `supabase.auth.signInWithPassword()`
3. Session persisted to IndexedDB via custom storage adapter
4. useAuth hook detects session
5. Redirect to `/now`

**Offline**: Cannot login offline (requires Supabase Auth).

---

### /register

**Component**: `src/pages/RegisterPage.tsx`

**Purpose**: User creates account

**Features**:
- Email + password inputs
- Email confirmation (if configured)
- "Already have account?" link
- Error handling
- Password strength hints

**Flow**:
1. User enters email/password
2. Calls `supabase.auth.signUp()`
3. Trigger `handle_new_user()` creates `users` table row
4. Auth state updated
5. Session persisted to IndexedDB
6. Redirect to `/now`

**Server-side**:
- Database trigger `handle_new_user()` runs:
  - Sets role='godlike' for sfilizzola@gmail.com
  - Sets role='normal' for everyone else
  - Sets preferred_language from metadata (default 'br')

---

## Protected Routes

All protected routes require authentication. Guarded by `<PrivateRoute>` component:

```typescript
// src/components/PrivateRoute.tsx
export default function PrivateRoute({ children }: Props) {
  const { session, loading } = useAuth();

  if (loading) return <LoadingSpinner />;  // Hydrating session from IDB
  if (!session) return <Navigate to="/login" />;
  return children;
}
```

**How it works**:
1. Check if session exists in IndexedDB (via useAuth hook)
2. While loading (first check), show spinner
3. If no session, redirect to login
4. If session exists, render protected component

Most festival social routes additionally wrap with `<FestivalGate>` (and optionally `<FeatureRoute>`). `/festivals` and `/profile` stay reachable without an Active Festival so users can Join or manage account.

---

### /festivals (FestivalsPage)

**Component**: `src/pages/FestivalsPage.tsx`

**Purpose**: Festival catalog — metadata-only list before Join; Join / Leave / Activate for memberships.

**Access**: `PrivateRoute` only (no `FestivalGate`).

**Key Features**:
- Lists seeded Festivals (name, dates, timezone)
- **Join** → membership + set Active + load Active Festival pack (online)
- **Leave** → delete membership; picks kept; membership-gated counts exclude left user
- **Activate** → switch Active Festival (online; clears pack then reloads)
- Offline Join/Leave/switch blocked with need-signal toast
- **Closed Festivals are hidden**: `catalog` contains open Festivals only; godlike manages closed ones in Profile → admin (`CloseFestivalSection`), see [flows/close-festival.md](flows/close-festival.md)

**Data**: `useActiveFestival()` (`catalog` = open only, `closedCatalog`, `memberships`, `optIn` / `optOut` / `setActive`)

---

### /now (RightNowPage)

**Component**: `src/pages/RightNowPage.tsx`

**Alias**: Landing page after login (default route)

**Purpose**: Active Festival home. Schedule Lineup shows the live view; Announcement Lineup shows the Phase 50 planning home.

**Access**: `PrivateRoute` + `FestivalGate`

**Key Features**:
- **FestivalSwitcher** — Both trees. Shows Active Festival name; dropdown to switch among joined Festivals (online; need-signal toast offline)
- **Offline banner** — Both trees
- **Announcement Lineup / planning tree (Phase 50)** — `PlanningNowView` only: compact header (title + switcher, no festival clock), era/countdown line, bone pack slab from cached Festival members, stacked newest-three Bands under an accent ribbon, optional newest-three peer Picks. No live/next, stage, map, radar, presence, announcement banner, badges, or duck chrome. The live vest is never mounted here — `useBadgesEnabled()` is not called on this tree.
- **Schedule Lineup / live tree only — Live vest** — `BadgesDisplay` mounts only while global fail-hidden `app_settings.badges_enabled` is on; listing is evergreen-only (`isLiveVestBadge`: `year == null`). Flag off → no vest on `/now`.
- **Schedule Lineup / live tree only — Header (two-band)** — Masthead: title + festival clock. Toolbar: `FestivalSwitcher` (flex-grow, ellipsis) + Stages/Map actions (icon-only ≤420px). Festival name lives only on the switcher — no duplicate `{name} time` subtitle.
- **Schedule Lineup / live tree only — Current/Next band** — What the user picked that's happening now/next (`isTimedBand` only)
- **Schedule Lineup / live tree only — Crew grid** — Where Festival crew is (camping vs. Metal Place when features enabled)
- **Schedule Lineup / live tree only — Live attendance** — Other members watching the same band
- **Schedule Lineup / live tree only — Conflict warnings** — Overlapping timed picks only (`timedBands`)
- **Schedule Lineup / live tree only — Time travel chrome** — Festival clock on this tree follows godlike `useNow()` override (set on `/profile`); planning has no clock (countdown still uses the same override)
- **Schedule Lineup / live tree only — Latest announcement banner** — Most recent mural post (slot shared with UpcomingBandCard)

**Camp HQ:** No camp location UI on `/now` (no `CampHqCard`, `CampMapDock`, or `useCampLocation`). Presence "camping" toggle is separate from shared campground GPS.

**Data Flows**:
- `hasRunningOrder(festival)` — component-level split; only the selected tree mounts its hooks
- Schedule Lineup: `useNowData()` + live-plan, presence, radar, and announcement caches
- Announcement Lineup: `usePlanningNowData()` composes event-backed `useBands()`, `useAllPicks()`, and `useCrewUsersCache()` plus override-aware `useNow()`; Bands/Picks are scoped by `activeFestivalId`
- Planning “going” uses the complete cached `crew_users` Festival roster (membership proxy, including zero-Pick members), not `loadFestivalMemberships()` (the current user’s joined-Festival list)
- `newestAnnouncedBands()` reads packed `Band.created_at`; invalid/legacy-missing timestamps sort oldest
- Null catalog Festival fails closed to planning/TBA. If an Active Festival id remains, its cached pack stays scoped and visible; no Active id yields empty planning data
- Band and activity rows open the existing `BandDetailModal`; hero opens `PlanningMemberSheet`

**Realtime** (**Schedule Lineup / live tree only**):
- Subscribed to user_picks changes (attendance updates)
- Subscribed to user_presence changes (crew location)
- Subscribed to announcements changes (latest post)

The planning tree opens no `/now`-level subscriptions. It re-renders from existing IndexedDB window events (`PICKS_CHANGED_EVENT`, `BANDS_CHANGED_EVENT`, `CREW_USERS_CHANGED_EVENT`) via `useAllPicks` / `useBands` / `useCrewUsersCache`, so app-level `RealtimeSync` writes reach it through the cache rather than a page subscription.

---

### /schedule (LineupPage)

**Component**: `src/pages/LineupPage.tsx` (i18n namespace `SchedulePage`; CSS `SchedulePage.module.css`)

**Purpose**: Browse the Active Festival lineup. Chrome follows **Lineup era** (`hasRunningOrder`), not empty slot columns.

**Announcement Lineup** (`features.running_order` off/missing): B2 `AnnouncementPosterGrid` — name, image, genre, pick, counts. Search + genre only. No stage, time, day grouping, or conflicts. Band sheet omits trusted-clock chrome.

**Schedule Lineup** (`running_order` true): day × stage grid with filters as below. **Leftover Bands** (no trusted clock) still list after timed rows — name-only cards, still pickable.

**Key Features** (Schedule Lineup):
- **Full band grid** — Timed Bands across days/stages; leftovers appended
- **Filters**:
  - By stage (Faster, Harder, Louder, W.E.T., etc.)
  - By genre — 13 canonical labels as single-select pills (+ inline genre guide in filter drawer; see Phase 25)
  - By day (Wed, Thu, Fri, Sat)
  - By time (hour range)
  - By search (band name, substring)
- **Band card** — Shows:
  - Name, stage, time (timed only)
  - Current attendance count
  - User's pick status (checked/unchecked)
  - Stage color indicator (timed only)
  - Pending chip if offline
- **Band detail modal** — On tap:
  - Full band info
  - Genre, stage, time window (timed / Schedule Lineup only)
  - User's attendance
  - Crew attendance breakdown (avatars)
  - Conflict warnings (timed only)
  - "Não vi essa banda" toggle

**Offline**: Fully functional (cached bands + cached attendance).

---

### /my-picks (MyPicksPage)

**Component**: `src/pages/MyPicksPage.tsx` (i18n namespace `MyPicksPage`)

**Purpose**: User's personal schedule (only bands they picked)

**Key Features**:
- **Grouped by day** — Timed picks (`isTimedBand`): upcoming → optional **already played today** divider → ended inline (A2); no Saw / Didn't See footer
- **Untimed / leftover picks** — Announcement Lineup and leftover Bands stay listed name-only (A–Z) after day groups; still pickable. Phase 51 is a dedicated My Picks planning layout.
- **Attendance** — Ended rows: Attended/Missed chip + teal/amber stripe; opt-out via band modal
- **Conflict chips** — Upcoming rows only; header conflict/overlap counts exclude ended picks
- **Conflict banner** — If 3+ upcoming conflicts, warning at top
- **Coach banner** — `MyWackenCoachBanner` when ≥1 ended pick; dismiss once via `localStorage` (`viralatas:my-wacken-ended-coach-dismissed`)
- **Playlist Launch strip** — `PlaylistLaunchButton` (post-festival / non-active festival). See [Flow: Playlist Launch](flows/playlist-launch.md).
- **Offline** — IndexedDB-first; pending pick chips; playlist strip needs online flag read on mount

**Data Flows**:
- `useMyPicks()` — User's picked band IDs
- `useBandConflicts()` — Overlap detection
- `useNow()` — Highlight current/past/future bands
- `usePickCounts()` — Live attendance on detail modal
- `PlaylistLaunchButton` — Direct Supabase read for `playlist_testing` + user role (not IndexedDB)

---

### /popular (PopularPage)

**Purpose**: Bands sorted by crew popularity (total picks)

**Key Features**:
- **Ranking** — Bands sorted by attendance count (descending)
- **Schedule chrome** — Stage/time/day only when `isTimedBand`; Announcement Lineup and leftover Bands stay name-only (not hidden)
- **Avatar clusters** — Show up to N users picking this band
  - Avatars grouped by crew member
  - Tooltip on hover with name + count
- **Band card** — Same as /schedule
- **Detail modal** — Same as /schedule

**Offline**: Shows cached attendance (stale if offline for hours).

---

### /announcements (AnnouncementsPage)

**Component**: `src/pages/AnnouncementsPage.tsx`

**Purpose**: Mural-style announcement board

**Key Features**:
- **Useful Links** — Festival-scoped pills from `public/useful-links.json` (`linksByFestival[slug]`, else top-level `links`). Summer Breeze: Top Up (`sboa26.eventportal.io`), Festival Map PDF, Splitwise, Instagram. Wacken: Top Up, Bus Schedule, Splitwise, Instagram.
- **Camp HQ strip (C+)** — When godlike has set campground GPS, `CampHqCard` renders `CampNavStrip` in the info zone (below useful links, above post form). Green gaffer tape, tent pin, tap → Google Maps; long-press → coord sheet on touch devices. Visible even when the user is blocked from posting.
- **Text input** — Post a message (max ~500 chars, enforced in UI)
- **Announcement grid** — Cards in reverse chronological order
  - Avatar + author name + role chip
  - Text content
  - Timestamp (formatted as "5 min ago", "2h ago", "DD/MM")
  - Delete button (author + manager+)
  - Reply button (future feature)
- **Soft moderation**:
  - Manager can soft-delete other users' posts
  - Posts marked deleted are hidden (soft-delete timestamp set)
- **Offline queue**:
  - Posts made offline queued to pending_announcements
  - Show "⏳ Pending" chip until synced
  - On reconnect, flushed to Supabase

**Realtime**:
- New posts appear within ~3s
- Deleted posts disappear (soft-delete via Realtime)

**Offline**:
- Fully functional
- Pending posts visible locally until synced

**Flow wiki**: `docs/ai-wiki/flows/camp-location.md` (Camp HQ strip)

---

### /map (MapPage)

**Component**: `src/pages/MapPage.tsx`

**Purpose**: Live minimap showing vira-latas' current positions on the festival grounds as avatar dots over `public/infield_map.png`.

**Access**: `PrivateRoute` + `FestivalGate` + `FeatureRoute feature="map"`. Not in the bottom nav — reached via the glyph F "Pin + bolt" button in the `/now` header when the Active Festival has `map: true`.

**Data**: `useSocialSnapshot(useNow(30_000))` → IndexedDB only (same `crewGroups` derivation as `/now`). No new schema, no new sync.

**Placement**: Derived by `buildPlacements(crewGroups, MINIMAP_ZONES, selfUserId)` in `src/services/minimapPlacement.ts`. Each member's zone is determined by `stageToZone()` / `groupKindToZone()`. Layout within each zone uses a deterministic phyllotaxis (sunflower-spiral) algorithm.

**Self highlight**: Current user's dot has a gold ring, is rendered last (never buried), and shows its name pill by default.

**Tap**: Tap any dot to toggle its name pill (single selection); tap map or same dot to dismiss (reverts to self pill).

**Camp HQ dock (D1)**: When campground GPS is set, `CampMapDock` renders `CampNavStrip` directly below `MinimapOverlay` (`.campDockUnder`). Same tap/long-press behavior as the Mural strip.

**Offline**: Fully offline — map image precached by Service Worker; placement derived from IndexedDB cache; camp coords from IDB `camp_location` store.

**Flow wiki**: `docs/ai-wiki/flows/festival-minimap.md`, `docs/ai-wiki/flows/camp-location.md` (Camp HQ dock)

---

### /wrap (WrapPage)

**Component**: `src/pages/WrapPage.tsx`

**Purpose**: Post-festival personal recap — A2 Vest Chronicle (welcome + stat sections + optional flag-gated assigned patches/vest pile + thanks finale)

**Access**: `PrivateRoute` + `FestivalGate` + `FeatureRoute feature="wrap"`. **No** `isFestivalEnded()` route gate — reachable whenever the Active Festival enables wrap.

**Data**: `useFestivalWrapStats` → IndexedDB only (same snapshot as badges).

**Discovery**: `WrapTeaserBanner` on `/now` and `/profile` after festival ends.

**Exit**: Finale section CTA **Back to the App** → `/now`. While global `badges_enabled` is on, Chaos includes the earned-badge meter. **Patches** (pile, count, **Open vest** → `/profile?vest=open#vest`) mounts only with ≥1 evergreen earned badge; **Assigned** only with ≥1 evergreen assigned patch. Year-tagged wins stay in Previously Achieved. Progress dots = mounted sections (core ± Ratings ± Assigned ± Patches), not a count fixed by the flag.

**Flow wiki**: `docs/ai-wiki/flows/festival-wrap.md`

---

### /profile (ProfilePage)

**Component**: `src/pages/ProfilePage.tsx`

**Purpose**: User profile, account settings, admin controls

**Sections**:

#### Profile Header
- Avatar (56px)
- Display name
- Email (read-only)
- Role chip (color-coded: blue=manager, gold=godlike)
- Country flag (if set)
- Years at Wacken (grid of clickable years 2005-2026)
- Arrival day (picker, for badge tracking)

#### Edit Profile (Collapsible)
- Display name (text input)
- Avatar URL (text input)
- Language toggle (BR 🇧🇷 | EN 🇬🇧)
- Country dropdown
- Years at Wacken (multi-select)
- Arrival day picker

#### Patches (Live Vest)
- Global fail-hidden `app_settings.badges_enabled` gates the live vest **and** Edit profile vest/patch preferences. Default `false`; read errors stay hidden.
- **`BadgesDisplay`** mounts only when the flag is on — collapsed vest stack (chaotic scatter or neat row) + expanded 4-col grid
- Live listing is evergreen-only (`isLiveVestBadge()`: `BadgeConfig.year == null`). Year-tagged registry rows (including 2026) are not live.
- Tap expanded patch → detail modal + fullscreen zoom
- Per-device vest color + layout preferences (localStorage) — hidden with the vest when the flag is off

#### Previously Achieved (Phase 29)
- **`BadgeHistorySection`** — archive, **collapsed by default**; **unaffected** by `badges_enabled` (still hidden when IDB history empty)
- Layout: header with title + count, localized *N festivals* summary and a peek strip of up to 5 patches; expanded, a vest wall (auto-fill grid of 48 px patches) with the newest Festival first; sticky Festival chip row only when more than one Festival (`All` shows Festival dividers, a Festival chip filters to it)
- Tap archive patch → `BadgeDetailModal` (label + year chip + Festival label; no description/zoom)
- Offline after first profile sync (`useUserBadgeHistory` → IDB first)

#### Conflicts (Collapsible)
- List of band conflicts in user's picks
- Organized by severity (soft/hard)
- Quick-access to /my-picks

#### MoshSplit (Collapsible, Phase 23)
- **`MoshSplitSection`** — placed after Conflicts, before Edit Profile
- Shows net balance from MoshSplit (`split.viralatas.org`) when user has an account
- Four states: `loading`, `not_found` (hidden), `settled`, `active` (owes/owed)
- CTA opens `https://split.viralatas.org` in new tab
- **Part 1:** mock data; `ACTIVE_MOCK = not_found` → section invisible in production
- **Part 2:** real API via `VITE_MOSHSPLIT_TOKEN` + user email (blocked on API docs)
- See [Flow: MoshSplit Balance Section](flows/moshsplit.md)

#### Time Travel (Godlike only, Collapsible)
- Current time display
- Quick-jump chips: D-1 (day before), D1-D4 (each festival day), D+1 (day after)
- Tap to override `useNow()` (stored in localStorage)
- Button to clear override

#### Godlike Admin Panel (Godlike only, Collapsible)
- **Band lineup** — Button to "Refresh from Wacken" (calls seed script)
- **Playlist feature toggle** — Flip `app_settings.playlist_testing` between Testing (godlike/manager only) and Live (all vira-latas). Mirrors duck toggle pattern.
- **Duck feature toggle** — Enable/disable duck quacks globally
- **Metal Place config**:
  - Festival day (picker)
  - Start time (HH:MM input)
  - End time (HH:MM input)
  - Save button
- **Live band test**:
  - Enable toggle
  - Band picker (select from lineup)
  - Save button
- **Cache management**:
  - Button to "Clear local cache" (wipeAllLocalData)
  - Button to bump cache version (forces refresh)
- **Lineup era** (`RunningOrderSection`) — godlike online toggle of Active Festival `features.running_order` (either direction); bumps `cache_version` so other clients `syncCatalog` then reload pack
- **Badge consolidation** (Phase 29):
  - **`ConsolidateBadgesSection`** — year selector, force checkbox, gate until `isFestivalEnded()`
  - Confirm modal → `consolidate-year-badges` Edge Function
- **Test badges** — assign badges + **Archive preview (local)** (seeds IDB without Supabase)
- **Announce** — Post announcement as godlike (future)

#### Manager Admin Panel (Manager+ only, Collapsible)
- **Blocked posters** — List of blocked users
  - Show: name, blocked_at, unblock button
- **Moderation actions** — (Future: review reported posts)

#### Sign Out (Pill Button at Bottom)
- Clears session from IndexedDB
- Clears Supabase auth
- Redirect to /login

---

## Navigation (BottomNav)

**Component**: `src/components/BottomNav.tsx`

**6 tabs** (always visible on protected routes):
1. **Now** → /now (icon: clock)
2. **Schedule** → /schedule (icon: calendar)
3. **My Picks** → /my-picks (icon: heart filled)
4. **Popular** → /popular (icon: trending up)
5. **Mural** → /announcements (icon: chat)
6. **Profile** → /profile (icon: user)

**Active state**: Filled icon + highlight

**Offline**: Fully accessible, all pages work offline.

---

## Navigation Flows

### User Login → /now

```
LoginPage
  ↓ (enter credentials)
  ↓ supabase.auth.signInWithPassword()
  ↓ useAuth() detects session
  ↓ navigate('/now')
RightNowPage
```

### Browse Schedule → Pick Band

```
LineupPage
  ↓ (apply filters, search)
  ↓ tap BandCard
BandDetailModal opens
  ↓ (tap pick/unpick button)
  ↓ picksRepository.toggle()
  ↓ [optimistic write to IDB]
  ↓ useMyPicks() + usePickCounts() hooks re-render
  ↓ Detail modal shows updated state
  ↓ (close modal)
LineupPage updates with new counts
```

### View My Picks → See Conflicts

```
MyWackenPage loads
  ↓ useMyPicks() fetches from IDB
  ↓ useBandConflicts() detects overlaps
  ↓ Conflict chips rendered on band cards
  ↓ 3+ conflicts → banner shown
  ↓ tap conflict chip
  ↓ highlight conflicting bands
```

### Post Announcement (Online)

```
AnnouncementsPage
  ↓ (type message)
  ↓ tap "Post" button
  ↓ announcementsRepository.post()
  ↓ [optimistic write to IDB]
  ↓ emitAnnouncementsChanged()
  ↓ Post appears in feed immediately
  ↓ [async: Supabase upsert]
  ↓ Realtime broadcasts to crew
  ↓ Others see post within ~3s
```

### Post Announcement (Offline)

```
AnnouncementsPage (offline)
  ↓ (type message)
  ↓ tap "Post" button
  ↓ announcementsRepository.post()
  ↓ [optimistic write to IDB]
  ↓ [enqueue to pending_announcements]
  ↓ Post appears with "⏳ Pending" chip
  ↓ [online event fires]
  ↓ announcementsRepository.flushPending()
  ↓ [async: Supabase upsert]
  ↓ Pending chip disappears
  ↓ [SyncToast: "✓ Synced announcement"]
```

---

## Error Handling by Route

| Route | Error | Behavior |
|-------|-------|----------|
| /login | Invalid email | Show error message |
| /login | Wrong password | Show error message |
| /register | Email exists | Show error message |
| /register | Weak password | Show error message |
| /schedule | Load bands fails | Offline? Show cached. Online? Retry. |
| /my-picks | Load picks fails | Offline? Show cached. Online? Retry. |
| /announcements | Post offline | Queue to pending_announcements |
| /announcements | Sync fails | Retry on next 'online' |
| /profile | Save profile fails | Show error, suggest retry |
| /profile | Delete cache fails | Show error, suggest clear browser storage |

---

## Open Questions

- Should there be a /settings route separate from /profile?
- Should /announcements have a search/filter for finding specific posts?
- Should /my-picks show bands user has already missed (after the fact)?
- Should there be a /crew or /people page showing all vira-latas + their status?

---

**Last updated:** 2026-09-05 — Unphased: flag-gated evergreen live vest on `/profile` and Schedule Lineup `/now`, plus flag-gated live patch sections on `/wrap`.
