---
description: Phase tracking, changelog format, versioning and pre-commit checks
paths:
  - "PHASES.md"
  - "FUTURE_IDEAS.md"
  - "docs/ai-wiki/changelog.md"
  - "docs/ai-wiki/phases-history.md"
  - "src/version.ts"
---

# Phases, changelog, versioning

## Phase rules
- Current phase and acceptance criteria: `PHASES.md`. Completed history: `docs/ai-wiki/phases-history.md`. Ideas: `FUTURE_IDEAS.md`.
- When a phase completes: append to `phases-history.md`, remove the completed content from `PHASES.md` (leave the next spec or `## No active phased work`), add a changelog entry, one commit per phase. The `phase-closer` agent runs this.

## Changelog format
```markdown
## YYYY-MM-DD

### Added
### Changed
### Architectural Notes
```

## Pre-commit on `main`
1. `rtk npm run build` must pass.
2. `rtk npm test` must pass.
Stage specific files (`git add <file>...`), not `git add .`. Commit messages: phase number + key deliverables in 1-2 sentences.

## Versioning (main only)
- Single source of truth: `src/version.ts` (`VERSION = '1.5.N'`).
- Each commit pushed to `main` increments the patch number. Tags (`v1.5.N`) only when the user asks for a minor/major tag. Dev branches are never versioned.
