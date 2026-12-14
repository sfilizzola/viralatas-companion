# Implementation Plan — Popular page: Variant A "Refined Leaderboard"

> Locked direction. Prototype: `docs/superpowers/prototypes/popular-page-variants/variant-a-locked.html`
> Feature slug: `popular-page-variants`

## Goal

Restyle the `/popular` `ranked` band card into a leaderboard row that conveys **magnitude** at a glance:
left rank → name + stage dot + time → **magnitude bar** behind the row → **hero number** (right) with cap + avatar cluster.
Works for picks mode, rating mode, ended bands, and empty state. No behavior/data-model change.

## Scope

- **In:** `BandCard` `ranked` variant visual restructure; `PopularPage` passes a `max` for bar scale; CSS; tests; DS update.
- **Out:** Podium / hype art / trending-momentum (variants B/C/D — not chosen). No new tables, no new sync, no pick-timestamp tracking.

## Blast radius (verified)

`variant="ranked"` consumers: **only** `src/pages/PopularPage.tsx` + `src/__tests__/BandCard.test.tsx`. `schedule`/`timeline` variants untouched.

## Design spec (from locked prototype)

Row grid: `46px | 1fr | auto`, padding `--s-3`, `position:relative`, `overflow:hidden`.

| Element | Picks mode | Rating mode | Ended (picks) |
|---|---|---|---|
| Magnitude bar (abs, behind) | `linear-gradient(90deg, stage-color, transparent)` opacity .16, width = `count / max` | accent gradient opacity .14, width = `avg / 5` | width = `(saw+skip) / max` |
| Rank (46px) | top-3 tinted **stage color** | top-3 tinted **accent** | muted (ended) |
| Name | Oswald 18px upper, ellipsis | same | same |
| Sub row | `● stage` + time (dot = stage color) | same | same; add `N skipped` (warn) below |
| Hero (right) | `count` (Oswald 24) + cap `picks` | `🐾 avg` + cap `N rated` | `saw` + cap `saw` |
| Under hero | attendee avatars (3, 20px) | `You · X🐾` line when user rated | attendee avatars |

Card dims to `.72` opacity when ended (reuse existing `cardEnded`).
Drop the 4px left `stripe` for ranked only (stage color now lives in dot + bar). Keep stripe for schedule/timeline.

## Steps

1. **`BandCard.tsx` — ranked layout**
   - Add prop `magnitude?: { value: number; max: number; tone: 'stage' | 'accent' }`.
   - When `variant === 'ranked'`: render new structure — `<div bar>` (width `value/max`), rank cell, body (name + sub), right rail.
   - Move hero number into a `RankedHero` subcomponent: picks→count, rating→`🐾 avg`, ended→saw. Reuse existing `RatingStats`/`AttendeeCluster` data but re-laid-out into the right rail.
   - Gate stripe: only render `<div stripe>` when `variant !== 'ranked'`.
   - Keep `role="button"`, `tabIndex`, keyboard handler, `showDayLabel` ghost (or fold day into sub row — decide in build; prototype kept it minimal).

2. **`BandCard.module.css`**
   - Replace `.variantRanked` grid → `46px 1fr auto`; add `.rankedBar`, `.rankedRank(.top/.topRating)`, `.rankedHero`, `.rankedCap`, `.rankedSub`, `.stageDot`, reuse avatar styles. Tokens only (`--s-*`, `--r-*`, stage vars, `--accent`).
   - Remove dependency on `.rank`/`.bodyRanked` 56px column for ranked (keep classes if still referenced elsewhere — they aren't).

3. **`PopularPage.tsx`**
   - Compute `maxCount = popularBands[0]` pick count (already sorted desc) and `maxRating = 5`.
   - Pass `magnitude={{ value, max, tone }}`:
     - picks: `value=count`, `max=maxCount`, `tone:'stage'`
     - rating: `value=aggregate.avg`, `max=5`, `tone:'accent'`
     - ended: `value=count`, `max=maxCount`, `tone:'stage'` (hero shows saw via existing ended logic)
   - No other logic changes; `ratingStats`/`attendeeCluster`/`missedCount` props stay.

4. **Tests — `BandCard.test.tsx`**
   - Update ranked snapshot/queries for new structure (bar present, hero number, no stripe). Add: bar width style reflects `value/max`; rating mode renders paw avg; ended renders saw + skipped.

5. **DS + wiki**
   - `public/vira-lata-ds.html` §04 band card: update ranked variant markup + add magnitude-bar token note; sync `#ds-manifest`.
   - `docs/ai-wiki/changelog.md` dated entry (Changed: ranked card → leaderboard). Touch `flows/` only if mechanics described there.

## Acceptance criteria

- [ ] `/popular` rows show a magnitude bar scaled to the top band; #1 ≈ full, smaller bands proportionally shorter.
- [ ] Picks/Rating toggle swaps bar tone, rank tint, and hero (count ↔ 🐾 avg) with no layout shift.
- [ ] Ended bands dim + show `saw` hero and `N skipped`.
- [ ] Empty + loading states unchanged; sort pill still hidden when no rated bands.
- [ ] Keyboard + `aria-pressed` parity with current card; reduced-motion respected.
- [ ] `rtk npm run build` + `rtk npm test` green. DS + changelog updated.

## Risks / notes

- Bar uses `count/max`; if `max` is 0 (shouldn't happen — list filtered to count>0) guard divide-by-zero.
- Long band names already ellipsize; right rail is `auto` so verify no squeeze on narrow phones (test ~320px).
- Removing stripe for ranked: confirm no visual regression in CrewPicks browser (it uses `schedule`, not ranked — safe).
