# Phase 45 — Camp HQ Geolocation

**Status:** Design approved (brainstorming)  
**Date:** 2026-06-26  
**Feature slug:** `camp-location`

---

## Summary

Godlike sets the vira-latas campground GPS coordinates once in admin tools. Any logged-in user can open that location in their phone’s native maps app. The feature is **fixed operational info** — it does not appear on `/now` (live events stay uncluttered). Surfaces are the **Mural** (primary info hub) and the **festival minimap** camping zone (spatial bridge).

---

## Decisions (locked in brainstorming)

| Topic | Decision |
|-------|----------|
| Use cases | Arrival/setup **and** mid-festival navigation equally |
| Tap behavior | **Tap** → open Maps immediately; **long-press** → bottom sheet with copyable coords + “Open in Maps” |
| Unset coordinates | **Hide** all affordances until both lat and lng are configured |
| Maps pin label | **Coordinates only** (no godlike custom label in Maps) |
| App chrome | **Tent + pin** SVG in camping green (`--signal-ok` palette) |
| Surfaces | **Mural card** + **/map camping zone** only — **no `/now`** |

---

## User stories

### Godlike

1. Open Profile → Godlike Tools → **Camp location**.
2. Paste coordinates (e.g. `54.037809, 9.368845`) into a single field.
3. Save → coordinates sync to Supabase and IndexedDB; Mural card and map marker appear for all users.
4. Clear coordinates → surfaces disappear app-wide.

### Any vira-lata

1. Open **Mural** → see **Vira-Latas HQ** info card at the top (when configured).
2. Tap card → native maps app opens at the pin.
3. Long-press card → sheet shows coordinates (copy) and explicit “Open in Maps” button.
4. Open **Map** → tap tent marker on camping zone → same tap / long-press behavior.

---

## Surfaces

### 1. Mural — `CampHqCard` (primary)

**Placement:** Top “info zone” on `/announcements`, after Useful Links (if any), before Arrival Map / post box.

```
[ Useful Links pills ]     (existing, optional)
[ CampHqCard ]             (new — config-driven)
[ Arrival Map ]            (existing — pre-festival top / in-festival bottom)
[ Post box ]
[ Mural feed … ]
```

**Visual:**

- Camping green palette — aligned with `/now` HQ card tokens but **not** rendered on `/now`.
- Mural-adjacent card; **not** an announcement (no avatar, reactions, pin, or moderation).
- Tent + pin icon, i18n title **“Vira-Latas HQ”**, subtitle hint for tap / long-press.
- Entire card is the hit target.

**UI variants (huashu-design):** Compare in `docs/superpowers/prototypes/camp-location/variants.html` — pick one mural card (A Monument rail / B Ops tape / C Nav strip) and one map marker (M1 Pulsing pin / M2 HQ badge). Lock choice in implementation plan before coding Tasks 7–8.

**Visibility:** Render only when `camping_latitude` and `camping_longitude` are both non-null in IndexedDB.

### 2. Map page — external dock (secondary)

Camp GPS lives **outside** `MinimapOverlay` — never as an overlay on crew dots.

Placement: **D1** — `CampNavStrip` docked directly below `MinimapOverlay` (same max-width, 8px gap). Reuses C+ grammar with green gaffer tape. **No overlay** on crew dots.

**Visibility:** Hidden when coordinates unset.

### 3. `/now` — explicitly excluded

No header chip, no HQ card icon, no presence-toggle affordance. Live view stays focused on bands and crew movement.

---

## Interaction

| Gesture | Action |
|---------|--------|
| Tap | `openCampInMaps(lat, lng)` — universal Google Maps URL (opens Apple/Google Maps on mobile) |
| Long-press | `CampLocationSheet`: camping icon, formatted coords, copy button, “Open in Maps” |
| Coords unset | No UI anywhere |

**Deep link (recommended):**

```
https://www.google.com/maps/search/?api=1&query={lat},{lng}
```

Implement in `src/services/campLocation.ts` (pure helpers + URL builder). No embedded map, no client API keys.

**Long-press on desktop:** Treat as secondary path; primary desktop action can remain tap. Optional: add explicit “⋯” or info affordance for non-touch if needed during QA — not required for v1 unless usability testing demands it.

---

## Admin (godlike)

**Location:** `GodlikeAdminPanel` → Godlike Tools, new section **`CampingLocationAdminSection`** (after Metal Place admin is a sensible neighbor).

**Fields:**

- Single text input: paste `lat, lng` (comma-separated, optional spaces).
- **Save** — validate, persist.
- **Clear** — set both columns to `NULL`.

**Validation:**

- Parse exactly two finite numbers.
- Latitude ∈ [-90, 90], longitude ∈ [-180, 180].
- Reject empty, single value, or non-numeric tokens.
- Normalize decimal commas to dots before parse (paste-friendly).

**Feedback:**

- Inline validation errors (match Metal Place admin tone).
- Success toast or inline confirmation on save.

**Permissions:** Reuse `app_settings` RLS — anyone reads, godlike updates.

---

## Data model

### Supabase — extend `public.app_settings`

Add nullable columns:

```sql
camping_latitude  double precision NULL,
camping_longitude double precision NULL
```

