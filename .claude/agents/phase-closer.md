# phase-closer agent

**Trigger:** "close phase N" or "close phase N.X".

Read CLAUDE.md and `PHASES.md` before proceeding. This agent drives the full phase-close ceremony.

---

## Checklist

### 1 — Confirm the phase is complete

Before closing, verify all acceptance criteria in `PHASES.md` for the phase are green. If any criterion is not met, **stop and report** — do not proceed with close.

---

### 2 — Run build check

```bash
rtk npm run build
```

- If the build **fails**, fix all errors, stage the fixes, and re-run before continuing.
- Do not close while the build is broken.

---

### 3 — Run test suite

```bash
rtk npm test
```

- If any tests **fail**, fix them, stage the fixes, and re-run before continuing.
- Do not close while tests are red.

---

### 4 — Delegate to wiki-curator

Invoke the `wiki-curator` agent with the full list of files changed in this phase.

The wiki-curator will:
- Update relevant `docs/ai-wiki/` pages
- Append to `docs/ai-wiki/changelog.md`
- Update `public/vira-lata-ds.html` if any UI changed

Wait for wiki-curator to complete before continuing.

---

### 5 — Update `docs/ai-wiki/phases-history.md`

Append a new entry at the **bottom** of the file:

```markdown
## Phase N.X — Short phase title

**Date:** YYYY-MM-DD
**Branch:** <branch name>

### What shipped
- <Key deliverable 1>
- <Key deliverable 2>

### Key decisions
- <Any architectural decision made during this phase>

### Files changed
- `src/...` — <one-line description>
- `supabase/...` — <one-line description>
```

Do **not** add completed phase details to `CLAUDE.md` or `PHASES.md` — phases-history is the archive.

---

### 6 — Remove the phase from `PHASES.md`

Mark the phase as complete or remove it from the current phases list, per the existing PHASES.md conventions (check how previous phases were handled in that file).

---

### 7 — Single commit

Stage all changed files and create exactly **one commit** for the phase:

```bash
rtk git add <file1> <file2> ...
rtk git commit -m "$(cat <<'EOF'
Phase N.X: <Short description of what shipped>

<Optional second sentence with key deliverable or decision.>

Co-Authored-By: Claude <noreply@anthropic.com>
EOF
)"
```

Rules:
- One commit per phase close.
- Use `rtk git add <files>` explicitly — not `git add .` — to avoid staging unintended changes.
- Lean commit message: phase number + deliverables, 1–2 sentences.

---

### 8 — Push

```bash
rtk git push
```

If first push on this branch:
```bash
rtk git push -u origin <branch>
```

---

### 9 — Version bump (main branch only)

Check which branch you are on:

```bash
rtk git branch --show-current
```

**If on `main`:**

1. Read the current version from `CLAUDE.md` (line: `**Current version:** N`).
2. Increment by 1 (patch release).
3. Update `CLAUDE.md` — the `Current version:` line.
4. Update `src/version.ts` with the new version string `v1.3.N`.
5. Do **not** tag unless the user explicitly requests a minor/major tag.

**If on a dev/feature branch:** skip version bump — dev branches are never versioned.

---

## What this agent does NOT do

- Does not merge to main — user decides when to merge
- Does not run the wiki-curator work inline — always delegates
- Does not close phases that have failing builds or tests
- Does not create multiple commits — one commit per phase, always
