# Badge History Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the profile's "Previously Achieved" list with a collapsed-by-default vest wall of consolidated badges, filterable by festival chips, backed by per-row Festival identity (`festival_slug` = the Festival's own slug such as `wacken-2026`, and `festival_name`).

**Architecture:** History rows carry their festival identity (additive migration + edge-function label + IndexedDB v16 store rebuild), so the UI reads everything from IndexedDB and works offline after a festival is closed. A pure grouping helper (`historyGroups.ts`) drives a rewritten `BadgeHistorySection` (header summary, sticky chip row, wall). `festivalSlug` in the edge function is the full Festival slug and a label only; badge scoring stays year-based (Phase 52).

**Tech Stack:** React + Vite + TypeScript, CSS modules, IndexedDB (`idb`), Supabase (Postgres migration, Deno Edge Function), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-14-badge-history-redesign-design.md`

## Global Constraints

- Offline-first: UI reads history only via `badgeHistoryRepository.loadLocal` (IndexedDB); no new Supabase read in components.
- Dark mode is mandatory; use existing tokens (`--font-mono`, `--s-*`, `--text`, `--text-muted`, `--text-faint`); no gradients, no card-in-card, no decorative icons on headings.
- User-facing copy and i18n say "vira-latas", never "crew".
- i18n keys added/removed in all four files: `src/i18n/ProfilePage_{br,en,es,de}.json`.
- `DB_VERSION` goes 15 → 16 in `src/lib/db/connection.ts`; history store keyPath becomes `['user_id','festival_slug','slug']`. A history row belongs to one **Festival** (glossary term), identified by `festival_slug` equal to `festivals.slug` (e.g. `wacken-2026`); never a brand stem.
- Migration is additive and is **never applied by the agent**: do not run `supabase db push`, `supabase db reset`, `npm run seed:bands`, `npm run festival:reset`. The user applies it.
- Shell commands are prefixed with `rtk` (`rtk npm test`, `rtk npm run build`, `rtk git ...`).
- Commits: one per task on branch `worktree-badge-history-redesign`; stage specific files; do not push.
- The rollout (Task 8) is user-run: agents write the runbook but never run `supabase db push`, `supabase functions deploy` or any command against production.
- Run agents per project rules: `migration-validator` (Task 2), `edge-function-reviewer` (Task 3), `offline-sync-auditor` (Tasks 1 and 5), `wiki-curator` (Task 7).
- Version lives only in `src/version.ts` (currently `1.5.10`).
- Touch targets for chips and patches ≥ 44px hit area.

## Review Focus

1. Two Festivals in the same year with the same badge slug: both rows are kept, shown as two groups (Task 1 key test, Task 4 grouping test).
2. A history row cached or returned without `festival_slug`/`festival_name` (legacy): treated as `wacken-{festival_year}` / `Wacken {festival_year}`, never crashes (Task 1 normalizer test).
3. The selected chip's Festival disappears after a refresh (e.g. clear preview, resync): the wall falls back to `ALL` instead of rendering empty (Task 4 filter test, Task 6 component test).
4. Only one festival in history: chip row is hidden; zero rows or still loading: section renders nothing (Task 6 component tests).
5. 30+ patches on a 320px-wide screen and a very long festival name: no horizontal page scroll; chip label truncates with ellipsis (Task 6 CSS review step, manual check in Task 7).

## Rollout Order (user-run, production)

Production has no point-in-time restore and the migration drops the old unique constraint, so the three pieces must reach production in this order, with the user running every command:

1. **Backup** the history data, then **apply the migration** (`supabase db push`, after a `--dry-run`).
2. **Deploy the edge function** `consolidate-year-badges` immediately after. Between steps 1 and 2 the old function's `upsert ... onConflict 'user_id,festival_year,slug'` has no matching constraint; do not run Consolidate from the godlike admin panel in that window (it is a manual godlike-only action, so a note is enough and no code guards it).
3. **Ship the client** (merge `dev` into `main`; Vercel deploys). Devices rebuild the history store on their next load (IndexedDB v16) and refill it from Supabase.

Branch flow: the eight task commits stay unsquashed on `worktree-badge-history-redesign`; merge that branch into `dev` first (PR if a review is wanted); run steps 1 and 2 against production while the client is only on `dev`; merge `dev` into `main` only after step 2 is verified. Task 8 turns this into a step-by-step runbook with exact commands and verification queries.

---

### Task 1: Client data shape and IndexedDB v16

**Files:**
- Modify: `src/types/index.ts` (`UserBadgeHistory`, ~line 74)
- Modify: `src/lib/db/badgeHistory.ts`
- Modify: `src/lib/db/connection.ts` (`DB_VERSION`, `upgradeDatabase`, `user_badge_history` block ~line 114; `openDatabase` upgrade callback)
- Modify: `src/lib/db/types.ts` (~line 148, store key type if it spells the key)
- Modify: `src/services/badges/archivePreviewSeed.ts`
- Modify: `src/repositories/badgeHistoryRepository.ts` (`syncFromRemote` cast)
- Test: `src/__tests__/badgeHistoryRepository.test.ts`, `src/__tests__/archivePreviewSeed.test.ts`, `src/__tests__/db.test.ts` (version assertions, if any)

**Interfaces:**
- Produces: `UserBadgeHistory` with required `festival_slug: string` and `festival_name: string` (plus existing fields).
- Produces: `normalizeBadgeHistoryRow(row: Partial<UserBadgeHistory> & Pick<UserBadgeHistory, 'user_id' | 'festival_year' | 'slug' | 'image_path' | 'label_key'>): UserBadgeHistory` exported from `src/lib/db/badgeHistory.ts` (fills `festival_slug` as `wacken-${festival_year}` and `festival_name` as `Wacken ${festival_year}` when missing/empty). Applied in `loadUserBadgeHistory` and before `replaceUserBadgeHistory` writes.
- Produces: `legacyFestivalSlug(year: number): string` and `legacyFestivalName(year: number): string` exported from `src/lib/db/badgeHistory.ts`, also used by `archivePreviewSeed`.
- Produces: `ARCHIVE_PREVIEW_SECOND_FESTIVAL = { slug: 'hellfest-2027', name: 'Hellfest 2027', year: 2027 } as const` exported from `src/services/badges/archivePreviewSeed.ts`; `buildSamplePreviewRows(userId, festivalYear)` now returns the existing Wacken sample rows **plus** rows for the same registry sample slugs tagged with this second Festival (`festival_slug: 'hellfest-2027'`, `festival_name: 'Hellfest 2027'`, `festival_year: 2027`), so the admin preview shows two groups. `buildEarnedYearPreviewRows` is unchanged (real earned badges stay single-Festival).

- [ ] **Step 1: Write failing tests** in `badgeHistoryRepository.test.ts`: (a) `sampleHistory` gains festival fields; test `'keeps the same badge slug for two different Festivals in one year'` writes rows for badge `puppy`, year 2026, with `festival_slug: 'wacken-2026'` and `'rock-in-rio-2026'`, and expects `loadUserBadgeHistory('user-1')` to have length 2; (b) `'normalizes legacy rows without festival fields'` puts a row lacking both fields and (year 2026) expects `festival_slug === 'wacken-2026'` and `festival_name === 'Wacken 2026'`; (c) replace-delete test still passes with the 3-part key. In `archivePreviewSeed.test.ts` add `'buildSamplePreviewRows includes a second Festival group'` asserting the returned rows contain exactly two distinct `festival_slug` values (`wacken-2026` and `hellfest-2027`), that every row has the correct `user_id`, and that no two rows share the key `(festival_slug, slug)`; adjust the existing sample test (`rows.length`, `festival_year`) so it filters to the Wacken group; and update the `toEqual` expectation to include `festival_slug: 'wacken-2026'`, `festival_name: 'Wacken 2026'`.
- [ ] **Step 2: Run** `rtk npm test -- badgeHistoryRepository archivePreviewSeed` — expect FAIL (missing fields / key collision).
- [ ] **Step 3: Implement** the type change, `normalizeBadgeHistoryRow` and constants; `replaceUserBadgeHistory` deletes by `[user_id, festival_slug, slug]` and normalizes records before `put`; `archivePreviewSeed` rows include the two fields via `legacyFestivalSlug` / `legacyFestivalName`, and `buildSamplePreviewRows` appends the second-Festival sample rows described under Interfaces. Check `TestBadgeSection.tsx` (`archivePreviewSeeded` message uses `rows.length` and `year`) still reads correctly with the larger row count; if the copy states the year, keep it describing the Wacken year only. Make `upgradeDatabase` receive `oldVersion` (pass it through from `openDB`'s `upgrade(db, oldVersion)` callback) and, when `oldVersion < 16`, delete the `user_badge_history` store if it exists before the existing "create if missing" block recreates it with the new keyPath and `by_user` index. Set `DB_VERSION = 16`. `syncFromRemote` normalizes remote rows before replacing.
- [ ] **Step 4: Run** `rtk npm test` — expect all pass (fix other tests that hard-code version 15 or the old key).
- [ ] **Step 5: Run the `offline-sync-auditor` agent** on the diff; address findings.
- [ ] **Step 6: Commit** `rtk git add src/types/index.ts src/lib/db src/services/badges/archivePreviewSeed.ts src/repositories/badgeHistoryRepository.ts src/__tests__ && rtk git commit -m "feat(badges): festival identity on history rows, IndexedDB v16"` (with the Co-Authored-By trailer).

---

### Task 2: Migration (columns, backfill, unique key, close_festival guard)

**Files:**
- Create: `supabase/migrations/20261214000100_badge_history_festival.sql`
- Test: `src/__tests__/badgeHistoryFestivalMigration.invariants.test.ts` (same `?raw` + comment-stripping pattern as `festivalClosedMigration.invariants.test.ts`)

**Interfaces:**
- Produces: table `user_badge_history` with `festival_slug text not null`, `festival_name text not null` (no defaults), unique constraint `user_badge_history_unique_festival (user_id, festival_slug, slug)`; `public.close_festival(uuid)` replaced with a slug-aware guard.

- [ ] **Step 1: Write the failing invariants test** asserting on executable SQL: adds nullable `festival_slug text` and `festival_name text` (`add column if not exists`); then an `update public.user_badge_history` backfill setting `festival_slug = 'wacken-' || festival_year` and `festival_name = 'Wacken ' || festival_year` where they are null; then `alter column ... set not null` for both, appearing **after** the update; drops `user_badge_history_unique` and adds a unique on `(user_id, festival_slug, slug)`; contains no `drop table`, `truncate`, or `delete from`; `close_festival(p_festival_id uuid)` is `create or replace`, still `security definer`, has `set search_path`, keeps `not_godlike`, `festival_not_found`, `festival_not_ended`, `badges_not_consolidated`, and its guard compares `h.festival_slug = f.slug` (no regex); grants (`revoke all ... from public`, `grant execute ... to authenticated`) are re-stated.
- [ ] **Step 2: Run** `rtk npm test -- badgeHistoryFestivalMigration` — expect FAIL (file missing).
- [ ] **Step 3: Write the migration.** Copy `close_festival` from `20261214000000_festival_closed_at.sql` and change only the guard: keep `f.slug <> 'wacken-' || v_year` as the temporary Wacken-only restriction; replace the year-only `exists` with `exists (select 1 from public.user_badge_history h where h.festival_slug = f.slug)`. Add the two nullable columns, backfill, set them not null, then swap the unique constraint. Header comment states it is additive (new columns plus a backfill UPDATE; only the superseded unique constraint is dropped), and must be applied by the user.
- [ ] **Step 4: Run** `rtk npm test -- badgeHistoryFestivalMigration` — expect PASS.
- [ ] **Step 5: Run the `migration-validator` agent** on the new file; address findings. Do **not** apply the migration.
- [ ] **Step 6: Commit** `rtk git add supabase/migrations/20261214000100_badge_history_festival.sql src/__tests__/badgeHistoryFestivalMigration.invariants.test.ts && rtk git commit -m "feat(db): festival slug and name on user_badge_history"`.

---

### Task 3: Edge function label and generated types

**Files:**
- Create: `supabase/functions/consolidate-year-badges/festivalLabel.ts`
- Modify: `supabase/functions/consolidate-year-badges/index.ts` (request type, rows built ~line 215, upsert `onConflict`)
- Modify: `src/lib/supabase.types.ts` (`user_badge_history` Row/Insert/Update: add `festival_slug: string`, `festival_name: string`; optional in Insert/Update). Edited by hand; do not run any command against the remote project.
- Test: `src/__tests__/festivalLabel.test.ts`

**Interfaces:**
- Produces: `titleCaseSlug(slug: string): string` (`'wacken-2026'` → `'Wacken 2026'`, `'rock-in-rio-2027'` → `'Rock In Rio 2027'`, empty string → `''`), exported from `festivalLabel.ts` with no Deno imports so Vitest can import it.
- Consumes: new columns from Task 2.

- [ ] **Step 1: Write failing tests** in `festivalLabel.test.ts` for the three `titleCaseSlug` cases above (import with a relative path to `../../supabase/functions/consolidate-year-badges/festivalLabel`).
- [ ] **Step 2: Run** `rtk npm test -- festivalLabel` — expect FAIL.
- [ ] **Step 3: Implement `titleCaseSlug`**, then in `index.ts`: `ConsolidateRequest` gains `festivalSlug?: string` is the full Festival slug; validate with `/^[a-z0-9-]{1,64}$/` else respond 400 `{ error: 'Invalid festivalSlug' }`, default `` `wacken-${year}` ``; the name is `festivals.name` where `slug = festivalSlug` (service-role client, `maybeSingle`), falling back to `titleCaseSlug(festivalSlug)`; each upserted row includes `festival_slug` and `festival_name`; `onConflict: 'user_id,festival_slug,slug'`. Badge evaluation and the godlike/dry-run behaviour stay unchanged.
- [ ] **Step 4: Run** `rtk npm test` — expect all pass; run `rtk npm run build`.
- [ ] **Step 5: Run the `edge-function-reviewer` agent**; address findings.
- [ ] **Step 6: Commit** `rtk git add supabase/functions/consolidate-year-badges src/lib/supabase.types.ts src/__tests__/festivalLabel.test.ts && rtk git commit -m "feat(edge): consolidate-year-badges writes festival label"`.

---

### Task 4: Grouping and filter helper

**Files:**
- Create: `src/services/badges/historyGroups.ts`
- Test: `src/__tests__/historyGroups.test.ts`

**Interfaces:**
- Consumes: `UserBadgeHistory` (Task 1), `BadgeConfig` from `src/services/badges/types.ts`.
- Produces (all exported from `historyGroups.ts`):
  - `const ALL_GROUPS_KEY = 'all'`
  - `type HistoryGroup = { key: string; festivalSlug: string; festivalName: string; year: number; rows: UserBadgeHistory[] }` where `key = festival_slug` and `year` is the group's `festival_year`
  - `groupBadgeHistory(rows: UserBadgeHistory[]): HistoryGroup[]` — sorted by year descending, then festival name ascending
  - `wallRows(groups: HistoryGroup[], selectedKey: string): UserBadgeHistory[]` — all rows flattened in group order for `ALL_GROUPS_KEY` or any key not present; otherwise that group's rows
  - `peekRows(groups: HistoryGroup[], max?: number): UserBadgeHistory[]` — first `max` (default 5) rows of the flattened order
  - `historyGroupLabel(group: HistoryGroup): string` — returns `group.festivalName` unchanged
  - `historyRowToBadge(row: UserBadgeHistory): BadgeConfig` — moved from `BadgeHistorySection.tsx` unchanged in behaviour

- [ ] **Step 1: Write failing tests**: (a) two festivals in 2026 plus one in 2025 give groups ordered `[2026 a-name, 2026 b-name, 2025]`; (b) same slug in two festivals stays in separate groups; (c) `wallRows` with a missing key equals the `ALL` result; (d) `wallRows` with a valid key returns only that group's rows in original order; (e) `peekRows` caps at 5 and at fewer rows when fewer exist; (f) `historyGroupLabel({festivalName:'Wacken 2026', ...})` is `'Wacken 2026'`; (g) `historyRowToBadge` returns `condition: { type: 'assigned' }` and `year: row.festival_year`.
- [ ] **Step 2: Run** `rtk npm test -- historyGroups` — expect FAIL.
- [ ] **Step 3: Implement** the functions above as pure code with no React or IndexedDB imports.
- [ ] **Step 4: Run** `rtk npm test -- historyGroups` — expect PASS.
- [ ] **Step 5: Commit** `rtk git add src/services/badges/historyGroups.ts src/__tests__/historyGroups.test.ts && rtk git commit -m "feat(badges): history grouping and filter helpers"`.

---

### Task 5: Festival label in the badge detail modal

**Files:**
- Modify: `src/components/BadgeDetailModal.tsx`, `src/components/BadgesDisplay.module.css` (one small class for the label line)
- Test: `src/__tests__/BadgeDetailModal.test.tsx` (create if absent; follow an existing component test's render setup)

**Interfaces:**
- Produces: optional prop `festivalLabel?: string` on `BadgeDetailModal`; when set, rendered as a mono uppercase line under the badge label; absent prop changes nothing.

- [ ] **Step 1: Write failing test**: renders `BadgeDetailModal` with `festivalLabel="Wacken 2026"` and `showDescription={false}` and expects the text `Wacken 2026` in the document; a second render without the prop expects no such text.
- [ ] **Step 2: Run** `rtk npm test -- BadgeDetailModal` — expect FAIL.
- [ ] **Step 3: Implement** the prop and CSS class using existing tokens.
- [ ] **Step 4: Run** `rtk npm test -- BadgeDetailModal` — expect PASS.
- [ ] **Step 5: Commit** `rtk git add src/components/BadgeDetailModal.tsx src/components/BadgesDisplay.module.css src/__tests__/BadgeDetailModal.test.tsx && rtk git commit -m "feat(badges): festival label in badge detail modal"`.

---

### Task 6: Rewrite `BadgeHistorySection` and i18n

**Files:**
- Modify: `src/components/BadgeHistorySection.tsx`, `src/components/BadgeHistorySection.module.css`
- Modify: `src/i18n/ProfilePage_{br,en,es,de}.json`
- Test: `src/__tests__/BadgeHistorySection.test.tsx`, `src/__tests__/badgeHistoryI18n.test.ts`

**Interfaces:**
- Consumes: `useUserBadgeHistory(userId)` (unchanged), `groupBadgeHistory`, `wallRows`, `peekRows`, `historyGroupLabel`, `historyRowToBadge`, `ALL_GROUPS_KEY` (Task 4), `BadgeDetailModal` `festivalLabel` prop (Task 5), `PatchTile` / `badgeYearSuffix` from `src/components/badges/PatchTile.tsx`.
- Produces: default export `BadgeHistorySection({ userId }: { userId: string })` (props unchanged, so `ProfilePage.tsx` needs no edit).
- i18n keys in `ProfilePage_*`: keep `badgeHistoryTitle`; remove `badgeHistoryYear`, `badgeHistoryExpand`, `badgeHistoryCollapse`; add `badgeHistoryFestivalCount` (`"{count} festivals"`), `badgeHistoryFestivalCountOne` (`"1 festival"`), `badgeHistoryAll` (`"All"`), `badgeHistoryFilterLabel` (`"Filter by festival"`), `badgeHistoryToggle` (`"Show or hide previously achieved badges"`), translated in all four languages. Before removing keys, `rtk grep` that nothing else uses them.

- [ ] **Step 1: Write failing component tests** (mock `../hooks/useUserBadgeHistory` and `../lib/i18n` so `t` returns the key; stub `BadgeDetailModal` if needed): (a) renders `null` when `loading` or `rows` is empty; (b) starts collapsed: header button has `aria-expanded="false"` and no wall patches are in the DOM; (c) clicking the header expands (`aria-expanded="true"`) and shows one patch button per row; (d) with two groups, chip buttons `badgeHistoryAll` + one per group exist, and clicking a group chip leaves only that group's patches; (e) with a single group, no chip row (`role="group"` with name `badgeHistoryFilterLabel` absent); (f) after switching the mock `rows` so the selected group no longer exists, all patches show again (fall back to `ALL`); (g) clicking a patch opens the modal with `festivalLabel` equal to that group's label.
- [ ] **Step 1b: Write the failing i18n guard test** `badgeHistoryI18n.test.ts`: import the four `src/i18n/ProfilePage_{br,en,es,de}.json` files, take every key starting with `badgeHistory`, and assert (a) each language's key set equals `['badgeHistoryTitle','badgeHistoryFestivalCount','badgeHistoryFestivalCountOne','badgeHistoryAll','badgeHistoryFilterLabel','badgeHistoryToggle']` sorted, so removed keys (`badgeHistoryYear`, `badgeHistoryExpand`, `badgeHistoryCollapse`) and missing ones both fail; (b) every value is a non-empty string; (c) `badgeHistoryFestivalCount` contains `{count}` in every language.
- [ ] **Step 2: Run** `rtk npm test -- BadgeHistorySection badgeHistoryI18n` — expect FAIL.
- [ ] **Step 3: Implement the component.** State `open` (initial `false`), `selectedKey` (initial `ALL_GROUPS_KEY`), `selectedBadge` plus its label. Collapsed header: one `<button aria-expanded aria-label={t('badgeHistoryToggle')}>` with the title, count, festival-count text, a peek strip of up to 5 thumbnails (decorative `alt=""`), and the existing chevron icon. Expanded body: when more than one group, a sticky horizontally scrollable row of chip buttons inside a `role="group"` labelled `badgeHistoryFilterLabel` (`aria-pressed` on the active one, `ALL` first); then the wall of patches rendered with `PatchTile` (`animate={false}`), wrapping to the container width, newest festival first; when `ALL` is active, a thin mono festival label divides festivals inside the wall. Chip text is `historyGroupLabel(group)`, truncated with ellipsis at a max width; chips and patches have ≥ 44px hit area. Remove the `opacity: 0.94` and the 400px block styling in favour of the same width/padding as neighbouring profile sections (see `.pfSection` in `src/pages/ProfilePage.module.css`). Remove `historyRowToBadge` from this file (now imported).
- [ ] **Step 4: Run** `rtk npm test -- BadgeHistorySection badgeHistoryI18n ProfilePage` — expect PASS (the profile gating test mocks this component and must stay green).
- [ ] **Step 5: CSS review** at 320px width: no horizontal page scroll with 30+ patches; chip row scrolls on its own; dark theme tokens only (read the CSS once more against the DS page).
- [ ] **Step 6: Run the `offline-sync-auditor` agent** to confirm the component reads only via the hook/repository; address findings.
- [ ] **Step 7: Commit** `rtk git add src/components/BadgeHistorySection.tsx src/components/BadgeHistorySection.module.css src/i18n src/__tests__/BadgeHistorySection.test.tsx src/__tests__/badgeHistoryI18n.test.ts && rtk git commit -m "feat(profile): collapsed vest wall for badge history with festival chips"`.

---

### Task 7: Docs, design system, version, final checks

**Files:**
- Modify: `docs/ai-wiki/badges.md`, `docs/ai-wiki/supabase-schema.md`, `docs/ai-wiki/domain-model.md`, `docs/ai-wiki/sync-engine.md` (only where they describe `user_badge_history`, its key, or the history section), `docs/ai-wiki/flows/close-festival.md` (new guard), `docs/ai-wiki/changelog.md`
- Modify: `public/vira-lata-ds.html` (new "history wall" / festival-chip component entry) and its `#ds-manifest` JSON (add, never renumber)
- Modify: `src/version.ts` → `1.5.11`

