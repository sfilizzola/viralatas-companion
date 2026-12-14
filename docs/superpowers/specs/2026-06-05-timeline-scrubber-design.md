# Timeline Scrubber — Design Spec

**Date:** 2026-06-05  
**Branch:** `exp/timeline`  
**Feature slug:** `timeline`

---

## Locked Visual Direction

**Proposal A — "Pure Function"** (locked 2026-06-05, via `/design-taste-frontend`)

- Refined prototype: `docs/superpowers/prototypes/timeline/variant-a-refined.html`
- **Shape:** flat strip docked at the bottom of the map — `border-top` separator only, no patch container. Typography carries hierarchy.
- **Palette:** `#09080a` background · `#3d0a0a` past fill · `#7a1a1a` past-fill edge drip · `#302008` preview fill · `#8a6010` preview-fill edge · `#c89820` accent (time display) — no glow, no gradients, crosshatch inside fills
- **Time display:** large `26px` JetBrains Mono right-aligned — the visual anchor of the component. Shows preview time when scrubbing, "Live" tag when at now.
- **Handle:** 28px grip disc (three horizontal grooves) with a small skull mark embedded — drag affordance first, aesthetic second. No chain.
- **Labels / buttons:** Oswald uppercase for component label; JetBrains Mono for time values and back button. Hard `text-shadow: 2px 2px 0 #000` on the large time display only.
- **Back button:** visible only when `previewTime !== null`. Hidden at-now state keeps the component clean.
- **Locked state:** entire component ghosts (`opacity 0.4`, `grayscale 0.9`) — padlock SVG, date range in mono. No patch container.

---

## Overview

A time scrubber bar on the Map screen that lets users preview where their crew will be at any future point in the current festival day. The bar fills from 10:00 to 03:00 CEST (the full active band window). The filled portion up to real-time "now" uses one color; dragging the handle forward into the future fills a second color, and the map avatars animate to their predicted stage positions based on each crew member's picks.

---

## Scope

- **In scope:** `MapPage` only. Ephemeral local state — no persistence, no global side effects.
- **Out of scope:** cross-day preview, other pages, notifications, pick suggestions, any backend change.

---

## Festival Window

- **Days:** D1 Jul 29 – D4 Aug 1 2026 (CEST)
- **Daily active window:** 10:00–03:00 CEST (17 hours). No band starts before 10:00 or ends after 03:00 on any day, so this range is safe.
- The timeline is **locked/teaser** outside this window (non-festival days, or before 10:00 / after 03:00 on a festival day).

---

## State & Data Flow

```
useNow(30_000)          →  now: Date          (respects godlike time override)
useState(null)          →  previewTime: Date | null
previewTime ?? now      →  effectiveTime: Date
useSocialSnapshot(effectiveTime)  →  snapshot  →  buildPlacements()  →  placements
```

- `previewTime` lives in `MapPage` local state. It is `null` when not scrubbing.
- `effectiveTime` replaces the bare `now` previously passed to `useSocialSnapshot`.
- Clearing the scrubber sets `previewTime` back to `null`.
- Navigating away from the map unmounts the component — `previewTime` dies naturally. No cleanup needed.
- **Godlike time travel compatibility:** `useNow()` already reads the `localStorage` time override. If a godlike user is time-traveling to D2 14:00, `now` returns that value, the festival gate evaluates against it, and the scrubber lets them drag forward from 14:00. Zero extra work.

---

## Gate Logic — `useTimelineGate`

New hook: `src/hooks/useTimelineGate.ts`

```ts
type TimelineGate = {
  isActive: boolean;   // true → show live scrubber; false → show locked teaser
};
```

Logic:
- `isFestivalDay`: calendar date of `now` is between 2026-07-29 and 2026-08-01 inclusive (CEST)
- `isInWindow`: time-of-day portion of `now` (CEST) is ≥ 10:00 AND ≤ 27:00 (i.e. 03:00 next day)
- `isActive = isFestivalDay && isInWindow`

Uses existing `getFestivalDay()` from `src/services/time.ts` for the day check.

---

## `TimelineScrubber` Component

**Location:** `src/components/map/TimelineScrubber.tsx`

### Props

