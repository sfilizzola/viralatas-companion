# Badge live vest flag + multi-festival expansion

**Date:** 2026-09-05  
**Status:** Approved for planning (now-work) + Phase 52 sketch (do not implement Phase 52)  
**Now-work:** Unphased. Execute after implementation plan. Not a numbered phase.  
**Later:** Phase 52 — Multi-festival badges (next in `PHASES.md`, plan only). Phase 51 stays current.

## Problem

The badge system was built as a Wacken-centered live vest. The app is now multi-festival. Wacken 2026 year-badges are already consolidated into `user_badge_history`. The live vest still treats 2026 as the current cycle, so those patches can reappear. We need a global hide/show for the live vest, take 2026 off the live vest for everyone, keep evergreen badges and the engine intact, and park a real multi-festival design as the next phase.

## Goals (now)

1. Godlike can hide or show the **live vest** for the whole app (`app_settings`, not a Festival feature).
2. Default **OFF** (vest hidden). Previously Achieved stays visible.
3. `year: 2026` badges never appear on the live vest, even when the flag is ON.
4. Evergreen badges (`year` omitted) still evaluate with today’s engine when the flag is ON.
5. Do not rewrite `evaluateBadge`, persist, assign-badge, or consolidate Edge Functions.
6. Archive year headings read clearly, e.g. **Achieved in Wacken 2026**.
7. Add **Phase 52** to `PHASES.md` as next (spec pointer only). Do not implement Phase 52.

## Non-goals (now)

- Engine / condition-type refactor
- Deleting `BADGES[]` year-2026 entries, PNGs, or i18n keys
- Wiping `user_badge_history` or per-user persist metadata
- `festival:reset`
- Per-festival vest flags
- New badge art or new festivals’ catalogs
- Phase 51 My Picks planning

---

## Now-work: architecture

### Flag

- Column: `public.app_settings.badges_enabled boolean NOT NULL DEFAULT false`
- Wire through existing `src/lib/featureFlags.ts` (`FlagKey` + defaults). Default **false** (fail-hidden: network errors keep the vest hidden).
- RLS unchanged: anyone SELECT, godlike UPDATE (existing `app_settings` policies).
- Not Realtime. Same propagation as other settings: next load/navigation for the pack; godlike session refreshes immediately after a successful toggle.
- Expose via a small boot/context helper in the same spirit as `DuckEnabledProvider` (`useBadgesEnabled` / refresh on toggle). `/now` and `/profile` must agree in one session for the admin.

### Godlike UI

- Pill row in Godlike tools, same control as registration / playlist / mosh.
- **Always visible** — not nested behind Duck / `canShowDuck`. Today `FeatureFlagsSection` only mounts when Duck is on; implementation must not hide the badges pill (or the other global flags) when the Active Festival has Duck off.
- Label/hint: live vest hide/show; Previously Achieved is not gated.

### Hide vs show

| Surface | Flag OFF | Flag ON |
|---|---|---|
| `BadgesDisplay` on `/now` and `/profile` | Not mounted (no empty vest chrome / `#vest` section) | Mounted |
| Edit-profile vest pickers (`PatchesBackgroundPicker`, `PatchesLayoutToggle`) | Hidden | Shown |
| `BadgeHistorySection` | Unchanged (hidden only when no rows / loading) | Unchanged |
| Godlike Test / Assign / Consolidate | Stay in admin | Stay in admin |

Flag ON does **not** restore 2026 year-patches. It restores evergreen live vest + today’s engine.

### 2026 off the live vest (engine untouched)

`evaluateBadge` is unchanged. `BADGES[]` keeps `year: 2026` rows (archive PNGs and frozen `image_path` / `label_key` still resolve).

Split “max year in registry” from “year allowed on the live vest”:

- `getCurrentFestivalYear()` stays **max `BadgeConfig.year` in the registry** (still 2026) so Consolidate / Test admin year defaults keep working.
- Live listing uses a dedicated live-year gate. **No live year cycle** until Phase 52: `isLiveVestBadge` is true only when `year == null`. Any `year: 2026` (or other year) badge is not live.

`BadgesDisplay` and `TestBadgeSection` already filter with `isLiveVestBadge` before `evaluateBadge`. Persist may still record slugs if other callers evaluate the full registry; that is acceptable. The vest and test-earned list must not show year-tagged badges.

Do not delete 2026 registry entries in this pass (Phase 52 may re-scope them).

### Archive copy (now)

`badgeHistoryYear` in all four `ProfilePage_*.json` locales: from `Wacken {year}` to **Achieved in Wacken {year}** (BR/ES/DE equivalents). `BadgeHistorySection` already passes `{ year }`. Section title (`badgeHistoryTitle`) can stay; the year group heading is what must be explicit.

Phase 52 generalizes this to **Achieved in {festival name} {year}** when history is not Wacken-only.

---

## Now-work: data flow

