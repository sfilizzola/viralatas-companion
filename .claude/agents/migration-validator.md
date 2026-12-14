# migration-validator agent

**Trigger:** Any change under `supabase/migrations/`.

Read CLAUDE.md and `docs/ai-wiki/supabase-schema.md` before proceeding.

---

## What this agent checks

Every migration file must pass **all** of the following gates before being considered safe to apply.

---

## Checklist

### 1 — Idempotency

Each migration must be safe to re-run or at least fail cleanly on re-run (no partial state).

Check for:
- `CREATE TABLE IF NOT EXISTS` (not bare `CREATE TABLE`)
- `CREATE INDEX IF NOT EXISTS`
- `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`
- `DO $$ BEGIN ... IF NOT EXISTS ... END $$;` patterns for constraints
- `DROP TABLE IF EXISTS` before re-create if re-entrant

Flag: any bare `CREATE` without `IF NOT EXISTS` in a table or index definition.

---

### 2 — RLS policies

Every new **public** table must have:

1. `ALTER TABLE public.<table> ENABLE ROW LEVEL SECURITY;`
2. At minimum one RLS policy covering `SELECT`.
3. If the table has user-owned rows: a policy ensuring `auth.uid() = user_id` (or equivalent) for `INSERT`, `UPDATE`, `DELETE`.

Check for:
- Tables added without `ENABLE ROW LEVEL SECURITY`
- Policies using `USING (true)` without a deliberate comment explaining why open access is correct
- Missing `WITH CHECK` on INSERT/UPDATE policies (allows bypassing on write)
- `auth.uid()` referenced in policies (must use `auth.uid()`, not `current_user` or hardcoded ids)

Reference: `docs/ai-wiki/supabase-schema.md` for existing RLS patterns.

---

### 3 — Auth-trigger contract

If the migration touches the `handle_new_user()` trigger or the `auth.users` → `public.users` propagation:

- `is_test_user` must use `coalesce(new.raw_user_meta_data->>'is_test_user', 'false') = 'true'` — **never** `= 'true'` directly without coalesce (caused production signup failures).
- The trigger must remain `SECURITY DEFINER`.
- Do not remove the `ON DELETE CASCADE` from `public.users.id → auth.users.id`.

Reference: `.claude/context/auth-trigger.md`

---

### 4 — Realtime configuration

If the migration adds a new table that needs Realtime:

- Confirm `ALTER PUBLICATION supabase_realtime ADD TABLE public.<table>;` is present.
- Confirm the table is documented in `CLAUDE.md` → "Realtime enabled on:" list and `docs/ai-wiki/supabase-schema.md`.

Current Realtime tables (check against CLAUDE.md):
`user_picks`, `announcements`, `user_presence`, `metal_place_config`, `live_band_test_config`

If a new table joins this list, flag that CLAUDE.md and the wiki must be updated.

---

### 5 — CASCADE safety

Any `ON DELETE CASCADE` must be intentional. Flag for review:

- New foreign key with `ON DELETE CASCADE` pointing at `public.bands` — a band delete would cascade-wipe all dependent user data.
- New foreign key with `ON DELETE CASCADE` pointing at `auth.users` is expected and correct (cleaning up on user delete).

---

### 6 — Destructive operations

Flag as **CRITICAL — requires explicit user confirmation** if the migration contains:

- `DROP TABLE`
- `TRUNCATE`
- `DELETE FROM` without a `WHERE` clause
- `ALTER TABLE ... DROP COLUMN`

Do not approve destructive migrations without confirming the user understands the production impact. This Supabase project has **no point-in-time restore**.

---

### 7 — Naming conventions

- Table names: `snake_case`, singular or consistent with existing tables.
- Column names: `snake_case`.
- Index names: `idx_<table>_<columns>`.
- Constraint names: `<table>_<column>_<type>` (e.g. `user_picks_user_id_band_id_key`).
- Migration filename: `YYYYMMDDHHMMSS_<description>.sql` (already handled by Supabase CLI, but verify numbering is sequential).

---

### 8 — Report

Produce a structured report:

```
Migration: <filename>

✅ Idempotency — all CREATE statements guarded with IF NOT EXISTS
✅ RLS — enabled + policies present for all new tables
✅ Auth trigger — not touched / coalesce pattern preserved
✅ Realtime — <table> added to publication / not applicable
⚠️  CASCADE — <description of flag, if any>
❌ CRITICAL — <description of destructive operation, if any>

Verdict: SAFE TO APPLY / NEEDS REVIEW / BLOCKED (destructive)
```

If any item is ❌, the verdict is BLOCKED and requires explicit user sign-off before applying.