- Single-row table (existing pattern).
- No new table required for two floats.
- **Festival reset:** preserve columns (ops metadata, like `metal_place_config`).

### IndexedDB

Cache on existing app-settings / sync path (mirror `duck_enabled`, `registration_enabled`):

- Read via `getCampLocation(): { lat: number; lng: number } | null` from IDB.
- UI never reads Supabase directly.

### Events

Emit `'viralatas:camp-location-changed'` after successful save/clear (mirror metal-place-config-changed) so open screens refresh without full reload.

Realtime on `app_settings` is **not** required for v1 (consistent with duck flag — next load or explicit event refresh).

---

## Architecture

```
GodlikeAdminSection
  → campLocationRepository.save(lat, lng)   // Supabase app_settings UPDATE
  → IDB cache write
  → dispatch camp-location-changed

CampHqCard / MapCampMarker
  → getCampLocation() from IDB
  → if null → render null
  → tap → openCampInMaps()
  → long-press → CampLocationSheet
```

**Offline-first:**

- Coordinates cached after first successful sync.
- Tap/long-press/copy work offline once cached.
- Godlike save while offline: match existing admin write behavior (error or queue — follow Metal Place / app_settings precedent in codebase).

---

## Components (new / touched)

| File | Role |
|------|------|
| `src/components/camp/CampHqCard.tsx` | Mural info card |
| `src/components/camp/CampLocationSheet.tsx` | Long-press bottom sheet |
| `src/components/camp/CampMapMarker.tsx` | Tent overlay for minimap camping zone |
| `src/components/icons/CampPinIcon.tsx` (or inline SVG) | Shared tent + pin glyph |
| `src/components/profile/CampingLocationAdminSection.tsx` | Godlike paste/save/clear |
| `src/services/campLocation.ts` | Parse, validate, URL builder, `openCampInMaps` |
| `src/lib/db/appSettings.ts` (or existing module) | IDB read/write for camp coords |
| `src/pages/AnnouncementsPage.tsx` | Mount `CampHqCard` in info zone |
| `src/components/map/MinimapOverlay.tsx` | Host `CampMapMarker` when coords exist |
| `supabase/migrations/…_app_settings_camp_location.sql` | DDL |

---

## i18n (4 locales: br, en, es, de)

**AnnouncementsPage** (or `CampLocation` namespace):

- `campHqTitle` — “Vira-Latas HQ”
- `campHqHint` — tap/long-press hint
- `campHqOpenMaps` — sheet CTA
- `campHqCopy` / `campHqCopied` — copy feedback

**GodlikeAdmin:**

- Section title, description, paste placeholder, save/clear labels, validation error keys

User-facing copy uses **vira-latas** terminology per CLAUDE.md.

---

## Design system

Update `public/vira-lata-ds.html` after implementation:

- New subsection under Mural / Map documenting `CampHqCard` and map marker.
- Tent + pin token note (camping green).
- Update `#ds-manifest` JSON block.

---

## Wiki (post-ship)

- `docs/ai-wiki/flows/camp-location.md` — new flow page
- `docs/ai-wiki/supabase-schema.md` — `app_settings` columns
- `docs/ai-wiki/routes.md` — Mural info zone + map marker
- `docs/ai-wiki/changelog.md` — dated entry
- `docs/ai-wiki/phases-history.md` — Phase 45 entry on completion

---

## Testing

| Area | Tests |
|------|-------|
| `campLocation.ts` | Parse valid/invalid strings; lat/lng bounds; URL builder |
| `CampHqCard` | Hidden when null; tap calls `openCampInMaps`; long-press opens sheet |
| Admin section | Validation errors; save calls repository |
| Map marker | Hidden when null; positioned over camping zone |
| Offline | Coords from IDB enable UI without network |

Regression: `/now` must not import or render any camp-location UI.

---

## Phase 45 acceptance criteria

- [ ] Godlike can paste, save, and clear camp coordinates in admin tools.
- [ ] Invalid coordinate strings show inline errors; no partial save.
- [ ] When coordinates are set, **CampHqCard** appears on Mural; when cleared, it disappears.
- [ ] When coordinates are set, tent marker appears on `/map` camping zone; when cleared, it disappears.
- [ ] Tap on card or map marker opens native maps at the correct coordinates.
- [ ] Long-press opens sheet with copyable coordinates and “Open in Maps”.
- [ ] **No** camp-location UI on `/now`.
- [ ] Coordinates available from IndexedDB after sync; tap works offline once cached.
- [ ] `festival:reset` preserves camp coordinates.
- [ ] All four locales translated; DS + wiki updated; build and tests green.

---

## Out of scope (v1)

- Custom pin label in Maps (godlike or i18n string in query).
- `/now` header chip or HQ card icon.
- Metal Place geolocation (camping only).
- In-app embedded map (Mapbox, etc.).
- Auto-posting coordinates as a mural announcement.
- Push notification / “navigate to camp” alerts.
- Multiple camp pins.

---

## Implementation handoff

Next step: **writing-plans** → `docs/superpowers/plans/2026-06-26-camp-location.md` and `PHASES.md` Phase 45 spec.