- [ ] **Step 1: Run the `wiki-curator` agent** with the list of changed files; confirm it updates the wiki pages above and the changelog, including: label-only `festivalSlug`, multi-festival same-year consolidation unsupported until Phase 52, user must apply the migration, IndexedDB v16 rebuild.
- [ ] **Step 2: Update `public/vira-lata-ds.html`** with the collapsed header, chip row and wall, and the manifest block in the same edit.
- [ ] **Step 3: Bump `src/version.ts`** to `1.5.11`.
- [ ] **Step 4: Run** `rtk npm run build` and `rtk npm test` — expect both green.
- [ ] **Step 5: Verify** `rtk grep -rn "ANTHROPIC\|sk-" src/` finds nothing, and manually check in the browser dev server (dark mode, 320px width, DevTools offline) that the section starts collapsed, expands, filters, and still renders offline using archive preview seed data from the godlike test panel.
- [ ] **Step 6: Commit** `rtk git add docs public/vira-lata-ds.html src/version.ts && rtk git commit -m "docs: badge history redesign wiki, DS and version 1.5.11"`.

---

### Task 8: Production rollout runbook

**Files:**
- Create: `docs/superpowers/runbooks/2026-12-14-badge-history-rollout.md`
- Modify: `docs/ai-wiki/changelog.md` (link to the runbook from the entry written in Task 7)

