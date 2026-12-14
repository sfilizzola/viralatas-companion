---
description: Database, migrations, edge functions, seeds and production safety
paths:
  - "supabase/**"
  - "src/lib/supabase*.ts"
  - "src/lib/db/**"
---

# Supabase, migrations and production safety

Full DDL, RLS and realtime list: `docs/ai-wiki/supabase-schema.md` (source of truth together with `supabase/migrations/`). Check it instead of trusting counts written elsewhere.

## Production database: no point-in-time restore

Destructive ops on prod are irreversible (deleting `public.bands` CASCADE-wipes all `user_picks`). A `PreToolUse` hook (`.claude/hooks/guard-prod-db.sh`) forces a confirmation, and local permissions deny these. Still, never run without explicit user confirmation in the same turn:

| Command | Effect |
|---------|--------|
| `npm run seed:bands` (any flags) | deletes all bands + all picks |
| `npm run festival:reset` | wipes social state; `--with-bands` also nukes picks |

Do not infer consent from migration failures or phase docs; explain the options and ask. Full rules: `.claude/context/production-database.md`.

Safe defaults:
- Lineup edits: `npm run lineup:check-official`, then `npm run seed:bands:sync` (dry run), then `--apply` (preserves picks on UPDATE).
- `slot_id` bootstrap: `npm run seed:bands:backfill-slot-id -- --apply` (UPDATE only).
- Move picks when a band changes slot: `npm run seed:bands:move -- --from FAS1 --to LOU3 [--apply]`.
- Add a festival: `docs/ai-wiki/add-festival-ops.md`.

## Auth trigger

`handle_new_user()` uses `coalesce()` for `is_test_user`. Do NOT revert to `= 'true'` (caused production signup failures). Contract: `.claude/context/auth-trigger.md`.

## Rules

- Schema changes go in `supabase/migrations/` only. Run the `migration-validator` agent on any change there.
- Edge Functions: test with `supabase functions serve`; run `edge-function-reviewer` on changes. The Claude API key never touches the client (`grep -r "ANTHROPIC\|sk-" src/` must find nothing).
- LLM alert shape and tone: `.claude/context/llm-alerts.md`. Alert cooldowns are enforced in the Edge Function, not the client.
- Never commit secrets (`.env.local` is gitignored).
