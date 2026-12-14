---
description: 
alwaysApply: true
---

# CLAUDE.md — Viralatas Metaleiros 🤘

Always-on rules for every agent and session. Deeper material is loaded on demand: **AI Wiki** (`docs/ai-wiki/`), **path-scoped rules** (`.claude/rules/`), **context files** (`.claude/context/`), **subagents** (`.claude/agents/`). Keep this file short; put detail there.

## What this is

A festival companion PWA for **Viralatas Metaleiros**, a group of metal vira-latas (mostly Brazilian, from all over the world). Multi-festival: each vira-lata joins festivals (Wacken 2027 is the next target, 28–31 Jul 2027) and works inside their **Active Festival**: picks bands, sees who is going where, reads the mural, uses `/now`.
The app must work fully offline after first load (festival signal is terrible). Team lead: `sfilizzola@gmail.com` (godlike role, hard-coded).
Domain language: `CONTEXT.md`. In user-facing copy and localization files say **vira-latas**, not "crew" (internal identifiers may keep `crew`).

## Before any coding task

**Wiki first, code second.**
1. Read `PHASES.md` (current phase + acceptance).
2. Read `docs/ai-wiki/index.md`, then only the pages for your area (`flows/`, `decisions/`, `architecture.md`, `sync-engine.md`, `domain-model.md`, `supabase-schema.md`).
3. Open only the source files those pages point to, then edit.

## After every meaningful change

Update all three: the relevant **wiki pages**, **`docs/ai-wiki/changelog.md`**, and **`public/vira-lata-ds.html`** (+ its `#ds-manifest`) if any UI changed. The `wiki-curator` agent does this.

## Stack

React + Vite PWA, TypeScript, Service Worker + IndexedDB, Supabase (Auth, Postgres, Realtime, Edge Functions on Deno), Claude API only via Edge Functions.

## Offline-first rules — NEVER break

```
UI → IndexedDB
      ↕ sync
   Supabase
```
1. IndexedDB is the primary store; every UI read comes from it. Never invert to `UI → API → cache`.
2. Writes go to IndexedDB immediately, then sync to Supabase when online.
3. The band list and full schedule are cached on first load.
4. Offline picks and announcement posts are queued and flushed on reconnect. Never drop one silently.
5. LLM alert calls need network: queue triggers offline. Cached-only conflict alerts may run offline.
6. Do not: introduce server-dependent UI reads, bypass sync abstractions, couple components to Supabase, duplicate sync logic.

## Critical constraints

- PWA only: no React Native, Capacitor or Expo; no App Store. iOS installs via "Add to Home Screen".
- The Claude API key never touches the client (`grep -r "ANTHROPIC\|sk-" src/` finds nothing).
- No alert spam: cooldowns are enforced in the Edge Function.
- Dark mode is mandatory.
- `handle_new_user()` keeps `coalesce()` for `is_test_user` (details: `.claude/rules/supabase.md`).

## Production database safety

Prod Supabase has **no point-in-time restore**. Never run `npm run seed:bands` (any flags) or `npm run festival:reset` against production without explicit user confirmation in the same turn; do not infer consent. A hook asks for confirmation and local permissions deny these. Safe lineup path: `lineup:check-official` → `seed:bands:sync` (dry run) → `--apply`. Full rules: `.claude/rules/supabase.md`, `.claude/context/production-database.md`.

## Commits and versions

- One commit per phase; stage specific files; push only when asked.
- On `main`: `rtk npm run build` and `rtk npm test` must be green first.
- Version lives in `src/version.ts` only. Rules: `.claude/rules/release-and-phases.md`.

## Skill routing

Infer the skill from the task → announce and ask before loading it (skip if the user typed `/skill` or named it). Routine work (existing patterns, typos, small fixes) needs no skill. Full matrix, handoffs and artifact paths: `.claude/context/skill-routing.md`.

| Trigger | Skill |
|---|---|
| New feature / scope unclear | `brainstorming` |
| Spec or plan needed; edit `PHASES.md` / `FUTURE_IDEAS.md` | `writing-plans` |
| Design exploration, DS update, HTML prototypes | `huashu-design` |
| Locked design → production React | `frontend-design` |
| Execute a plan or phase | `executing-plans` |
| Close phase / branch wrap-up | `finishing-a-development-branch` |
| Bug, failing tests, regression | `diagnose` or `systematic-debugging` |

User-direct only (never auto-suggest): `grill-me`, `grill-with-docs`, `handoff`, `humanize-writing`, `prototype`, `tdd`.
Default comms: `caveman` mode when possible (exceptions in skill-routing.md).

## Subagents (`.claude/agents/`)

| Agent | Use when |
|---|---|
| `wiki-curator` | after meaningful code changes, before phase close |
| `phase-closer` | "close phase N" |
| `migration-validator` | any change under `supabase/migrations/` |
| `edge-function-reviewer` | any change under `supabase/functions/` |
| `badge-author` | "add badge X" or `src/services/badges/` |
| `offline-sync-auditor` | `src/lib/db/**`, `src/components/sync/`, sync engine, repositories |
| `pwa-auditor` | `src/workers/sw.ts`, manifest, caching config |

## Where to find things

- Architecture map and "which file first": `.claude/rules/architecture-map.md`
- Supabase, seeds, prod safety: `.claude/rules/supabase.md`
- Tests and seed commands: `.claude/rules/testing-and-seeds.md`
- Phases, changelog, versioning: `.claude/rules/release-and-phases.md`
- UI, DS, copy: `.claude/rules/ui-and-design-system.md`
- Badges: `.claude/context/badges.md`; alerts: `.claude/context/llm-alerts.md`; decisions: `.claude/context/key-decisions.md`; lineup source: `.claude/context/lineup-official-source.md`
- Shell commands are prefixed with `rtk` (`.claude/context/rtk-reference.md`).
- `README.md` for setup; `FUTURE_IDEAS.md` for the backlog.
