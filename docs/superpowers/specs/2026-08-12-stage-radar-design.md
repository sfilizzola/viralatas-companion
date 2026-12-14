# Stage Radar on `/now` (presence-off festivals)

**Date:** 2026-08-12  
**Status:** Approved — plan at `docs/superpowers/plans/2026-08-12-stage-radar.md` · visual **LOCKED Variant B** (schedule tiles)  
**Feature slug:** `stage-radar`  
**Context:** Summer Breeze 2026 Active Festival gates camping / metal place / presence off, leaving a hollow slot under live crew band cards on `/now`.

## Problem

On festivals where `canShowPresence(festival)` is false (Summer Breeze today), camping / lost / metal-place crew groups do not render. `/now` often shows live/next band groups (or little else) and a large empty region where those location cards used to sit. The Stages chip + `StageScheduleSheet` already show live/next per stage, but only behind a tap and without crew-going signal.

## Goal

Add an always-visible **Stage Radar** under crew band groups that fills the old camping/lost slot: every stage, live or next (or done), with a pick-based “N going” count. Tap opens a detail sheet of who picked that band.

## Non-goals (v1)

- Avatars on radar rows
- Schedule deep-link or duck actions from the detail sheet
- Showing radar alongside camping/lost on presence-on festivals (e.g. Wacken)
- New Supabase tables, presence flags, or Realtime channels
- Replacing or removing the Stages chip / `StageScheduleSheet`

## Decisions (locked)

| Topic | Choice |
|-------|--------|
| Placement | Below live/next **crew band** groups — same vertical slot as camping/lost; not header/hero |
| Gate | Only when `canShowPresence(festival) === false` |
| Crew metric | Pick-based: festival crew members who picked the live/next band on that stage (self included) |
| Per stage | Always all stages: `live` \| `next` \| `done` |
| List density | Count only (“3 going”); names in the sheet |
| Tap | Live/next → detail sheet; done → not tappable |
| Architecture | Dedicated section + sheet (not fake `CrewLiveGroup`s; not embedding Stages sheet tiles) |

## Architecture

```
UI → IndexedDB (bands, picks, crew) → Stage Radar snapshot → StageRadarSection / StageRadarSheet
 ↕ existing sync
 Supabase
```

- Mount from `RightNowPage` (or a thin child) when `!canShowPresence(festival)`.
- Reuse data already loaded by `useNowData` / cache hooks — no new network reads for the radar.
- Pure helpers in `src/services/` (extend or sibling of `stageSchedule.ts`); keep domain out of React components.
- Do **not** overload `CrewLiveGroup`, camping cards, or `LiveCardSheet` with stage semantics.

### Components

| Piece | Role |
|-------|------|
| `buildStageRadarSnapshot` | For each stage: resolve `live` \| `next` \| `done` + band (null if done) + `pickerCount` + picker identities for the sheet |
| `StageRadarSection` | Section title + list of rows under crew band groups |
| `StageRadarSheet` | Bottom sheet: stage, band, times, named picker list (mark “you”) |

### Snapshot rules

1. Collect distinct stages from Active Festival bands (IDB).
2. Per stage, same time window logic as `buildStageScheduleSnapshot`, but radar status labels are:
   - band playing now → `live` (equivalent to sheet’s `current`)
   - else earliest upcoming → `next`
   - else → `done` (`band: null`, count 0)
3. **Extension vs today:** `buildStageScheduleSnapshot` omits finished stages — radar **must** emit explicit `done` rows so all stages always appear. Prefer a dedicated radar builder that may share private helpers with the sheet snapshot; do not break the sheet’s omit-finished behavior.
4. `pickerCount` / picker list = crew users (festival membership roster already on `/now`) who have a pick on that band. Include current user if they picked.
5. Sort: `live` first, then `next` by `start_time` ascending, then `done` (stable by stage name).
6. Godlike live-band / time override: follow the same effective `now` / override band behavior as the rest of `/now` so radar stays consistent with crew cards.

### Gate

```ts
const showStageRadar = !canShowPresence(festival);
```

Wacken (`camp` / `metal_place` features on) unchanged. Switching Active Festival remounts/unmounts with the gate.

## UI

### Radar rows

- Section label (i18n), e.g. “Stages · now”.
- Per row: stage color accent (existing `stageColors` / CSS vars), LIVE / NEXT / DONE, band name (or done copy), time range or “starts HH:MM”, “N going”.
- No avatars on the list.
- Done: muted, not tappable.
- Zero pickers: still show “0 going”.

### Detail sheet

- Opens for live/next rows only.
- Band name, stage, times, “Going (N)”, named list; highlight current user.
- v1: no duck, no navigate-to-schedule (optional later).

### Stages chip

- Remains. Accept light information overlap with the sheet for v1.

## Edge cases

| Case | Behavior |
|------|----------|
| Offline | Render from IDB; counts may be stale until pick sync (same as `/now`) |
| `/now` loading | Do not flash empty radar; appear with crew content |
| No bands cached | Hide radar entirely |
| Before first set of day | All stages `next` with first upcoming |
| After last set of day | Stages `done` |
| Friend / read-only | Same radar (crew picks already visible on `/now`) |
| Festival switch | Unmount when presence on; remount when presence off |

## i18n & DS

- New keys in `br` / `en` / `es` / `de` for section title, LIVE/NEXT/DONE (reuse Stages sheet strings where they already exist), “N going”, done empty copy, sheet labels, “you”.
- Reuse Summer Breeze stage color tokens already in `stageColors.ts` / `index.css`.
- After UI ships: update `public/vira-lata-ds.html` (+ `#ds-manifest`) for the new section/component — planning/implementation step, not blocked on this spec.

## Testing

### Automated

- Snapshot unit tests: live / next / done; sort; picker counts (include self; exclude non-pickers; done → 0).
- Light component tests: “N going” render; done not interactive; sheet lists names.

### Manual

- Summer Breeze Active: radar under crew band cards; no camping/lost.
- Switch to Wacken: radar gone; camping/lost restored.
- Offline: radar still visible from cache.
- Tap live/next → correct pickers; done not tappable.

## Acceptance criteria

1. On a presence-off festival, `/now` shows Stage Radar under crew band groups with one row per stage.
2. Rows reflect live/next/done correctly against festival-local `now` (and live-test override).
3. “N going” matches crew pickers of that band; sheet lists those names.
4. Presence-on festivals are visually unchanged (no radar).
5. Works offline from IDB after first load.
6. No new backend schema or API keys.

## Relevant existing code

- `src/pages/RightNowPage.tsx` — mount point; already filters camping/lost via `canShowCamp` / `canShowPresence`
- `src/lib/festivalFeatures.ts` — `canShowPresence`
- `src/services/stageSchedule.ts` — live/next snapshot (extend or sibling for `done` + counts)
- `src/components/StageScheduleSheet.tsx` — visual/language reference only
- `src/components/now/CrewGroupsSection.tsx` / `LiveCardSheet.tsx` — placement sibling; sheet UX reference
- `src/services/livePreview.ts` — crew plan grouping (do not conflate with stage radar)
- `docs/ai-wiki/flows/live-now.md` — update after implementation

## Implementation notes (for planning)

- Prefer a dedicated `buildStageRadarSnapshot` that can share private time-resolution helpers with `buildStageScheduleSnapshot` rather than teaching `CrewLiveGroup` about stages.
- Keep picker resolution in the service layer so UI stays presentational.
- Wiki + changelog + DS updates belong in the implementation/close-out plan, not before code.
