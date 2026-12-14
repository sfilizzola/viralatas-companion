# Badge history redesign: production rollout runbook

You run every command below. Agents never touch production. Production Supabase has **no point-in-time restore**, so do the backup (step 2) first and do not skip a verification.

Pieces and why the order matters:

| Piece | File / name |
|---|---|
| Migration | `supabase/migrations/20261214000100_badge_history_festival.sql` |
| Edge function | `consolidate-year-badges` |
| Client | version `1.5.11` (`src/version.ts`), IndexedDB v16 |

Order: backup, migration, edge function, client. The migration drops the old unique constraint `user_badge_history_unique (user_id, festival_year, slug)` and adds `user_badge_history_unique_festival (user_id, festival_slug, slug)`.

**Warning window:** between step 4 (migration applied) and step 6 (function deployed) the OLD function's `upsert ... onConflict 'user_id,festival_year,slug'` has no matching constraint and its rows would also violate the new `NOT NULL` columns. **Do not press Consolidate in the godlike admin panel in that window.** It is a manual godlike-only action, nothing guards it in code.

Branch flow: `worktree-badge-history-redesign` is merged into `dev` (a PR is optional). Steps 1 to 6 run against production while the client is only on `dev`. Step 7 merges `dev` into `main`.

---

## 1. Before you start

- `worktree-badge-history-redesign` is merged into `dev` (not yet into `main`).
- Check out an up-to-date `dev`. `supabase db push` and `supabase functions deploy` use your LOCAL working tree, so a stale `dev` (or `main`) would quietly deploy the OLD function:

```bash
git checkout dev
git pull
git log -1
```

Expected: the redesign commits are on `dev`, however they got there (merge commit, fast-forward or squash). `git log --oneline -15` should show them (for example `docs: production rollout runbook for badge history redesign` and the commits before it), or a squash commit that names the redesign. Stop and ask if not.

- Green build and tests on `dev`:

```bash
rtk npm run build
rtk npm test
```

Expected: both succeed.

- Supabase CLI works and the project is linked:

```bash
supabase --version
supabase projects list
```

Expected: a version prints and the production project shows as linked. If not linked: `supabase link --project-ref <ref>` (ref from the dashboard URL).

- See which migrations production already has:

```bash
supabase migration list --linked
```

Expected: `20261214000100_badge_history_festival.sql` is pending (empty remote column). `20261214000000_festival_closed_at.sql` may also be pending; it is documented as not yet applied, and the new migration builds on it (`close_festival` is recreated from it). It adds `festivals.closed_at`, the godlike `close_festival` / `reopen_festival` RPCs, and a change to the membership insert policy so nobody can Join a closed Festival. Note which of the two are pending; step 3 must match.

- Tell everyone with godlike access: nobody runs Consolidate until step 6 is finished.

Stop and ask if the build or tests are red, or the linked project is not the one you expect.

## 2. Back up the history table

In the Supabase dashboard SQL editor:

```sql
select count(*) from public.user_badge_history;
select * from public.user_badge_history;
```

Write down the count (call it N). Export the second result to CSV and save it **outside the repo**.

The SQL editor may cap the rows it displays, so the exported CSV could be truncated. Open the CSV and check it has exactly N data rows (compare with the `select count(*)` result). If it has fewer, use the dashboard Table Editor export instead, or `supabase db dump` (run `supabase db dump --help` first).

Optional alternative: `supabase db dump --linked --data-only -f <file>`. Run `supabase db dump --help` first and use only flags it lists; the dump covers all tables, so prefer the CSV for this table.

Expected: a CSV with N rows exists. Stop and ask if you cannot export it.

## 3. Dry-run the migration

```bash
supabase db push --linked --dry-run
```

Expected, matching step 1: if `20261214000000_festival_closed_at.sql` was still pending it lists BOTH `20261214000000_festival_closed_at.sql` and `20261214000100_badge_history_festival.sql`; if 000000 was already applied it lists only `20261214000100_badge_history_festival.sql`. If it lists anything else, stop and ask. (Run `supabase db push --help` first if a flag is rejected.)

## 4. Apply the migration

```bash
supabase db push --linked
```

Expected: applies the pending migration(s) from step 3 (including `20261214000100_badge_history_festival.sql`) with no error. From here, do not press Consolidate until step 6 is done. Stop and ask on any error (the file is not idempotent for the add-constraint line, so do not blindly re-run it).

## 5. Verify the database

Dashboard SQL editor:

```sql
select count(*) from public.user_badge_history
 where festival_slug is null or festival_name is null;
```
Expected: `0`.

```sql
select festival_slug, festival_name, count(*)
  from public.user_badge_history group by 1, 2 order by 1;
```
Expected: rows like `wacken-<year>` / `Wacken <year>`; the counts sum to N from step 2 (this assumes nobody ran Consolidate since the backup).

```sql
select conname from pg_constraint
 where conrelid = 'public.user_badge_history'::regclass and contype = 'u';
```
Expected: lists `user_badge_history_unique_festival` and does NOT list `user_badge_history_unique`.

Stop and ask if any result differs.

## 6. Deploy the edge function now

First confirm your working tree has the NEW function (a stale checkout would redeploy the old one):

```bash
git branch --show-current
grep -n "festival_slug,slug" supabase/functions/consolidate-year-badges/index.ts
```

Expected: branch `dev`, and one match near line 243 (`onConflict: 'user_id,festival_slug,slug'`). **If there is no match, stop and ask; do not deploy.**

```bash
supabase functions deploy consolidate-year-badges
```

Expected: a deployed message with no errors. After this the Consolidate button is safe again. Stop and ask on errors (leave Consolidate untouched until fixed).

