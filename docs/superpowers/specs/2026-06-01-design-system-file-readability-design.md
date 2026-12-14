# Design — Make `public/vira-lata-ds.html` readable for humans and agents

**Date:** 2026-06-01
**Status:** Approved (brainstorming complete; ready for implementation plan)
**Owner:** sfilizzola

## Problem

`public/vira-lata-ds.html` is the canonical design-system source of truth (CLAUDE.md: "edit only this file"). It has grown to **6267 lines / 391 KB** and is hard to navigate and read for both humans and agents:

- One giant file: ~lines 10–2160 are a ~2000-line `<style>` block; lines 2165–6267 are body content (13 sections).
- **Heavy inline styles**: large chunks repeat `style="…"` on nearly every element (e.g. the stage color table at ~2246–2305), making the body noisy to read and edit.
- **Broken navigation**: the `.sidenav` is out of order and incomplete (`08 → 10` with no 09; `13 Minimap` listed before `12 Governance`; ends with a bare "Log").
- **No machine-readable index**: an agent must scan thousands of lines to locate a token, section, or component.

## Decisions (locked during brainstorming)

1. **Stay one standalone HTML file** (served as-is from `public/`, no build step, openable via one URL / `file://`). No content split; no separate companion file.
2. **Thorough inline-style extraction**: move essentially all inline `style="…"` (including one-offs) into named classes in the existing `<style>` block. Render must stay **pixel-identical**.
3. **Add an in-file JSON manifest** (`<script type="application/json" id="ds-manifest">`) as the agent's table of contents — medium depth (sections + token index + component index).
4. **Fix navigation**: complete + correctly ordered `.sidenav`, collapsible on mobile. No scroll-spy / search / back-to-top.
5. **Keep all section numbers + anchors stable** (they are referenced across docs, changelog, and even source comments, e.g. `RightNowPage.module.css` "DS §08.02", `GodlikeAdminPanel.tsx` "DS §05"). Do **not** renumber. Reorder the DOM so §12 precedes §13; treat the missing §09 as an explicit retired slot.
6. **Add a CLAUDE.md pointer** telling agents to read `#ds-manifest` first.
7. **Fix the broken self-referential tokens** at lines 56–58 (`--metal-place`, `--metal-place-dim`, `--metal-place-bg` currently resolve to themselves).

## Design

### File structure (top-to-bottom)

1. `<head>` — unchanged (meta, fonts).
2. `<style>` block — same location; expanded with new utility/component classes from the extraction, organized under the existing comment banners (`TOKENS`, `PAGE CHROME`, `COMPONENTS`, …). New banner(s) added for utility classes.
3. `<body>` opens with the **`#ds-manifest`** script block (invisible to the rendered page; first thing an agent sees).
4. `.sidenav` (fixed + mobile-collapsible).
5. The 13 sections in document order, class-driven instead of inline-styled, with §12 Governance before §13 Minimap.

### Inline-style extraction (thorough)

- **Repeated patterns** → semantic classes: e.g. the color/token tables become `.ds-table` with `.ds-table th` / `.ds-table td` rules (removing the per-cell `padding:var(--s-3) var(--s-4);color:var(--text-muted)` repetition); swatch/chip/spec-row patterns get their own classes.
- **One-offs** → small modifier/utility classes (e.g. `.mt-8`, `.text-faint`, `.max-52ch`) or a scoped class where a utility would add noise.
- **Naming convention**: utilities are terse and spacing-scale-aligned (`--s-*`); component/structural classes are semantic and prefixed `ds-` where collision risk exists.
- **No visual change**: classes reproduce the exact computed styles the inline declarations produced.

### Agent manifest (`#ds-manifest`, medium depth)

JSON shape:

```json
{
  "version": "<ds version>",
  "file": "public/vira-lata-ds.html",
  "sections": [
    { "num": "01", "id": "color",      "title": "Color",            "purpose": "…" },
    { "num": "…",  "id": "…",          "title": "…",                "purpose": "…" },
    { "num": "09", "id": null,         "title": "(retired)",        "purpose": "retired slot — number intentionally skipped" },
    { "num": "12", "id": "governance", "title": "Governance",       "purpose": "…" },
    { "num": "13", "id": "minimap",    "title": "Festival Minimap", "purpose": "…" }
  ],
  "tokens": {
    "neutrals": ["--bg", "--bg-surface", "…"],
    "accent":   ["--accent", "…"],
    "signal":   ["--signal-live", "…"],
    "ceremony": ["…"],
    "roles":    ["…"],
    "stages":   ["--stage-faster", "…"],
    "type":     ["--font-display", "…"],
    "spacing":  ["--s-1", "…"],
    "radii":    ["--r-0", "…"]
  },
  "components": [
    { "name": "Button",   "sectionId": "components" },
    { "name": "BandCard", "sectionId": "components" },
    { "name": "…",        "sectionId": "…" }
  ]
}
```

- `sections[]`: `{num, id (anchor or null), title, purpose}`. The retired §09 is represented explicitly.
- `tokens`: token **names** grouped by category (no values — values stay in `:root`, single source of truth).
- `components[]`: `{name, sectionId}` mapping each documented component to its section anchor.

### Navigation

- Rebuild `.sidenav` to list every section in correct document order with stable numbers; replace "Log" with "Changelog".
- Reorder the DOM so **§12 Governance precedes §13 Minimap** (anchors/numbers unchanged).
- **Mobile**: collapsible nav (toggle/hamburger on narrow viewports). Desktop behavior unchanged.

### Governance / sync rule

- Add a Best-Practices / Implementation-Checklist item in §12 Governance: *when adding or renaming a section, token, or component, update `#ds-manifest` in the same edit.*
- Add a one-line pointer in CLAUDE.md's design-system rule: agents should read `#ds-manifest` first to navigate the file.

### Token bug fix

- Lines 56–58 (`--metal-place`, `--metal-place-dim`, `--metal-place-bg`) currently reference themselves. Replace with real values derived from `--metal-place-bright` (`#f3c26a`) and the existing usage in source (grep the `--metal-place*` consumers to confirm intended bright / dim / bg tints before assigning). Verify nothing rendering changes unexpectedly.

## Verification (pixel-identical guarantee)

Because extraction is thorough, every step is gated on visual equivalence:

1. Capture **before** screenshots of each section at desktop + mobile widths.
2. Extract styles **section-by-section** (not one big rewrite).
3. After each section, capture **after** screenshots and compare; fix any diff before moving on.
4. Final pass: full-page before/after at both widths; confirm the manifest block is invisible in render; confirm nav works on desktop and mobile.
5. Sanity: file still opens standalone (no build step, no broken references).

## Out of scope

- Splitting the file or extracting CSS to a separate file.
- Renumbering sections / changing anchors.
- Scroll-spy, search, back-to-top nav features.
- Any change to the actual design tokens' visual values (except fixing the broken self-references).
- Unrelated content edits or component additions.

## Risks

- **Visual regression** from thorough extraction → mitigated by section-by-section before/after screenshot comparison.
- **Manifest drift** over time → mitigated by the governance checklist item; single-file keeps it low-risk.
- **DOM reorder of §12/§13** could disturb surrounding markup → verified by full-page screenshot diff.