```
Godlike toggle
  → featureFlags.set('badges_enabled', bool)
  → refresh badges-enabled context

UI
  → if !badgesEnabled: skip BadgesDisplay + vest pickers
  → if badgesEnabled: BadgesDisplay → isLiveVestBadge (evergreen only) → evaluateBadge (unchanged)

Archive
  → BadgeHistorySection ← IDB user_badge_history (unchanged pull)
  → heading: Achieved in Wacken {year}
```

Offline: flag read uses the same fail-hidden default as other flags if `app_settings` cannot be fetched and nothing is cached in context from an earlier online boot.

---

## Now-work: error handling

- Toggle failure: existing flag-row error under the pill; do not flip local state.
- Missing `app_settings` row: get returns default `false`; set throws (same as today).
- Empty archive: section still omitted (`rows.length === 0`).

---

## Now-work: testing

- `isLiveVestBadge`: evergreen true; any `year` (including 2026) false. `filterLiveVestBadges` has no year-tagged rows. Update `currentFestivalYear.test.ts` (today it expects 2026 live).
- `getCurrentFestivalYear()` still 2026 while registry max year is 2026.
- Flag OFF: `/now` and `/profile` do not mount `BadgesDisplay`; history section still renders when rows exist.
- Flag ON: vest can show evergreen; no `year: 2026` in earned live list.
- `featureFlags` get/set for `badges_enabled` default false.
- Do not rewrite engine/registry evaluation tests except fixtures that assumed 2026 is live on the vest.

---

## Now-work: docs

- Wiki: `badges.md` (live year gate, flag), `supabase-schema.md` (`badges_enabled`), changelog.
- `PHASES.md`: Phase 51 unchanged. Append **Phase 52 — Multi-festival badges** as next, link this spec, acceptance leftover for later planning. Now-work is not listed as a phase.
- `public/vira-lata-ds.html` if vest/archive copy or godlike flag row is documented there.
- `featureFlags` / `appSettings` barrel getters if that is the existing pattern.

---

## Phase 52 — Multi-festival badges (do not implement now)

**Intent:** One engine. Catalog entries gain festival scope. Live vest (when `badges_enabled`) = evergreen + badges for the **Active Festival**.

### Shape

- Add `festivalId` (or catalog slug) on `BadgeConfig`. Omit for evergreen (country, OG, 5-wackens, pack-member, unscoped assigned jokes).
- Live vest: `year == null && festivalId == null` **or** `festivalId === activeFestivalId` (exact rule locked in Phase 52 plan). Switching Active Festival swaps the festival layer only.
- Wacken 2026 year-tagged defs become **Wacken 2026–scoped** (or archive-only). Do not copy the 2026 vest onto other festivals.
- Conditions stay in the engine; Wacken-grounds predicates (`metal_place`, named WOA stages, `wacken_years_*`) are **data on a badge**, not “the app is Wacken.” Pack identity may keep user attendance years.
- Consolidation is per **festival instance**, still godlike, still network-only, still excludes test users. Idempotent unique key may need `festival_id` in a later migration — design then, not now.
- Archive headings: **Achieved in {festival name} {year}**. Existing Wacken 2026 `user_badge_history` rows stay valid.
- `badges_enabled` remains the app-wide live-vest killswitch.

### Out of Phase 52 unless reopened

- Postgres-hosted badge catalog
- Per-festival vest feature flags
- Persist / Edge Function rewrite beyond copies required for new `BadgeConfig` fields
- Separate evaluator per festival (rejected vs one engine)

### Phase 52 approaches (locked)

**A (locked):** Single engine + `festivalId` on config.  
Rejected: B (registry file per festival), C (badges as DB rows).

---

## Relevant current files

- `src/lib/featureFlags.ts`, `src/lib/appSettings.ts`
- `src/components/profile/FeatureFlagsSection.tsx`, `GodlikeAdminPanel.tsx`
- `src/components/BadgesDisplay.tsx`, `BadgeHistorySection.tsx`
- `src/pages/RightNowPage.tsx`, `ProfilePage.tsx`, Edit profile vest pickers
- `src/services/badges/currentFestivalYear.ts`, `engine.ts`, `registry.ts`
- `src/contexts/DuckEnabledContext.tsx` (pattern to copy, not to overload)
- `supabase/migrations/` (new `badges_enabled` column)
- `PHASES.md`, `docs/ai-wiki/badges.md`, `docs/ai-wiki/supabase-schema.md`

---

## Success criteria (now)

- [ ] `badges_enabled` default false; godlike pill always reachable
- [ ] Flag OFF: no live vest anywhere for the pack; archive still shown
- [ ] Flag ON: evergreen only on live vest; no 2026 year-badges
- [ ] Engine / registry 2026 rows / history table unchanged in behavior except the live-year gate
- [ ] Archive group heading: Achieved in Wacken {year} (all locales)
- [ ] Phase 52 listed next in `PHASES.md`; Phase 51 still current
- [ ] Wiki + changelog (+ DS if vest/archive/flag is specified there)