```ts
interface TimelineScrubberProps {
  now: Date;                        // real now (or godlike override) — sets fill boundary and min drag position
  previewTime: Date | null;
  onPreview: (t: Date) => void;     // called continuously during drag
  onClear: () => void;              // called when clear button tapped
}
```

### Bar structure

- **Left anchor label:** `10:00`
- **Right anchor label:** `03:00`
- **Fill A (elapsed):** 10:00 → `now` — one solid color (design: TBD by huashu prototype)
- **Fill B (preview):** `now` → `previewTime` — second contrasting color — only rendered when `previewTime !== null`
- **Draggable handle:** starts at `now` position on first render; clamped to range `[now, 03:00]` — cannot be dragged left of `now`
- **Handle label:** current handle time displayed above/on the handle (e.g. `18:45`)
- **Clear button:** rendered only when `previewTime !== null`; tapping calls `onClear()` and snaps handle back to `now` position
- **Handle icon:** Wacken skull or similar metal icon — exact design deferred to huashu prototype

### Drag behavior

- Updates `onPreview(date)` **continuously during drag** (not just on release) — phones are capable enough
- Drag position → time: `10:00 + (handleXFraction * 17h)`, clamped to `[now, 03:00]`
- Touch-friendly: uses pointer events or touch events for mobile

### Locked / teaser state (when `isActive === false`)

- Same visual shell (bar + handle shape) rendered in greyed-out style
- Handle is non-interactive (no drag)
- Lock overlay on the handle icon
- Label: i18n key `timeline.locked` → "Available Jul 29 – Aug 1 · 10:00–03:00" (en)
- No clear button

---

## Avatar Animation

`MinimapOverlay` already renders dots at `xPct` / `yPct` positions derived from `placements`. When `effectiveTime` changes (drag), `buildPlacements` re-runs and dots get new coordinates.

**Change:** add CSS `transition: left 300ms ease, top 300ms ease` (or equivalent transform) on the dot element in `MinimapOverlay.module.css`. No animation library needed. The 300ms easing gives a smooth "people walking to their stages" feel as the user scrubs.

---

## File Map

### New files

| File | Purpose |
|------|---------|
| `src/components/map/TimelineScrubber.tsx` | Bar component |
| `src/components/map/TimelineScrubber.module.css` | Styles |
| `src/hooks/useTimelineGate.ts` | `isActive` gate derived from `now` |

### Modified files

| File | Change |
|------|--------|
| `src/pages/MapPage.tsx` | Add `previewTime` state, `effectiveTime`, render `<TimelineScrubber>` below minimap |
| `src/components/map/MinimapOverlay.tsx` | Add CSS transition on dot position |
| `src/components/map/MinimapOverlay.module.css` | Transition rule on dots |
| `src/i18n/en.json` + `br.json` + `es.json` + `de.json` | New `timeline.*` keys |

### No changes needed

- No DB migrations
- No Edge Functions
- No Supabase schema changes
- No service worker / caching changes
- `useSocialSnapshot`, `buildPlacements`, `livePreview.ts` — unchanged (already time-parameterized)

---

## i18n Keys

| Key | en | pt-BR |
|-----|----|----|
| `timeline.locked` | Available Jul 29 – Aug 1 · 10:00–03:00 | Disponível 29 Jul – 1 Ago · 10:00–03:00 |
| `timeline.clear` | Back to now | Voltar ao presente |
| `timeline.preview_label` | Previewing {time} | Visualizando {time} |

`es` and `de` follow the same pattern.

---

## Edge Cases

- **User has no picks:** their avatar stays `elsewhere` at all scrubbed times — expected behavior, same as live map
- **Crew member has no picks for a future slot:** they appear in `elsewhere` zone — same as live map
- **Welcome to the Jungle stage:** already maps to `wasteland` zone on the minimap — no change
- **Before 10:00 on a festival day:** `isInWindow` is false → locked teaser shown, no scrubbing
- **App opened during festival but user navigates back to map:** `previewTime` was reset on unmount — starts fresh at `now`
- **Offline:** all data is in IndexedDB; `buildPlacements` is pure; feature works fully offline

---

## What This Feature Does NOT Do

- Does not predict where **the logged-in user** will be (same logic as crew — based on their own picks)
- Does not send any network request during scrubbing
- Does not affect any other page or route
- Does not persist the scrubbed time across sessions or navigations
- Does not show past positions (no backward scrubbing)
