# Artifact Layout — Local Scratch vs Committed Truth

**Status:** Approved  
**Date:** 2026-06-01  
**Scope:** Project folder hygiene — unify where skills write specs, plans, and HTML prototypes.

---

## Problem

Exploratory artifacts are scattered across the repo:

| Location | Examples | Issue |
|----------|----------|-------|
| Repo root | `_upcoming-band-card-*.html` | Ad-hoc scratch in tracked tree |
| `public/` | `flyer-grit-prototype.html`, `flyer-grit-cards.html` | Prototypes mixed with shippable assets |
| `docs/design/` | spec duplicate + `servants-of-metal-card-variants.html` | Overlaps gitignored `docs/superpowers/` |
| `docs/wireframes/` | `my-programacao-direction-a.html` + PNG | Third HTML location |
| `_temp/design-demos/` | huashu-design default | Second gitignored scratch zone |
| `docs/superpowers/` | specs + plans (gitignored) | Correct intent, incomplete (no prototypes/) |

Skills point at different paths (brainstorming → `specs/`, writing-plans → `plans/`, huashu-design → `_temp/`). Wiki and `FUTURE_IDEAS.md` link to `docs/superpowers/specs/` as if committed, but the folder is gitignored.

---

## Decision Summary

1. **Local-only scratch** — specs, plans, and HTML prototypes stay in gitignored `docs/superpowers/`. Not committed.
2. **Committed truth after ship** — `docs/ai-wiki/` and `public/vira-lata-ds.html` record implemented decisions and UI.
3. **Single prototype tree** — all exploratory HTML under `docs/superpowers/prototypes/<feature-slug>/`.
4. **`public/` is shippable-only** — DS, badges, fonts, maps, manifest JSON. No exploration HTML.

---

## Target Layout

```
docs/superpowers/              # gitignored — entire tree local scratch
├── specs/                     # brainstorming output
│   └── YYYY-MM-DD-<topic>-design.md
├── plans/                     # writing-plans output
│   └── YYYY-MM-DD-<feature>.md
└── prototypes/                # huashu-design, wireframes, variant HTML
    └── <feature-slug>/
        ├── index.html         # primary demo (or descriptive name)
        ├── variants.html      # optional
        └── preview.png        # optional screenshot
```

**Feature slug:** kebab-case, stable name (e.g. `upcoming-band-card`, `flyer-grit`, `my-programacao`). Use the same slug across `specs/`, `plans/`, and `prototypes/` when they belong to one effort.

### What stays committed

| Path | Role |
|------|------|
| `docs/ai-wiki/` | Architecture, flows, decisions — post-ship institutional memory |
| `public/vira-lata-ds.html` | Living design system — post-ship UI truth |
| `public/badges/`, `public/fonts/`, etc. | Shippable static assets |
| `CLAUDE.md` | Agent routing rules (including scratch paths) |
| `PHASES.md`, `FUTURE_IDEAS.md` | Phase tracking (link wiki pages, not local specs) |

### What is deprecated

| Path | Action |
|------|--------|
| `_temp/design-demos/` | Stop using; prefer `prototypes/` |
| Repo root `_*.html` | Move to `prototypes/` or delete after ship |
| `docs/design/` | Migrate contents; remove directory from git |
| `docs/wireframes/` | Migrate contents; remove directory from git |
| `public/*-prototype*.html`, `public/flyer-grit-*.html` | Move to `prototypes/` |

---

## Lifecycle

```
Explore (local)                    Ship (committed)
─────────────────                  ─────────────────
specs/     ──design approved──┐
plans/     ──plan written─────┼──► implement in src/
prototypes/ ──variant locked──┘         │
                                        ▼
                              ai-wiki/ + vira-lata-ds.html
```

**After ship:**

- Update relevant wiki pages and `docs/ai-wiki/changelog.md`.
- Update `public/vira-lata-ds.html` for any UI change.
- Local scratch may be kept for reference or deleted — never required in git.