**Interfaces:**
- Consumes: migration file name from Task 2 (`20261214000100_badge_history_festival.sql`), function name `consolidate-year-badges` from Task 3, version `1.5.11` from Task 7.
- Produces: a runbook the user follows by copy-pasting commands; the final report of the implementation session must reproduce its steps verbatim.

- [ ] **Step 1: Write the runbook** with these numbered sections, each with the exact command in a code block and the expected result, and a "stop and ask" line where the result differs:
  1. **Before you start:** `worktree-badge-history-redesign` is merged into `dev` (not yet into `main`); `rtk npm run build` and `rtk npm test` are green; `supabase --version` works and the project is linked (`supabase projects list` shows the linked project; `supabase link --project-ref <ref>` if not). Remind: nobody should run Consolidate from the godlike admin panel until step 6 is finished.
  2. **Back up the history table** (no point-in-time restore): in the Supabase dashboard SQL editor run `select * from public.user_badge_history;` and export to CSV, saved outside the repo; also record `select count(*) from public.user_badge_history;`. If `supabase db dump --linked --data-only -f <file>` is preferred, check `supabase db dump --help` for the supported flags first.
  3. **Dry-run the migration:** `supabase db push --linked --dry-run`; expected: lists only `20261214000100_badge_history_festival.sql`. If it lists anything else, stop.
  4. **Apply it:** `supabase db push --linked` (the user types it; agents never do).
  5. **Verify the database:** SQL checks with expected results: `select count(*) from public.user_badge_history where festival_slug is null or festival_name is null;` returns `0`; `select festival_slug, festival_name, count(*) from public.user_badge_history group by 1, 2 order by 1;` shows `wacken-<year>` / `Wacken <year>` rows whose counts sum to the step-2 count; `select conname from pg_constraint where conrelid = 'public.user_badge_history'::regclass and contype = 'u';` lists `user_badge_history_unique_festival` and not `user_badge_history_unique`.
  6. **Deploy the edge function now:** `supabase functions deploy consolidate-year-badges`; expected: deployed message with no errors. After this, the Consolidate button is safe again.
  7. **Ship the client:** merge `dev` into `main` with `git checkout main && git merge dev` followed by `git push` (the user types these; Vercel deploys on the push to `main`), and only after steps 5 and 6 verified; confirm `src/version.ts` reads `1.5.11` on the deployed app; installed PWAs pick up the update on next launch.
  8. **Smoke test on the deployed app:** sign in as a vira-lata with history; the profile's "Previously Achieved" section starts **collapsed** with the festival summary; expanding shows the wall; if more than one Festival has badges, the chips filter; tapping a patch shows the Festival name; set the browser offline and reload: the section still renders from IndexedDB.
  9. **If something goes wrong:** the new columns are harmless and may stay. To restore the old behaviour of the unique key run `alter table public.user_badge_history drop constraint user_badge_history_unique_festival; alter table public.user_badge_history add constraint user_badge_history_unique unique (user_id, festival_year, slug);` (works only while no two rows share user, year and badge slug, which is true until a second Festival is consolidated for the same year); then redeploy the previous function version from git (`git checkout <previous-commit> -- supabase/functions/consolidate-year-badges && supabase functions deploy consolidate-year-badges`). Do NOT revert the client (reverting `DB_VERSION` to 15 breaks devices already at v16 with a VersionError); it stays on 1.5.11 and any client change must be a forward fix keeping `DB_VERSION >= 16`. Restoring data from the step-2 CSV is a manual import via the dashboard.
- [ ] **Step 2: Cross-check** every command and file name in the runbook against the actual files (migration name, function name, constraint name from the migration, `rtk grep`), fixing mismatches.
- [ ] **Step 3: Link** the runbook from the changelog entry and from `docs/ai-wiki/supabase-schema.md` next to the note that the user applies migrations.
- [ ] **Step 4: Commit** `rtk git add docs/superpowers/runbooks docs/ai-wiki/changelog.md docs/ai-wiki/supabase-schema.md && rtk git commit -m "docs: production rollout runbook for badge history redesign"`.
- [ ] **Step 5: In the implementation session's final report**, paste the runbook's numbered steps and commands so the user can follow them without opening the file, and state clearly that nothing was applied to production.