## 7. Ship the client

Only after steps 5 and 6 are verified:

```bash
git checkout main
git pull
git checkout dev
git pull
git checkout main
git merge --no-ff dev
npm run build
npm test
```

(Use your `rtk` prefix if you like.) `--no-ff` is deliberate: `main` and `dev` may point at the same commit, and a plain merge would just fast-forward. Project rule: build and tests must be green on `main` before pushing. **If build or tests are red, STOP, do not push, and ask.** Only when both are green:

```bash
git push
```

Expectation to confirm in the Vercel dashboard (`vercel.json` only holds rewrites): the push to `main` triggers a production deploy. Confirm the deployed app reports version `1.5.11` (`src/version.ts`). Installed PWAs pick up the update on their next launch; on first load of v16 each device rebuilds its `user_badge_history` store and refills it from Supabase.

Stop and ask if the deploy fails or the version is not `1.5.11`.

## 8. Smoke test on the deployed app

No agent has done this browser check. It is yours. Sign in as a vira-lata with history, then tick each:

- [ ] Profile "Previously Achieved" starts **collapsed** and shows the festival summary.
- [ ] Expanding shows the vest wall, newest Festival first.
- [ ] With more than one Festival, the chip row filters; the chip row stays **sticky** while scrolling.
- [ ] The year diamonds do **not** cover the chips while scrolling.
- [ ] Tapping a patch opens the detail modal and shows the Festival name.
- [ ] Dark mode looks right.
- [ ] 320px wide viewport: no overflow, chips and patches usable.
- [ ] Set the browser offline and reload: the section still renders from IndexedDB.
- [ ] Godlike only: use the archive preview in the admin panel. It seeds Wacken 2026 + Hellfest 2027 so the chip row shows; check the points above on it.

Godlike device note: a godlike device that had the archive preview active when it upgrades to v16 has its local history store emptied. Because the preview flag still blocks remote sync (`src/repositories/badgeHistoryRepository.ts`, `src/lib/archivePreviewMode.ts`), it shows empty history until you clear the preview from the godlike test panel ("clear preview").

What to expect: backfilled rows are labelled `Wacken <year>`, while rows from a new consolidation use `festivals.name` (for example `Wacken Open Air 2026`). The labels of the same Festival can therefore differ until it is re-consolidated. This is cosmetic. Aligning them later with a one-off SQL update is an option, not part of this rollout.

## 9. If something goes wrong

The new columns are harmless and may stay. The replaced `close_festival` can also stay (harmless while the columns exist), as can the 000000 objects (`festivals.closed_at`, close/reopen RPCs, membership policy) if that migration was applied in step 4.

**Do not press Consolidate until the rollback finishes.** Dropping the new constraint while the NEW function is deployed breaks that function's `onConflict`, and the old function fails against the new NOT NULL columns.

Do these in this order:

1. Relax the new columns (must happen BEFORE redeploying the old function, which does not write them):

```sql
alter table public.user_badge_history alter column festival_slug drop not null;
alter table public.user_badge_history alter column festival_name drop not null;
```

2. Check the old key can be restored (true until a second Festival is consolidated for the same year):

```sql
select user_id, festival_year, slug, count(*)
  from public.user_badge_history group by 1, 2, 3 having count(*) > 1;
```

Expected: 0 rows. If any rows come back, stop and ask.

3. Restore the old unique key:

```sql
alter table public.user_badge_history drop constraint user_badge_history_unique_festival;
alter table public.user_badge_history add constraint user_badge_history_unique unique (user_id, festival_year, slug);
```

4. Redeploy the previous function version. Find the commit with `git log --oneline -- supabase/functions/consolidate-year-badges`; the change that introduced the new behaviour is `1f0cc91`, so the previous version is `1f0cc91^`:

```bash
git checkout 1f0cc91^ -- supabase/functions/consolidate-year-badges
supabase functions deploy consolidate-year-badges
git checkout HEAD -- supabase/functions/consolidate-year-badges
git status
```

The last `git checkout HEAD -- ...` restores your working tree (the first one staged the old files). Expected: `git status` clean for that path.

5. Leave the client alone. Do NOT revert the client commit or the `DB_VERSION` bump (`src/lib/db/connection.ts`). Reverting puts `DB_VERSION = 15` back, and any device whose IndexedDB is already at v16 then fails `openDB(name, 15)` with a VersionError for ALL stores (bands, picks, offline queues), which breaks offline-first on those devices; nothing handles VersionError. Reverting is also unnecessary: the new client works against a rolled-back schema because `normalizeBadgeHistoryRow` (`src/lib/db/badgeHistory.ts`) fills rows that lack the festival fields. The client stays on `1.5.11`. Any client change during rollback must be a FORWARD fix that keeps `DB_VERSION >= 16`.

Restoring data from the step-2 CSV is a manual import via the dashboard.

## Known minor items (optional, parked)

- No test for the IndexedDB v15 to v16 upgrade path.
- The admin preview "seeded N badges" count includes the Hellfest sample rows.
- History rows are normalized twice (`syncFromRemote` and `replaceUserBadgeHistory`).
- `archivePreviewSeed` imports `lib/db` for two pure helpers.
- The migration's add-constraint step is not idempotent on re-run.
- Backfilled label `Wacken <year>` versus `festivals.name` (see step 8).
- History group tiebreak and `peekRows` can compute a negative max.
- `selectedKey` can re-apply if a vanished Festival returns.
- The collision-disambiguated label is only used on chips.
- The header `aria-label` hides the count text.
- The divider is an `h3` without a parent `h2`.
- Year diamond size on 48px patches.
- Wiki detail on the deploy order could be tightened.
