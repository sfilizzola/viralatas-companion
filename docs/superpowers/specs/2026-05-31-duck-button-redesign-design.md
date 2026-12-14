# Duck Button Redesign — Design Spec
**Date:** 2026-05-31  
**Status:** Approved — ready for implementation planning  
**Prototype:** `_temp/duck-button-redesign.html`

---

## Problem

The duck button currently renders as a prominent 64×64 tile in all three locations where it appears. This is disproportionate to how rarely the action is available (only when a band is live + user has picked it + not a ceremony). It visually competes with primary content on both the `/now` group cards and the `/schedule` band cards.

---

## Decision

Replace `DuckButton` with two smaller, contextually appropriate components:

| Component | Page | Placement |
|---|---|---|
| `QuackStrip` | `/now` | Thin strip attached below the group card |
| `QuackGhostRow` | `/schedule`, `/my-picks` | Ghost action row inside band card body |

---

## Component: QuackStrip (`/now`)

**Renders:** below the live band group card in `CrewGroupsSection`, same width as the card. Only shown when `showWeakButton` is true (user is here, band is live, it's their current band).

**Props:** `{ onDuck: () => void, cooldownUntil: number | null }`

**Layout:**
- Height: 34px
- Background: `var(--bg-sunken)`
- Left padding: 22px (aligns with card body: 6px loc-strip + 16px body padding)
- Border: 1px `var(--border)`, top none, `border-radius: 0 0 var(--r-2) var(--r-2)`

**Contents (left → right):**
- `<img src="/rubber-duck.png">` at 16px — same asset as current DuckButton; user will replace with a more compact variant
- Label: `QUACK` / `COOLDOWN` in `var(--font-mono)` 10px uppercase `var(--text-faint)`
- Countdown `MM:SS` right-aligned, `var(--font-mono)` 11px `var(--text-faint)` — visible only during cooldown

**Cooldown state:**
- Fill div behind content sweeps left→right via `scaleX` from 0→1, tinted `rgba(255,215,0,0.055)`
- Duck image: `filter: grayscale(0.7)`
- Not clickable; `cursor: default`

**Idle hover:** label brightens to `var(--text-muted)`, background shifts slightly darker

**Card integration:** when `QuackStrip` is rendered, the parent `<article>` in `CrewGroupsSection` gets `border-radius: var(--r-2) var(--r-2) 0 0` (inline conditional class) so the strip closes the bottom cleanly.

---

## Component: QuackGhostRow (`/schedule`, `/my-picks`)

**Renders:** inside `BandCard` body, below the meta row. Shown when `showDuck` is true.

**Props:** `{ onDuck: () => void, cooldownUntil: number | null }`

**Layout:**
- Full body width, height ~32px
- Top: 1px solid `var(--border)` divider + 8px padding above
- No background, no border box — reads as a tertiary text action

**Contents (left → right):**
- `<img src="/rubber-duck.png">` at 13px
- Label: `QUACK` / `COOLDOWN` in `var(--font-mono)` 10px uppercase `var(--text-faint)`
- Countdown `MM:SS` right-aligned, `var(--font-mono)` 10px `var(--text-faint)` — visible only during cooldown

**Cooldown state:**
- 1px underline grows left→right along the row bottom: `rgba(255,215,0,0.35)`
- Duck image: `filter: grayscale(0.75)`
- Not clickable; `cursor: default`

**Idle hover:** label brightens to `var(--text-muted)`

---

## BandCard layout changes

**`variant=schedule`:**
- Remove `duckColumn` grid column
- Remove `variantScheduleWithDuck` grid variant
- Card grid returns to: `4px stripe + thumb + body + pick`
- `QuackGhostRow` renders inside body instead

**`variant=timeline` (`/my-picks`):**
- Remove `duckRow` div
- `QuackGhostRow` renders inside body in the same position

The `hasDuckSlot` / `showDuck` boolean logic in `BandCard` stays; it now routes to `QuackGhostRow` instead of `DuckButton`.

---

## Files deleted

| File | Reason |
|---|---|
| `src/components/DuckButton.tsx` | Replaced by two new components |
| `src/components/DuckButton.module.css` | — |
| `src/i18n/DuckButton_br.json` | Keys migrated to QuackStrip / QuackGhostRow namespaces |
| `src/i18n/DuckButton_en.json` | — |
| `src/i18n/DuckButton_es.json` | — |
| `src/i18n/DuckButton_de.json` | — |

---

## Files added

| File | Role |
|---|---|
| `src/components/QuackStrip.tsx` | Strip component for `/now` |
| `src/components/QuackStrip.module.css` | — |
| `src/components/QuackGhostRow.tsx` | Ghost row for `/schedule` + `/my-picks` |
| `src/components/QuackGhostRow.module.css` | — |

---

## Files touched

| File | Change |
|---|---|
| `src/components/now/CrewGroupsSection.tsx` | Replace `DuckButton` with `QuackStrip`; add conditional border-radius on card |
| `src/components/BandCard.tsx` | Replace `DuckButton` with `QuackGhostRow`; remove `duckColumn` / `duckRow` render paths |
| `src/components/BandCard.module.css` | Remove `.duckColumn`, `.duckRow`, `.variantScheduleWithDuck` |
| `src/pages/RightNowPage.module.css` | Conditional card border-radius class (if needed) |
| `src/i18n/{br,en,es,de}.json` | Add `QuackStrip.*` and `QuackGhostRow.*` key groups |

---

## i18n keys (both locales, both components)

```
QuackStrip.quack          — idle label
QuackStrip.cooldown       — cooldown label
QuackStrip.quackLabel     — aria-label idle
QuackStrip.cooldownLabel  — aria-label cooldown

QuackGhostRow.quack
QuackGhostRow.cooldown
QuackGhostRow.quackLabel
QuackGhostRow.cooldownLabel
```

---

## Untouched

- `useDuckQuack` hook
- `useCooldown` hook
- `duckRepository`
- `useDuckNotifications`
- `DuckToast`
- Godlike admin test panel (out of scope)
- Database, Edge Functions, Service Worker

---

## Acceptance criteria

- `/now`: group card for user's live band shows no tile; a discreet strip appears below it with progress + countdown during cooldown
- `/schedule`: live picked band shows no extra column; ghost row inside body shows progress + countdown during cooldown
- `/my-picks`: same as schedule
- `DuckButton` component and its CSS/i18n files are fully removed
- All 4 locales have the new key groups
- Build and tests green
- Design system (`public/vira-lata-ds.html`) updated to reflect the two new components
