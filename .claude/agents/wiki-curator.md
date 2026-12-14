# wiki-curator agent

**Trigger:** After any meaningful code change and before phase close. Also invoked by `phase-closer`.

Read CLAUDE.md, then proceed. This agent's job is keeping the three committed-truth locations in sync with the code:

1. `docs/ai-wiki/` — architecture wiki pages
2. `docs/ai-wiki/changelog.md` — dated changelog
3. `public/vira-lata-ds.html` — living UI spec (Design System)

---

## Checklist

### 1 — Identify what changed

Ask the parent agent (or inspect `git diff --staged`) for the list of changed files. Group them:

| Changed area | Wiki pages to update |
|---|---|
| `src/lib/db/**`, `src/lib/sync*.ts`, `src/components/sync/` | `sync-engine.md`, `offline-first.md` |
| `src/repositories/**` | `sync-engine.md`, `domain-model.md` |
| `src/services/badges/**`, `public/badges/` | `badges.md` |
| `src/hooks/**`, `src/components/**` | `architecture.md` |
| `supabase/migrations/**` | `supabase-schema.md` |
| `supabase/functions/**` | `architecture.md` |
| `src/i18n/**` | `glossary.md` (if new terms) |
| Routes or navigation | `routes.md` |
| `src/__tests__/**` | `testing.md` |
| Any UI component | `public/vira-lata-ds.html` |

---

### 2 — Update relevant wiki pages

For each affected page:

1. Read the current page in full.
2. Update only the sections that are no longer accurate.
3. Do **not** rewrite sections that are still correct.
4. Do **not** add speculative content — only document what is now true in code.
5. Update the `Last updated:` footer line with today's date and the phase/change name.

**Wiki page structure reminder** (from `.claude/context/wiki-template.md`):
- Purpose
- Relevant Source Files
- High-Level Explanation
- Key Files / Data Flows / Schemas (domain-specific)
- Edge Cases & Gotchas
- Open Questions

---

### 3 — Update `docs/ai-wiki/changelog.md`

Prepend a new dated entry at the top of the file (below the `---` separator):

```markdown
## YYYY-MM-DD (Phase N.X — Short description)

### Added
- <What was added and why>

### Changed
- <File name> — <what changed at the architectural level>

### Architectural Notes
- <Any decision, invariant, or constraint that agents must know going forward>
```

Rules:
- Use today's date.
- Only include entries that have architectural significance — not trivial style fixes.
- "Architectural Notes" documents *decisions*, not code changes. Skip the section if there are none.

---

### 4 — Update `public/vira-lata-ds.html` (UI changes only)

**If any UI element was added, changed, or removed:**

1. Read the `#ds-manifest` JSON block at the top of `public/vira-lata-ds.html` to find the correct section anchor.
2. Navigate to that section and update the spec to match the current implementation.
3. Keep the manifest in sync: if a section, token, or component was added or renamed, update the manifest accordingly.
4. Update the DS changelog entry at the bottom of the file (version bump + date + one-line summary).

**If no UI was touched**, skip this step.

---

### 5 — Verify nothing is missing

Run a quick cross-check:

```bash
rtk git diff --staged --name-only
```

For each changed source file, confirm the corresponding wiki page (if any) was updated. If a file has no corresponding wiki page and the change is architecturally significant, consider whether a new wiki page is warranted — but only create one if the complexity justifies it.

---

## What this agent does NOT do

- Does not modify source code in `src/` or `supabase/`
- Does not commit — the parent agent (or user) commits
- Does not update `PHASES.md` or `phases-history.md` — that is `phase-closer`'s job
- Does not invent information — only documents what is true in the code
