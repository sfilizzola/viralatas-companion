# StageScheduleSheet Entry Points — Design Spec

> Date: 2026-06-06  
> Status: Locked ✅

---

## What we're building

Wire the existing `StageScheduleSheet` component into two pages — `/now` and `/map` — via compact header buttons (Option A on both). Tapping a tile in the sheet navigates to `/schedule`.

---

## Locked design

### Option A (both pages): Header button

A small icon+label button added to each page's header, styled to match the existing secondary controls (map button on /now, back button area on /map).

**`/now` trigger:**
- Position: header right section, between the existing map button and the timestamp
- Style: red-tinted — `background: rgba(192,57,43,0.12)`, `border: 1px solid rgba(192,57,43,0.35)`, accent text, 5px border-radius
- Content: 2×2 grid icon + "Stages" label (same visual grammar as map button: icon stacked above label)
- Data: uses `bands` already returned by `useNowData()` + the `now` value from the same hook
- Gate: always visible (not festival-gated — even outside hours it surfaces the schedule)

**`/map` trigger:**
- Position: right side of map header, after the title block, before the right edge
- Style: `background: var(--bg-elevated)`, `border: 1px solid var(--border-strong)`, muted text color — secondary, not accent
- Content: 3 colored stage dots + "Stages" label, all in one row pill
- Data: uses `useBands()` (already called by `useSocialSnapshot` inside map) + `effectiveTime` as `now` (so the sheet reflects the scrubber position)

**`onBandSelect` (both pages):** navigate to `/schedule` via `useNavigate`. The sheet closes itself before calling `onBandSelect` (existing behavior in `handleTileClick`).

---

## Files touched

| File | Change |
|---|---|
| `src/pages/RightNowPage.tsx` | Add `showStageSheet` state; add Stages header button; render `StageScheduleSheet` |
| `src/pages/RightNowPage.module.css` | Add styles for `.stagesBtn` |
| `src/pages/MapPage.tsx` | Add `showStageSheet` state; add Stages header button; add `useBands()`; render `StageScheduleSheet` |
| `src/pages/MapPage.module.css` | Add styles for `.stagesBtn` |

No new hooks, no new services, no new i18n keys beyond the two pages' existing namespaces.

---

## i18n keys needed

Two keys per locale file (4 locales × 2 files = 8 total):

| Namespace | Key | Value (en) |
|---|---|---|
| `RightNowPage` | `stagesButton` | `Stages` |
| `MapPage` | `stagesButton` | `Stages` |

---

## Trade-offs accepted

- `onBandSelect` navigates to `/schedule` rather than opening a BandDetailModal. This keeps zero new dependencies. The full modal path (picks, attendees, ratings) is too heavy for this context.
- Stages button on /now is not festival-gated. The sheet gracefully handles no-content (service returns empty array outside festival window).
- `/map` passes `effectiveTime` (scrubber-aware) as the `now` prop — so when a user scrubs to 23:00, the stage sheet shows what's playing at 23:00. This is a useful bonus that comes for free.

---

## Acceptance criteria

- [ ] Tapping the Stages button on /now opens the sheet
- [ ] Tapping a tile on /now navigates to `/schedule` and closes the sheet
- [ ] Tapping the Stages button on /map opens the sheet
- [ ] Tapping a tile on /map navigates to `/schedule` and closes the sheet
- [ ] Sheet on /map reflects scrubber position (shows bands at `effectiveTime`)
- [ ] Backdrop tap and close button both dismiss the sheet on both pages
- [ ] Build passes: `npm run build`
- [ ] Tests pass: `npm test`
