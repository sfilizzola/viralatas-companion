# Presence Toggle · Color Alignment Design

**Date:** 2026-07-13  
**Status:** Approved (C variant, lighter purple OFF)  
**Feature slug:** `presence-toggle-colors`

---

## Problem

The `PresenceToggle` on `/now` ("Onde estou") does not visually match the crew location cards below it:

| State | Toggle (before) | Location cards |
|-------|-----------------|----------------|
| Camping ON | Green text only on neutral gray | Full green camping treatment |
| Camping OFF | Neutral gray | Lost card uses purple palette |

Users cannot quickly read camping vs auto/not-camping from the toggle alone.

---

## Goal

Align toggle button colors with location card semantics:

- **Camping ON** → green (camping card palette)
- **Camping OFF** → purple (lost card palette, lighter tint)
- **Metal Place ON** (dual mode) → amber (metal_place card palette)
- **Metal Place OFF** (inactive sibling) → neutral muted (unchanged)

No behavior or logic changes — CSS + design system only.

---

## Chosen approach: C (Middle), refined

**Rejected A (light tint):** Too weak next to crew cards.  
**Rejected B (card-matched):** Gradient + glow on a 48px button competes with real location cards; especially noisy in dual Metal Place mode.

**C (Middle):** Tinted background + colored inset border, no gradient or glow on the toggle. Same rgba DNA as location cards, scaled for a compact control.

**User refinement:** Purple OFF state should be **lighter** than initial C mock — less saturated fill, softer border, slightly muted lilac text (not full bright lost title white).

---

## Visual spec

### Tokens (reuse existing; no new CSS variables required)

| Role | Values |
|------|--------|
| Camping ON bg | `rgba(22, 160, 133, 0.14)` |
| Camping ON border | `rgba(22, 160, 133, 0.45)` inset 1px |
| Camping ON text/dot | `var(--signal-ok-bright)` / `#5fd0bb` |
| Camping OFF bg | `rgba(88, 28, 135, 0.18)` ← lighter than draft C (was 0.28) |
| Camping OFF border | `rgba(168, 85, 247, 0.35)` inset 1px ← was 0.5 |
| Camping OFF text/dot | `rgba(196, 148, 255, 0.88)` |
| Metal ON bg | `rgba(217, 119, 6, 0.14)` |
| Metal ON border | `rgba(217, 119, 6, 0.55)` inset 1px |
| Metal ON text/dot | `rgba(253, 224, 71, 0.95)` (existing `.on.metal`) |
| Inactive sibling | `transparent` bg, `var(--text-muted)` — unchanged |

### States

#### Single-toggle mode (Metal Place window inactive)

One button: "Estou no camping" / localized equivalent.

| `presenceValue` | Button class | Appearance |
|-----------------|--------------|------------|
| `'camping'` | `.on.camping` | Green tint |
| `'auto'` | default (no `.on`) | Light purple tint |

#### Dual-toggle mode (Metal Place window active)

Two buttons: Camping | Metal Place. Mutually exclusive; tap active clears to `'auto'`.

| `presenceValue` | Camping button | Metal button |
|-----------------|----------------|--------------|
| `'camping'` | Green ON | Muted idle |
| `'metal_place'` | Purple OFF | Amber ON |
| `'auto'` | Purple OFF | Muted idle |

**Note:** When Metal is ON, camping shows purple OFF — meaning "not at camping", not "lost". Purple is the shared auto/not-camping signal.

### What we deliberately omit on the toggle

- No gradient backgrounds (reserved for location cards per DS exception budget)
- No box-shadow glow on toggle buttons (Lost card keeps `0 0 18px` glow)
- No change to `.root` / `.where-am-i` shell — only `.option` active/inactive styles

---

## Files to change (implementation)

| File | Change |
|------|--------|
| `src/components/PresenceToggle.module.css` | Add OFF purple, refine ON green bg, add Metal ON amber bg; replace hardcoded `#5fd0bb` with `var(--signal-ok-bright)` |
| `src/index.css` | Add `--signal-ok-bright: #5fd0bb` if missing (used in DS, not yet in app tokens) |
| `public/vira-lata-ds.html` | Update `.presence-toggle` demo styles + manifest; document OFF purple + Metal ON amber |
| `docs/ai-wiki/changelog.md` | Entry on ship |

**Out of scope:** `RightNowPage.module.css` location cards (already correct), presence logic, i18n.

---

## Component logic (unchanged)

`PresenceToggle.tsx` already applies:

- `styles.on` when `value === 'camping'` or `value === 'metal_place'`
- No `.on` when `value === 'auto'`

CSS change: style `.option.camping` when **not** `.on` as purple OFF; keep `.option.camping.on` as green ON.

```tsx
// No TSX changes needed — class logic already correct:
className={`${styles.option} ${styles.camping} ${value === 'camping' ? styles.on : ''}`}
```

New CSS pattern:

```css
.option.camping:not(.on) { /* purple OFF */ }
.option.camping.on { /* green ON */ }
.option.metal.on { /* amber ON — extend existing text-only rule */ }
```

---

## Testing

- Visual: compare toggle against camping / lost / metal_place cards on `/now` in dev
- Metal Place window: verify dual layout — camping purple when metal active, green when camping active
- Narrow viewport (≤360px): dual labels still readable
- No unit tests required (presentation-only); optional snapshot not in codebase today

---

## Prototype

`docs/superpowers/prototypes/presence-toggle-colors/variant-comparison.html` — column C with lighter purple OFF.

---

## Open questions

None — user approved C + lighter purple.
