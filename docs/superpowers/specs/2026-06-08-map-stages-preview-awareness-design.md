# Map — Stages Preview Awareness

**Date:** 2026-06-08
**Feature slug:** `map-stages-preview-awareness`

---

## Problem

The `StageScheduleSheet` already receives `now={effectiveTime}` from `MapPage`, so when the timeline scrubber is active the sheet correctly shows future bands. This works silently — nothing on the button or inside the sheet signals to the user that the content is time-shifted. The user has no way to know the stages button reacts to the scrubbed time.

---

## Goal

Close the feedback loop end-to-end:

1. The Stages button itself becomes a visible echo of the scrubbed time.
2. The StageScheduleSheet makes the preview context explicit the moment it opens.

---

## Non-goals

- No changes to the LIVE ribbon text — it stays "LIVE" in all modes.
- No new overlay on the map itself (stage zones stay as-is).
- No changes to avatar placement logic.

---

## Design

### 1 — Stages button (MapPage.tsx)

| State | Icon | Label |
|---|---|---|
| `previewTime === null` (live) | grid 4-square (current) | `t('stagesButton')` — unchanged |
| `previewTime !== null` (preview) | clock icon | formatted preview time `HH:MM` in amber accent color |

- The button switches icon + label as soon as `previewTime` becomes non-null (i.e. the moment the user starts dragging the scrubber).
- Color: amber — same hue as `fillPreview` in `TimelineScrubber.module.css` — so button and scrubber track visually feel connected.
- No size or layout changes; only icon + label + color change.

### 2 — StageScheduleSheet context header

New optional prop added to `StageScheduleSheet`:

```ts
previewTime?: Date | null;
```

When `previewTime !== null`:

- **Subtitle line** changes from the static `t('sheetSubtitle')` to a translated string: `t('sheetSubtitlePreview', { time: 'HH:MM' })`.
  - e.g. pt-BR: `"Programação às 21:30"`, EN: `"Lineup at 21:30"`, ES: `"Cartelera a las 21:30"`, DE: `"Programm um 21:30"`
- **Preview pill** appears directly below the title row:
  - Icon: ⏱ (or a small inline clock SVG)
  - Text: translated label + formatted time, e.g. `t('previewPill', { time: 'HH:MM' })`
  - e.g. pt-BR: `"Prévia · 21:30"`, EN: `"Preview · 21:30"`, ES: `"Vista previa · 21:30"`, DE: `"Vorschau · 21:30"`
  - Color: amber pill (matches button and scrubber accent)
- When `previewTime === null` (or prop omitted): pill is not rendered, subtitle is unchanged — zero visual noise in live mode.

### 3 — LIVE ribbon

**No changes.** The ribbon text stays `"LIVE"` in all modes. The pill at the top of the sheet provides sufficient context.

---

## Affected files

| File | Change |
|---|---|
| `src/pages/MapPage.tsx` | Conditionally render clock icon + time label on the Stages button when `previewTime !== null` |
| `src/components/StageScheduleSheet.tsx` | Accept `previewTime?: Date \| null`; render preview pill + dynamic subtitle |
| `src/components/StageScheduleSheet.module.css` | Add `.previewPill` styles (amber, small pill) |
| `src/i18n/br.json` | Add `sheetSubtitlePreview`, `previewPill` keys under `StageScheduleSheet` |
| `src/i18n/en.json` | Same |
| `src/i18n/es.json` | Same |
| `src/i18n/de.json` | Same |
| `src/i18n/br.json` | Add `stagesButtonPreview` key under `MapPage` (button label accessibility) |
| `src/i18n/en.json` | Same |
| `src/i18n/es.json` | Same |
| `src/i18n/de.json` | Same |

---

## i18n keys

### MapPage

| Key | pt-BR | EN | ES | DE |
|---|---|---|---|---|
| `stagesButtonPreview` | `"Palcos · {{time}}"` | `"Stages · {{time}}"` | `"Escenarios · {{time}}"` | `"Bühnen · {{time}}"` |

### StageScheduleSheet

| Key | pt-BR | EN | ES | DE |
|---|---|---|---|---|
| `sheetSubtitlePreview` | `"Programação às {{time}}"` | `"Lineup at {{time}}"` | `"Cartelera a las {{time}}"` | `"Programm um {{time}}"` |
| `previewPill` | `"Prévia · {{time}}"` | `"Preview · {{time}}"` | `"Vista previa · {{time}}"` | `"Vorschau · {{time}}"` |

---

## Data flow

No new data fetching. The `previewTime` state already lives in `MapPage` and is already passed to `useSocialSnapshot`. The only change is threading it further down to the button render and the sheet component.

```
MapPage
  previewTime (existing state)
    ↓ button rendering (new: conditional icon/label/color)
    ↓ StageScheduleSheet (new prop: previewTime)
        ↓ preview pill (new render)
        ↓ subtitle (dynamic key)
```

---

## Edge cases

| Case | Behaviour |
|---|---|
| User opens sheet while scrubbing | Sheet opens with pill visible, subtitle shows preview time |
| User clears scrubber (Back to Now) while sheet is open | Pill disappears, subtitle reverts to static — live re-render via prop |
| Festival not active (scrubber locked) | `previewTime` is always `null`, no preview state possible — no change needed |
| `bands` empty or loading | Existing loading state in sheet handles this; no interaction with preview pill |

---

## Out of scope

- Animation between live/preview button states (could be a follow-up).
- Persisting the preview time across navigation.
- Showing per-stage band info as map zone overlays.
