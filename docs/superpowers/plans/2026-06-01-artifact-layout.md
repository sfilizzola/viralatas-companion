# Artifact Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify local scratch artifacts under gitignored `docs/superpowers/` and remove exploration HTML from tracked paths.

**Architecture:** Skill-aligned tree (`specs/`, `plans/`, `prototypes/<feature-slug>/`); committed wiki + DS after ship. One-time migration of scattered files; CLAUDE.md as enforcement layer.

**Tech Stack:** Git, markdown, standalone HTML prototypes with relative `public/` asset paths.

**Spec:** `docs/superpowers/specs/2026-06-01-artifact-layout-design.md`

---

### Task 1: Create prototype directories

- [x] `mkdir -p docs/superpowers/prototypes/{upcoming-band-card,flyer-grit,servants-of-metal-card,my-programacao}`

### Task 2: Migrate HTML and assets

- [x] Move root `_upcoming-band-card-*.html` → `prototypes/upcoming-band-card/`
- [x] Move `public/flyer-grit-*.html` → `prototypes/flyer-grit/`
- [x] Move `docs/design/servants-of-metal-card-variants.html` → `prototypes/servants-of-metal-card/`
- [x] Move `docs/wireframes/my-programacao-direction-a.*` → `prototypes/my-programacao/`
- [x] Remove tracked duplicate `docs/design/2026-06-01-ds-code-sync-design.md`
- [x] Remove empty `docs/design/` and `docs/wireframes/`

### Task 3: Fix prototype asset paths

- [x] Replace `/fonts/` with `../../../../public/fonts/` in `prototypes/flyer-grit/*.html`

### Task 4: Update CLAUDE.md

- [x] Add § Artifact layout (local scratch vs committed truth)
- [x] Update project structure comment for `docs/superpowers/`
- [x] Update UI pipeline line for huashu → `prototypes/<feature-slug>/`

### Task 5: Update wiki changelog

- [x] Document migration and architectural note in `docs/ai-wiki/changelog.md`

### Task 6: Verify success criteria

- [x] No exploration HTML in root, `docs/design/`, `docs/wireframes/`, or non-DS `public/` HTML
- [x] Prototypes exist under `docs/superpowers/prototypes/`