**Wiki link policy:** Committed docs must not depend on local spec paths for essential understanding. Prefer wiki page links. Where historical context mentions a pre-ship spec, label it *local pre-ship spec* (`docs/superpowers/specs/…`) — optional on developer machine only.

---

## Agent / Skill Routing

| Skill or task | Write to |
|---------------|----------|
| `brainstorming` | `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md` |
| `writing-plans` | `docs/superpowers/plans/YYYY-MM-DD-<feature>.md` |
| `huashu-design`, wireframes | `docs/superpowers/prototypes/<feature-slug>/` |
| `frontend-design` (locked variant) | `src/` + `public/vira-lata-ds.html` |
| `prototype` (throwaway code) | Adjacent to target module in `src/` with clear `Prototype` naming — not the HTML tree |
| `wiki-curator` | `docs/ai-wiki/` only |

### `public/` rule

Agents must not create new HTML exploration files under `public/`. Exception: updates to the canonical `public/vira-lata-ds.html` design system file.

### Font / asset access in prototypes

Prototype HTML lives outside `public/` but may reference shippable assets via relative paths, e.g.:

```html
<link rel="stylesheet" href="../../../public/fonts/..." />
```

Alternatively, a Vite dev alias may be added later (`/@prototypes/` → `docs/superpowers/prototypes/`). Not required for initial cleanup.

---

## One-Time Migration

Move existing scattered files into `docs/superpowers/prototypes/`:

| Current path | Target |
|--------------|--------|
| `_upcoming-band-card-v2.html` | `prototypes/upcoming-band-card/v2.html` |
| `_upcoming-band-card-variants.html` | `prototypes/upcoming-band-card/variants.html` |
| `public/flyer-grit-prototype.html` | `prototypes/flyer-grit/prototype.html` |
| `public/flyer-grit-cards.html` | `prototypes/flyer-grit/cards.html` |
| `public/flyer-grit-weak-button.html` | `prototypes/flyer-grit/weak-button.html` |
| `docs/design/servants-of-metal-card-variants.html` | `prototypes/servants-of-metal-card/variants.html` |
| `docs/wireframes/my-programacao-direction-a.html` | `prototypes/my-programacao/direction-a.html` |
| `docs/wireframes/my-programacao-direction-a-preview.png` | `prototypes/my-programacao/direction-a-preview.png` |
| `docs/design/2026-06-01-ds-code-sync-design.md` | Already in `specs/` locally — remove tracked duplicate |

Remove empty `docs/design/` and `docs/wireframes/` from git after migration.

Update broken relative asset paths in moved HTML (fonts, images) to point at `public/`.

---

## CLAUDE.md Changes (implementation)

Add an **Artifact layout** subsection under project structure or agent navigation:

- Summarize the lifecycle table above.
- Replace huashu `_temp/design-demos/` reference with `docs/superpowers/prototypes/<feature-slug>/`.
- State `public/` shippable-only rule.
- Note `docs/superpowers/` is gitignored and not committed.

Optional: trim `FUTURE_IDEAS.md` and wiki pages that hard-link local spec paths — replace with wiki-only references where the wiki page already exists.

---

## `.gitignore`

No change required — `docs/superpowers/` and `_temp/` already gitignored. After migration, `_temp/` may remain gitignored but unused.

---

## Out of Scope

- Committing specs or plans to git.
- Automated index generation (`docs/superpowers/_index.md`) — optional follow-up.
- Vite alias for prototype serving — optional follow-up.
- Changing global skill files outside this repo (project rules in `CLAUDE.md` are the enforcement layer).

---

## Success Criteria

1. Zero exploration HTML in repo root, `docs/design/`, `docs/wireframes/`, or non-DS `public/` HTML.
2. All new specs, plans, and HTML prototypes land under `docs/superpowers/{specs,plans,prototypes}/`.
3. `CLAUDE.md` documents the routing so every agent session follows the same paths.
4. Wiki and DS remain the only committed sources for shipped UI and architecture decisions.
