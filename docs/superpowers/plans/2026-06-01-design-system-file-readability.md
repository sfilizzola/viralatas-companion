# Design System File Readability — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `public/vira-lata-ds.html` easy to navigate and read for humans and agents without changing how the page renders (one intentional token-bug fix excepted).

**Architecture:** Keep one standalone HTML file. Add an invisible `#ds-manifest` JSON block as the agent table of contents, extract all inline styles into classes in the existing `<style>` block, rebuild the nav (ordered + mobile-collapsible), reorder the DOM so §12 precedes §13, and fix the broken `--metal-place*` tokens. Every extraction step is gated on a pixel-identical before/after screenshot comparison.

**Tech Stack:** Static HTML/CSS (no build step; served as-is from `public/`). Verification via the browser tool rendering `file:///Users/sfilizzola/Gitprojects/viralatas-companion/public/vira-lata-ds.html`.

**Source spec:** `docs/superpowers/specs/2026-06-01-design-system-file-readability-design.md`

---

## Conventions used throughout this plan

**Target file:** `public/vira-lata-ds.html` (the only file modified except CLAUDE.md in the final task).

**Render URL for verification:** `file:///Users/sfilizzola/Gitprojects/viralatas-companion/public/vira-lata-ds.html` (append `#<anchor>` to jump to a section). Localhost alternative if a dev server is already running: `http://localhost:5173/vira-lata-ds.html`.

**Viewport widths for screenshots:** desktop = 1280px, mobile = 390px.

**Section anchors and numbers (stable — never change):**
`01 #color · 02 #type · 03 #space · 04 #components · 05 #layouts · 06 #icons · 07 #motion · 08 #additional · 09 (retired, no anchor) · 10 #empty-states · 11 #duck · 12 #governance · 13 #minimap`

**Class naming convention for extraction:**
- Structural/component patterns get semantic names, prefixed `ds-` when a generic name would risk collision (e.g. `.ds-table`, `.ds-table th`, `.ds-table td`, `.ds-token-swatch`).
- Spacing one-offs map to the `--s-*` scale: `.mt-2 { margin-top: var(--s-2) }` … `.mt-12`, `.mb-*`, `.mtop-*` as needed.
- Color/type one-offs: `.text-muted { color: var(--text-muted) }`, `.text-faint`, `.mono-11 { font-family: var(--font-mono); font-size: 11px }`, `.max-52ch { max-width: 52ch }`.
- A class must reproduce the **exact computed style** the inline declaration produced. If unsure, keep the value identical.

### Extraction Procedure (referenced by every §-extraction task)

For the section's line range:
1. List every `style="…"` attribute and every `<style>`-worthy repeated pattern in the section.
2. For each declaration set: if it already matches an existing class, reuse it; if it's a repeated pattern, add one semantic class to the `<style>` block; if it's a true one-off, add a small utility/scoped class (naming convention above).
3. Replace the inline `style="…"` attributes with the class(es). Remove the now-empty `style` attributes.
4. Add the new classes under the appropriate banner in the `<style>` block (`UTILITIES` banner created in Task 4 for utilities; component/structural classes go near related component CSS).
5. Verify (screenshot before vs. after at desktop + mobile for this section's anchor; zero visual diff).
6. Commit.

---

## Task 1: Capture baseline "before" screenshots

**Files:** none modified (read-only baseline).

- [ ] **Step 1: Open the file in the browser tool**

Navigate the browser to `file:///Users/sfilizzola/Gitprojects/viralatas-companion/public/vira-lata-ds.html`.

- [ ] **Step 2: Screenshot every section at desktop width (1280px)**

For each anchor in {`#color`,`#type`,`#space`,`#components`,`#layouts`,`#icons`,`#motion`,`#additional`,`#empty-states`,`#duck`,`#governance`,`#minimap`}: navigate to the anchor and take a full-section screenshot. Save as `before-<anchor>-desktop`.

- [ ] **Step 3: Screenshot every section at mobile width (390px)**

Set viewport to 390px wide. Repeat Step 2, saving as `before-<anchor>-mobile`. Also screenshot the nav in its mobile state.

- [ ] **Step 4: Record the baseline set**

Confirm 24 section screenshots + nav exist. These are the regression baseline for every later extraction task. No commit (read-only).

---

## Task 2: Add the `#ds-manifest` agent table-of-contents

**Files:**
- Modify: `public/vira-lata-ds.html` (insert immediately after `<body>` at line ~2165)

- [ ] **Step 1: Insert the manifest block right after `<body>`**

Insert this exact block as the first child of `<body>`, before `<nav class="sidenav">`:

```html
<script type="application/json" id="ds-manifest">
{
  "version": "3.0",
  "file": "public/vira-lata-ds.html",
  "note": "Agent table of contents. Read this first to navigate the file. Anchors and section numbers are STABLE and referenced across docs/code — never renumber. Keep this manifest in sync when adding/renaming a section, token, or component.",
  "sections": [
    { "num": "01", "id": "color",        "title": "Color",              "purpose": "Color tokens: neutrals, the 8 canonical stage colors, semantic state colors, crew-state gradient exception" },
    { "num": "02", "id": "type",         "title": "Type",               "purpose": "Typographic scale and the three font families" },
    { "num": "03", "id": "space",        "title": "Spacing & Radius",   "purpose": "4px spacing scale and radius scale" },
    { "num": "04", "id": "components",   "title": "Components",         "purpose": "Core component anatomy and live demos (BandCard, modals, chips, inputs, badges, profile, etc.)" },
    { "num": "05", "id": "layouts",      "title": "Page layouts",       "purpose": "Full-page compositions: Right Now, Schedule, My Picks, Popular" },
    { "num": "06", "id": "icons",        "title": "Iconography",        "purpose": "Icon set and stroke conventions" },
    { "num": "07", "id": "motion",       "title": "Motion",             "purpose": "Animation/transition specifications" },
    { "num": "08", "id": "additional",   "title": "Additional Components", "purpose": "Later component specs: SyncToast, banners, UpcomingBandCard, BandFilters, ArrivalMap, admin panels" },
    { "num": "09", "id": null,           "title": "(retired)",          "purpose": "Retired slot — number intentionally skipped; do not reuse" },
    { "num": "10", "id": "empty-states", "title": "Empty & Error States", "purpose": "Canonical empty states and ErrorState variants" },
    { "num": "11", "id": "duck",         "title": "The Duck",           "purpose": "Duck feature: QuackStrip, QuackGhostRow, DuckToast, /now Monument live cards" },
    { "num": "12", "id": "governance",   "title": "Governance",         "purpose": "DS audit score, implementation checklist, best practices" },
    { "num": "13", "id": "minimap",      "title": "Festival Minimap",   "purpose": "Minimap zones, avatar dots, entry button" }
  ],
  "tokens": {
    "neutrals": ["--bg","--bg-surface","--bg-elevated","--bg-sunken","--border","--border-strong","--text","--text-muted","--text-faint","--white"],
    "accent":   ["--accent","--accent-hover","--accent-soft","--accent-muted"],
    "signal":   ["--signal-live","--signal-warn","--signal-warn-soft","--signal-warn-muted","--signal-ok","--signal-ok-bright","--signal-ok-soft","--signal-ok-muted","--signal-ok-dim","--signal-ok-glow","--signal-lost"],
    "ceremony": ["--ceremony-gold","--ceremony-gold-dim","--ceremony-gold-bg","--ceremony-gold-soft","--ceremony-gold-muted","--ceremony-gold-border"],
    "location": ["--metal-place-bright","--metal-place","--metal-place-dim","--metal-place-bg"],
    "roles":    ["--role-manager","--role-manager-soft","--role-manager-muted","--role-godlike","--role-godlike-soft","--role-godlike-muted","--role-conflict"],
    "stages":   ["--stage-faster","--stage-harder","--stage-louder","--stage-wet","--stage-headbangers","--stage-wasteland","--stage-wackinger","--stage-jungle"],
    "type":     ["--font-display","--font-sans","--font-mono"],
    "spacing":  ["--s-1","--s-2","--s-3","--s-4","--s-5","--s-6","--s-8","--s-10","--s-12"],
    "radii":    ["--r-0","--r-1","--r-2","--r-3","--r-pill"]
  },
  "components": [
    { "name": "BandCard",              "sectionId": "components" },
    { "name": "PresenceToggle",        "sectionId": "components" },
    { "name": "LocationCard",          "sectionId": "components" },
    { "name": "BandDetailModal",       "sectionId": "components" },
    { "name": "AlertBanner",           "sectionId": "components" },
    { "name": "BadgesDisplay",         "sectionId": "components" },
    { "name": "AnnouncementCard",      "sectionId": "components" },
    { "name": "StageFilterPill",       "sectionId": "components" },
    { "name": "DayTabBar",             "sectionId": "components" },
    { "name": "PickToggle",            "sectionId": "components" },
    { "name": "Avatar",                "sectionId": "components" },
    { "name": "RoleChips",             "sectionId": "components" },
    { "name": "TextInput",             "sectionId": "components" },
    { "name": "FilterDrawer",          "sectionId": "components" },
    { "name": "Switch",                "sectionId": "components" },
    { "name": "MyWackenPage",          "sectionId": "components" },
    { "name": "MyWackenCoachBanner",   "sectionId": "components" },
    { "name": "GodlikeTimeTravel",     "sectionId": "components" },
    { "name": "BandRatingInput",       "sectionId": "components" },
    { "name": "ProfileHeader",         "sectionId": "components" },
    { "name": "UserManagementSection", "sectionId": "components" },
    { "name": "FestivalWrap",          "sectionId": "components" },
    { "name": "MoshSplitSection",      "sectionId": "components" },
    { "name": "PlaylistLaunchButton",  "sectionId": "components" },
    { "name": "ClusterRow",            "sectionId": "components" },
    { "name": "LiveCardSheet",         "sectionId": "components" },
    { "name": "SyncToast",             "sectionId": "additional" },
    { "name": "LatestAnnouncementBanner", "sectionId": "additional" },
    { "name": "UpcomingBandCard",      "sectionId": "additional" },
    { "name": "BandFilters",           "sectionId": "additional" },
    { "name": "GenreGuideCollapsible", "sectionId": "additional" },
    { "name": "ArrivalMap",            "sectionId": "additional" },
    { "name": "ErrorState",            "sectionId": "empty-states" },
    { "name": "QuackStrip",            "sectionId": "duck" },
    { "name": "QuackGhostRow",         "sectionId": "duck" },
    { "name": "DuckToast",             "sectionId": "duck" },
    { "name": "MinimapOverlay",        "sectionId": "minimap" }
  ]
}
</script>
```

- [ ] **Step 2: Verify the block is invisible and the JSON is valid**

Render the page; confirm nothing visible changed (the `<script type="application/json">` is not displayed). Validate the JSON by running:

`node -e "const fs=require('fs');const h=fs.readFileSync('public/vira-lata-ds.html','utf8');const m=h.match(/<script type=\"application\/json\" id=\"ds-manifest\">([\s\S]*?)<\/script>/);JSON.parse(m[1]);console.log('manifest OK')"`

Expected: prints `manifest OK`.

- [ ] **Step 3: Commit**

```bash
rtk git add public/vira-lata-ds.html && rtk git commit -m "DS readability: add #ds-manifest agent table of contents"
```

---

## Task 3: Fix the broken `--metal-place*` tokens (intentional visual fix)

**Files:**
- Modify: `public/vira-lata-ds.html:55-58`

**Context:** Lines 56–58 currently self-reference (`--metal-place: var(--metal-place)` etc.), so consumers (e.g. the "METAL PLACE" card title at ~5608, presence toggle at 1389/1482, `--metal-place-dim` at 5609, `--metal-place-bg` in the gradient at 1482/5599) render with the wrong inherited color. The fix derives real values from the existing `--metal-place-bright: #f3c26a` (amber) and the yellow glow already used nearby (`rgba(253,224,71,…)`).

- [ ] **Step 1: Replace lines 55–58**

Find:

```css
    /* ---- location indicators ---- */
    --metal-place-bright: #f3c26a;             /* Metal Place location highlight */
    --metal-place:  var(--metal-place);    /* bright location indicator */
    --metal-place-dim: var(--metal-place-dim); /* muted location text */
    --metal-place-bg: var(--metal-place-bg);  /* very dim background tint */
```

Replace with:

```css
    /* ---- location indicators ---- */
    --metal-place-bright: #f3c26a;             /* Metal Place location highlight */
    --metal-place:  #f3c26a;                   /* bright location indicator */
    --metal-place-dim: rgba(243,194,106,0.6);  /* muted location text */
    --metal-place-bg: rgba(243,194,106,0.08);  /* very dim background tint */
```

- [ ] **Step 2: Verify the Metal Place elements now render amber**

Render and inspect: (a) presence toggle "Metal Place" button (`#components`), (b) the "METAL PLACE" live card in `#duck` (~5599–5623), (c) the `#layouts` mini presence toggle (~4374). The title text, dot, and `dim` subtext should now be amber (`#f3c26a` / 60% amber), and the card background gradient mid-stop should be a faint amber tint. Confirm these match the intended amber state (this is the one allowed visual change).

- [ ] **Step 3: Commit**

```bash
rtk git add public/vira-lata-ds.html && rtk git commit -m "DS readability: fix broken self-referential --metal-place* tokens"
```

---

## Task 4: Create the utility/shared-class layer (additive — no body edits yet)

**Files:**
- Modify: `public/vira-lata-ds.html` (the `<style>` block in `<head>`)

**Goal:** Add the shared classes the extraction tasks will use, *before* touching any body markup, so this task alone produces zero visual change (unused classes don't affect render).

- [ ] **Step 1: Add a `UTILITIES` banner + utility classes to the `<style>` block**

Add near the end of the `<style>` block (before `</style>`):

```css
  /* ============================================================
     UTILITIES (added for inline-style extraction — Phase: DS readability)
     ============================================================ */
  /* margin-top scale */
  .mt-1{margin-top:var(--s-1)} .mt-2{margin-top:var(--s-2)} .mt-3{margin-top:var(--s-3)}
  .mt-4{margin-top:var(--s-4)} .mt-5{margin-top:var(--s-5)} .mt-6{margin-top:var(--s-6)}
  .mt-8{margin-top:var(--s-8)} .mt-10{margin-top:var(--s-10)} .mt-12{margin-top:var(--s-12)}
  /* text color / size helpers */
  .text-muted{color:var(--text-muted)} .text-faint{color:var(--text-faint)} .text-base{color:var(--text)}
  .mono-11{font-family:var(--font-mono);font-size:11px;color:var(--text-muted);font-weight:400;text-transform:none;letter-spacing:0}
  /* width caps */
  .max-38ch{max-width:38ch} .max-52ch{max-width:52ch} .max-70ch{max-width:70ch}

  /* ---- shared design-system table (replaces per-cell inline styles) ---- */
  .ds-table{width:100%;border-collapse:collapse;margin-top:var(--s-4);font-family:var(--font-mono);font-size:13px;border:1px solid var(--border)}
  .ds-table thead tr{background:var(--bg-surface);border-bottom:1px solid var(--border)}
  .ds-table th{padding:var(--s-3) var(--s-4);text-align:left;color:var(--text-muted);font-weight:500;text-transform:uppercase;letter-spacing:0.06em;font-size:11px}
  .ds-table td{padding:var(--s-3) var(--s-4);color:var(--text-muted)}
  .ds-table tbody tr{border-bottom:1px solid var(--border)}
  .ds-table tbody tr:last-child{border-bottom:0}
  .ds-table td.ds-table-key{color:var(--text)}
  .ds-table code{color:var(--text-faint)}
  .ds-swatch-cell{display:inline-block;width:16px;height:16px;border-radius:2px;margin-right:8px;vertical-align:middle}
  /* subhead inline modifiers seen in body */
  .subhead--tight{border-bottom:0;padding-bottom:0;margin-top:var(--s-5);font-size:11px}
```

> Note: these are the high-frequency patterns confirmed in the file (the §01 token tables at 2246–2305, repeated `margin-top:var(--s-8)` subheads, `mono-11` inline font blocks at 3305/3421/etc., `max-width` caps in the masthead). Extraction tasks add more classes as they encounter section-specific patterns.

- [ ] **Step 2: Verify zero visual change**

Render the full page; compare against Task 1 baselines for 2–3 sections. Because no body markup changed, render must be identical. Confirm the page still loads standalone.

- [ ] **Step 3: Commit**

```bash
rtk git add public/vira-lata-ds.html && rtk git commit -m "DS readability: add utility + shared table classes (no body change)"
```

---

## Task 5: Rebuild the navigation (ordered, labelled, mobile-collapsible)

**Files:**
- Modify: `public/vira-lata-ds.html:2166-2180` (the `<nav class="sidenav">`)
- Modify: `public/vira-lata-ds.html` `<style>` block (sidenav CSS — current rule near line 1886 `position:fixed`)

- [ ] **Step 1: Replace the `<nav class="sidenav">` markup**

Replace the current nav (lines 2166–2180) with:

```html
<button class="sidenav-toggle" aria-label="Toggle navigation" aria-expanded="false" aria-controls="ds-sidenav">☰ Sections</button>
<nav class="sidenav" id="ds-sidenav">
  <a href="#color">01 Color</a>
  <a href="#type">02 Type</a>
  <a href="#space">03 Space</a>
  <a href="#components">04 Components</a>
  <a href="#layouts">05 Layouts</a>
  <a href="#icons">06 Icons</a>
  <a href="#motion">07 Motion</a>
  <a href="#additional">08 Additional</a>
  <a href="#empty-states">10 Empty &amp; Error</a>
  <a href="#duck">11 Duck 🦆</a>
  <a href="#governance">12 Governance</a>
  <a href="#minimap">13 Minimap</a>
  <a href="#changelog">Changelog</a>
</nav>
```

(Note the corrected order: 12 Governance now before 13 Minimap; "Log" → "Changelog"; "10 Empty" → "10 Empty & Error".)

- [ ] **Step 2: Add mobile-collapsible CSS**

Locate the existing `.sidenav { position: fixed; … }` rule (~line 1886) and add, immediately after the existing sidenav rules:

```css
  /* sidenav toggle — hidden on desktop, shown on mobile */
  .sidenav-toggle{
    display:none;
    position:fixed; top:var(--s-4); left:var(--s-4); z-index:60;
    font-family:var(--font-mono); font-size:12px; letter-spacing:0.08em;
    text-transform:uppercase; color:var(--text); background:var(--bg-elevated);
    border:1px solid var(--border-strong); border-radius:var(--r-1);
    padding:var(--s-2) var(--s-3); cursor:pointer;
  }
  @media (max-width: 900px){
    .sidenav{
      transform:translateX(-110%); transition:transform .2s ease;
      z-index:55; background:var(--bg-surface); border-right:1px solid var(--border);
    }
    .sidenav.open{ transform:translateX(0); }
    .sidenav-toggle{ display:block; }
  }
```

> If the existing `.sidenav` rule lacks the offscreen/visible properties referenced here (e.g. it sets a fixed left position), reconcile so that on desktop (>900px) the nav looks exactly as before, and only ≤900px gets the toggle behavior. Verify against the Task 1 desktop baseline.

- [ ] **Step 3: Add the toggle script**

Add before `</body>` (end of file, before the closing tag):

```html
<script>
  (function(){
    var t=document.querySelector('.sidenav-toggle'), n=document.getElementById('ds-sidenav');
    if(!t||!n) return;
    t.addEventListener('click',function(){
      var open=n.classList.toggle('open');
      t.setAttribute('aria-expanded', open?'true':'false');
    });
    n.addEventListener('click',function(e){ if(e.target.tagName==='A') n.classList.remove('open'); });
  })();
</script>
```

- [ ] **Step 4: Verify desktop unchanged + mobile works**

Desktop (1280px): nav matches Task 1 baseline, every link present and ordered. Click each link → scrolls to the right section. Mobile (390px): toggle button visible, nav hidden by default, tapping toggle slides it in, tapping a link closes it.

- [ ] **Step 5: Commit**

```bash
rtk git add public/vira-lata-ds.html && rtk git commit -m "DS readability: rebuild nav (ordered, labelled, mobile-collapsible)"
```

---

## Task 6: Reorder DOM so §12 Governance precedes §13 Minimap

**Files:**
- Modify: `public/vira-lata-ds.html` (move the `#minimap` section block to after the `#governance`/`#changelog` blocks)

**Context:** Today the document order is `… #duck (11) → #minimap (13) → #governance (12) → #changelog`. Target: `… #duck (11) → #governance (12) → #minimap (13) → #changelog`. Anchors/numbers do not change — only DOM order.

- [ ] **Step 1: Identify the exact block boundaries**

The `#minimap` section starts at `<section class="section" id="minimap">` (~line 5726) and ends at its closing `</section>` (just before `<section class="section" id="governance">` ~line 5830). The `#governance` section runs from ~5830 through the Implementation Checklist + Best Practices, ending before `<section class="section" id="changelog">` (~line 6131).

- [ ] **Step 2: Move the minimap `<section>…</section>` block**

Cut the entire `#minimap` `<section>` block and paste it immediately after the `#governance` section's closing `</section>` and before `<section class="section" id="changelog">`. Resulting order: governance → minimap → changelog.

- [ ] **Step 3: Verify**

Render: scrolling order is now Duck → Governance → Minimap → Changelog. Nav links `#governance` and `#minimap` still jump correctly. Compare both sections against Task 1 baselines — content unchanged, only position.

- [ ] **Step 4: Commit**

```bash
rtk git add public/vira-lata-ds.html && rtk git commit -m "DS readability: reorder DOM so §12 precedes §13"
```

---

## Tasks 7–18: Section-by-section inline-style extraction

Each task below extracts inline styles for one section using the **Extraction Procedure** (top of plan). Same 6 steps every time: (1) inventory inline styles, (2) reuse/create classes, (3) replace inline `style=""` with classes, (4) place new classes in `<style>`, (5) screenshot before/after at desktop+mobile for the section anchor (zero diff), (6) commit. The per-task specifics below are the section anchor, line range, and the dominant patterns to expect.

### Task 7: Extract §01 Color (`#color`)

**Files:** Modify `public/vira-lata-ds.html` (~2210–2320)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Dominant patterns: the two big token **tables** at 2246–2305 (apply `.ds-table` / `.ds-table th` / `.ds-table td` / `.ds-swatch-cell`; semantic cells that are band names use `.ds-table-key`); the `<div class="subhead" style="margin-top:var(--s-8)">` instances → `subhead mt-8`; swatch/chip blocks. Verify `#color` desktop+mobile against baseline; commit: `rtk git add public/vira-lata-ds.html && rtk git commit -m "DS readability: extract inline styles in §01 Color"`.

### Task 8: Extract §02 Type (`#type`)

**Files:** Modify `public/vira-lata-ds.html` (~2325–2374)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Expect type-specimen rows with inline `font-size`/`color`. Create `.type-specimen` / size helpers if repeated; one-offs → utilities. Verify `#type`; commit: `… -m "DS readability: extract inline styles in §02 Type"`.

### Task 9: Extract §03 Spacing & Radius (`#space`)

**Files:** Modify `public/vira-lata-ds.html` (~2375–2408)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Expect spacing/radius demo boxes with inline `width`/`height`/`background`. Create `.space-demo` / `.radius-demo` classes for repeated boxes. Verify `#space`; commit: `… -m "DS readability: extract inline styles in §03 Spacing & Radius"`.

### Task 10: Extract §04 Components (`#components`) — LARGEST

**Files:** Modify `public/vira-lata-ds.html` (~2409–4349)

- [ ] **Step 1–6:** Apply the Extraction Procedure. This is the biggest section (~1900 lines, ~30 component subheads). Work subhead-by-subhead within it and screenshot-verify after each cluster to keep diffs small. Recurring inline patterns: `<span style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#888;font-weight:400;text-transform:none;letter-spacing:0">…</span>` in subheads (3305, 3421, 3505, 3518, 3707, 3771, 3824, 3849, 3922, 3999, 4128, 4172, 4227) → replace with `<span class="mono-11">`; `style="color:var(--metal-place)"` dots/labels → keep the var but move to a `.loc-amber` class; assorted one-off paddings/margins → utilities. Verify `#components` desktop+mobile against baseline; commit: `… -m "DS readability: extract inline styles in §04 Components"`.

### Task 11: Extract §05 Page layouts (`#layouts`)

**Files:** Modify `public/vira-lata-ds.html` (~4350–4782)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Expect full-page mock compositions with many inline layout styles (grids, the mini presence toggle at ~4374 with `style="font-size:11px;padding:7px 4px"`). Create `.layout-mock` / phone-frame classes for repeated frames; verify the four mocks (Right Now, Schedule, My Picks, Popular). Verify `#layouts`; commit: `… -m "DS readability: extract inline styles in §05 Page layouts"`.

### Task 12: Extract §06 Iconography (`#icons`)

**Files:** Modify `public/vira-lata-ds.html` (~4783–4818)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Expect icon grid cells with inline sizing. Create `.icon-cell` if repeated. Verify `#icons`; commit: `… -m "DS readability: extract inline styles in §06 Iconography"`.

### Task 13: Extract §07 Motion (`#motion`)

**Files:** Modify `public/vira-lata-ds.html` (~4819–4936)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Expect motion demo tiles with inline styles; keep any `@keyframes` untouched (they live in `<style>` already). Verify `#motion` (let animations settle before screenshotting); commit: `… -m "DS readability: extract inline styles in §07 Motion"`.

### Task 14: Extract §08 Additional Components (`#additional`)

**Files:** Modify `public/vira-lata-ds.html` (~4937–5261)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Subheads use `<code>` paths (already clean); expect inline styles in the SyncToast / UpcomingBandCard / BandFilters / ArrivalMap demos. Verify `#additional`; commit: `… -m "DS readability: extract inline styles in §08 Additional Components"`.

### Task 15: Extract §10 Empty & Error States (`#empty-states`)

**Files:** Modify `public/vira-lata-ds.html` (~5262–5378)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Expect centered empty-state demo blocks with inline `text-align`/`color`. Create `.empty-demo` if repeated. Verify `#empty-states`; commit: `… -m "DS readability: extract inline styles in §10 Empty & Error States"`.

### Task 16: Extract §11 The Duck (`#duck`)

**Files:** Modify `public/vira-lata-ds.html` (~5379–5725)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Contains the Monument live-card demos with large inline `style="background:linear-gradient(…),…;border:…;border-radius:var(--r-2);…grid-template-columns:6px 1fr"` (e.g. ~5599) and `--metal-place` usages (5605/5608/5609/5623). Move repeated card shells to `.live-card` / `.live-card--metal` classes (preserving the crew-state gradient exception exactly). Verify `#duck`; commit: `… -m "DS readability: extract inline styles in §11 The Duck"`.

### Task 17: Extract §12 Governance (`#governance`)

**Files:** Modify `public/vira-lata-ds.html` (now positioned before minimap after Task 6)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Expect audit tables (reuse `.ds-table`), score blocks, checklist lists with inline styles. Verify `#governance`; commit: `… -m "DS readability: extract inline styles in §12 Governance"`.

### Task 18: Extract §13 Minimap (`#minimap`)

**Files:** Modify `public/vira-lata-ds.html` (now positioned after governance)

- [ ] **Step 1–6:** Apply the Extraction Procedure. Expect minimap zone demo + avatar-dot examples with inline positioning. Create `.minimap-demo` / `.minimap-dot` if repeated. Verify `#minimap`; commit: `… -m "DS readability: extract inline styles in §13 Minimap"`.

> After Task 18, also sweep the **masthead** (~2186–2205) and any remaining inline styles outside numbered sections (e.g. `.lede` inline `margin-top`/`max-width`/`color` at 2191, spec block). Apply utilities (`mt-3`, `text-muted`, `max-52ch`). Verify masthead against baseline; fold into the Task 18 commit or a small extra commit `… -m "DS readability: extract masthead inline styles"`.

---

## Task 19: Governance note, CLAUDE.md pointer, changelog, final verification

**Files:**
- Modify: `public/vira-lata-ds.html` (§12 Governance — Best Practices / Implementation Checklist; and the in-file Changelog section)
- Modify: `CLAUDE.md`
- Modify: `docs/ai-wiki/changelog.md`

- [ ] **Step 1: Add the manifest sync rule to §12 Governance**

In the Best Practices (or Implementation Checklist) list inside `#governance`, add this list item:

```html
<li>When you add, rename, or remove a section, token, or component, update the <code>#ds-manifest</code> JSON block at the top of this file in the same edit. Never renumber existing sections or change anchors — they are referenced across docs and source comments.</li>
```

- [ ] **Step 2: Add the in-file changelog entry**

In the `#changelog` section, add a new dated entry at the top of the revision list:

```html
<li><b>2026-06-01</b> — Readability pass: added <code>#ds-manifest</code> agent table of contents; extracted all inline styles into reusable classes; rebuilt nav (ordered + mobile-collapsible); reordered DOM so §12 precedes §13; fixed broken <code>--metal-place*</code> tokens. No intentional visual change except the corrected Metal Place amber.</li>
```

- [ ] **Step 3: Add the CLAUDE.md pointer**

In CLAUDE.md, find the "After every meaningful change" subsection that mentions `public/vira-lata-ds.html` as the living spec. Add this sentence to the bullet describing the design system file:

> Agents: read the `#ds-manifest` JSON block at the top of `public/vira-lata-ds.html` first — it indexes every section (anchor + purpose), token (by category), and component (→ section), so you can jump without scanning the whole file. Keep the manifest in sync on any section/token/component change.

- [ ] **Step 4: Add a wiki changelog entry**

Append to `docs/ai-wiki/changelog.md`:

```markdown
## 2026-06-01

### Changed
- `public/vira-lata-ds.html` — readability pass: added `#ds-manifest` agent table of contents (sections + token index + component index); extracted all inline styles into reusable classes; rebuilt nav (ordered, labelled, mobile-collapsible); reordered DOM so §12 Governance precedes §13 Minimap (anchors/numbers unchanged); fixed broken self-referential `--metal-place*` tokens.
- `CLAUDE.md` — design-system rule now points agents to read `#ds-manifest` first.

### Architectural Notes
- The DS file stays a single standalone HTML (no split, no build step). `#ds-manifest` is the agent navigation layer; the rendered page is the human layer. Both live in one source of truth; a governance checklist item enforces manifest sync.
```

- [ ] **Step 5: Full-page regression verification**

- Re-screenshot all 12 sections at desktop (1280) + mobile (390); diff against Task 1 baselines. Expected: **identical** everywhere except the Metal Place elements (intended amber from Task 3).
- Confirm `#ds-manifest` is invisible and still valid JSON (rerun the Task 2 node check).
- Confirm the page opens standalone via `file://` with no console errors and no broken references.
- Grep sanity — no inline styles left in the body:

`rtk git grep -n 'style="' -- public/vira-lata-ds.html` → expect only acceptable dynamic cases if any were intentionally kept; ideally zero in section bodies.

- [ ] **Step 6: Commit**

```bash
rtk git add public/vira-lata-ds.html CLAUDE.md docs/ai-wiki/changelog.md && rtk git commit -m "DS readability: governance sync rule, CLAUDE.md manifest pointer, changelog"
```

> **Commit convention note:** This plan commits per task for rollback safety during a risky refactor. CLAUDE.md prefers one commit per phase — if desired, squash Tasks 2–19 into a single commit before merging. If this work lands on `main`, follow the pre-commit checklist (`rtk npm run build`, `rtk npm test`) and the versioning rule.

---

## Self-Review

**Spec coverage:**
- One standalone HTML, no split → honored (only `public/vira-lata-ds.html`, plus CLAUDE.md/wiki docs). ✓
- Thorough inline-style extraction, pixel-identical → Tasks 4 + 7–18 with per-section screenshot gates + Task 19 full diff. ✓
- `#ds-manifest` medium depth (sections + tokens + components) → Task 2. ✓
- Nav fixed + mobile collapsible, numbers/anchors stable, §12 before §13, retired §09 documented → Tasks 5, 6 + manifest entry. ✓
- CLAUDE.md pointer → Task 19 Step 3. ✓
- Broken `--metal-place*` tokens fixed → Task 3. ✓
- Verification strategy → Tasks 1, per-section, 19. ✓

**Placeholder scan:** Manifest, nav, token fix, governance/changelog/CLAUDE.md text are all fully specified. The per-section extraction tasks intentionally describe the deterministic procedure + concrete dominant patterns + exact line ranges rather than pre-writing ~2000 lines of derived CSS (the classes are mechanically derived from existing inline values; the shared classes are fully given in Task 4). This is the appropriate granularity for a mechanical extraction with a pixel-identical gate.

**Type/name consistency:** Class names used across tasks match Task 4 definitions (`.ds-table`, `.ds-table th/td`, `.ds-swatch-cell`, `.ds-table-key`, `.mono-11`, `.mt-*`, `.max-*ch`, `.subhead--tight`). Anchor ids and section numbers match the manifest and nav. Toggle ids (`#ds-sidenav`, `.sidenav-toggle`, `.open`) are consistent between markup (Step 1), CSS (Step 2), and script (Step 3) in Task 5.
