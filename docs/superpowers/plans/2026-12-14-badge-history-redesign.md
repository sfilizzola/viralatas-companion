# Badge History Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the profile's "Previously Achieved" list with a collapsed-by-default vest wall of consolidated badges, filterable by festival chips, backed by per-row festival identity (`festival_slug`, `festival_name`).

**Architecture:** History rows carry their festival identity (additive migration + edge-function label + IndexedDB v16 store rebuild), so the UI reads everything from IndexedDB and works offline after a festival is closed. A pure grouping helper (`historyGroups.ts`) drives a rewritten `BadgeHistorySection` (header summary, sticky chip row, wall). `festivalSlug` in the edge function is a label only; badge scoring stays year-based (Phase 52).

**Tech Stack:** React + Vite + TypeScript, CSS modules, IndexedDB (`idb`), Supabase (Postgres migration, Deno Edge Function), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-14-badge-history-redesign-design.md`

## Global Constraints

- Offline-first: UI reads history only via `badgeHistoryRepository.loadLocal` (IndexedDB); no new Supabase read in components.
- Dark mode is mandatory; use existing tokens (`--font-mono`, `--s-*`, `--text`, `--text-muted`, `--text-faint`); no gradients, no card-in-card, no decorative icons on headings.
- User-facing copy and i18n say "vira-latas", never "crew".
- i18n keys added/removed in all four files: `src/i18n/ProfilePage_{br,en,es,de}.json`.
- `DB_VERSION` goes 15 → 16 in `src/lib/db/connection.ts`; history store keyPath becomes `['user_id','festival_slug','festival_year','slug']`.
- Migration is additive and is **never applied by the agent**: do not run `supabase db push`, `supabase db reset`, `npm run seed:bands`, `npm run festival:reset`. The user applies it.
- Shell commands are prefixed with `rtk` (`rtk npm test`, `rtk npm run build`, `rtk git ...`).
- Commits: one per task on branch `worktree-badge-history-redesign`; stage specific files; do not push.
- Run agents per project rules: `migration-validator` (Task 2), `edge-function-reviewer` (Task 3), `offline-sync-auditor` (Tasks 1 and 5), `wiki-curator` (Task 7).
- Version lives only in `src/version.ts` (currently `1.5.10`).
- Touch targets for chips and patches ≥ 44px hit area.

## Review Focus

1. Two festivals in the same year with the same badge slug: both rows are kept, shown as two groups (Task 1 key test, Task 4 grouping test).
2. A history row cached or returned without `festival_slug`/`festival_name` (legacy): shown as `wacken` / `Wacken`, never crashes (Task 1 normalizer test).
3. The selected chip's festival disappears after a refresh (e.g. clear preview, resync): the wall falls back to `ALL` instead of rendering empty (Task 4 filter test, Task 6 component test).
4. Only one festival in history: chip row is hidden; zero rows or still loading: section renders nothing (Task 6 component tests).
5. 30+ patches on a 320px-wide screen and a very long festival name: no horizontal page scroll; chip label truncates with ellipsis (Task 6 CSS review step, manual check in Task 7).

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
- Produces: `normalizeBadgeHistoryRow(row: Partial<UserBadgeHistory> & Pick<UserBadgeHistory, 'user_id' | 'festival_year' | 'slug' | 'image_path' | 'label_key'>): UserBadgeHistory` exported from `src/lib/db/badgeHistory.ts` (fills `festival_slug: 'wacken'`, `festival_name: 'Wacken'` when missing/empty). Applied in `loadUserBadgeHistory` and before `replaceUserBadgeHistory` writes.
- Produces: `DEFAULT_FESTIVAL_SLUG = 'wacken'` and `DEFAULT_FESTIVAL_NAME = 'Wacken'` exported from `src/lib/db/badgeHistory.ts`.

- [ ] **Step 1: Write failing tests** in `badgeHistoryRepository.test.ts`: (a) `sampleHistory` gains festival fields; test `'keeps same slug and year for two different festivals'` writes rows `('user-1', 2026, 'puppy')` with `festival_slug: 'wacken'` and `'rock-in-rio'` and expects `loadUserBadgeHistory('user-1')` to have length 2; (b) `'normalizes legacy rows without festival fields'` puts a row lacking both fields and expects `festival_slug === 'wacken'` and `festival_name === 'Wacken'`; (c) replace-delete test still passes with the 4-part key. In `archivePreviewSeed.test.ts` update the `toEqual` expectation to include `festival_slug: 'wacken'`, `festival_name: 'Wacken'`.
- [ ] **Step 2: Run** `rtk npm test -- badgeHistoryRepository archivePreviewSeed` — expect FAIL (missing fields / key collision).
- [ ] **Step 3: Implement** the type change, `normalizeBadgeHistoryRow` and constants; `replaceUserBadgeHistory` deletes by `[user_id, festival_slug, festival_year, slug]` and normalizes records before `put`; `archivePreviewSeed` rows include the two fields via the constants. Make `upgradeDatabase` receive `oldVersion` (pass it through from `openDB`'s `upgrade(db, oldVersion)` callback) and, when `oldVersion < 16`, delete the `user_badge_history` store if it exists before the existing "create if missing" block recreates it with the new keyPath and `by_user` index. Set `DB_VERSION = 16`. `syncFromRemote` normalizes remote rows before replacing.
- [ ] **Step 4: Run** `rtk npm test` — expect all pass (fix other tests that hard-code version 15 or the old key).
- [ ] **Step 5: Run the `offline-sync-auditor` agent** on the diff; address findings.
- [ ] **Step 6: Commit** `rtk git add src/types/index.ts src/lib/db src/services/badges/archivePreviewSeed.ts src/repositories/badgeHistoryRepository.ts src/__tests__ && rtk git commit -m "feat(badges): festival identity on history rows, IndexedDB v16"` (with the Co-Authored-By trailer).

---

### Task 2: Migration (columns, unique key, close_festival guard)

**Files:**
- Create: `supabase/migrations/20261214000100_badge_history_festival.sql`
- Test: `src/__tests__/badgeHistoryFestivalMigration.invariants.test.ts` (same `?raw` + comment-stripping pattern as `festivalClosedMigration.invariants.test.ts`)

**Interfaces:**
- Produces: table `user_badge_history` with `festival_slug text not null`, `festival_name text not null`, unique constraint `user_badge_history_unique_festival (user_id, festival_slug, festival_year, slug)`; `public.close_festival(uuid)` replaced with a slug-aware guard.

- [ ] **Step 1: Write the failing invariants test** asserting on executable SQL: adds `festival_slug text not null default 'wacken'` and `festival_name text not null default 'Wacken'` (`add column if not exists`); later `alter column festival_slug drop default` and `alter column festival_name drop default` appear **after** the add statements; drops `user_badge_history_unique` and adds a unique on `(user_id, festival_slug, festival_year, slug)`; contains no `drop table`, `truncate`, or `delete from`; `close_festival(p_festival_id uuid)` is `create or replace`, still `security definer`, has `set search_path`, keeps `not_godlike`, `festival_not_found`, `festival_not_ended`, `badges_not_consolidated`, and its guard references `h.festival_slug` and `h.festival_year`; grants (`revoke all ... from public`, `grant execute ... to authenticated`) are re-stated.
- [ ] **Step 2: Run** `rtk npm test -- badgeHistoryFestivalMigration` — expect FAIL (file missing).
- [ ] **Step 3: Write the migration.** Copy `close_festival` from `20261214000000_festival_closed_at.sql` and change only the guard: compute `v_stem := regexp_replace(f.slug, '-[0-9]{4}$', '')`; keep `f.slug <> 'wacken-' || v_year` as the temporary Wacken-only restriction; replace the year-only `exists` with `exists (select 1 from public.user_badge_history h where h.festival_slug = v_stem and h.festival_year = v_year)`. Add the two columns with defaults, then drop the defaults, then swap the unique constraint. Header comment states it is additive, backfills via defaults, and must be applied by the user.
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
- Produces: `titleCaseSlug(slug: string): string` (`'rock-in-rio'` → `'Rock In Rio'`, `'wacken'` → `'Wacken'`, empty string → `''`), exported from `festivalLabel.ts` with no Deno imports so Vitest can import it.
- Consumes: new columns from Task 2.

- [ ] **Step 1: Write failing tests** in `festivalLabel.test.ts` for the three `titleCaseSlug` cases above (import with a relative path to `../../supabase/functions/consolidate-year-badges/festivalLabel`).
- [ ] **Step 2: Run** `rtk npm test -- festivalLabel` — expect FAIL.
- [ ] **Step 3: Implement `titleCaseSlug`**, then in `index.ts`: `ConsolidateRequest` gains `festivalSlug?: string`; validate with `/^[a-z0-9-]{1,64}$/` else respond 400 `{ error: 'Invalid festivalSlug' }`, default `'wacken'`; the name is `festivals.name` for the row whose `slug` matches the pattern `${festivalSlug}-${year}` (service-role client, `maybeSingle`), falling back to `titleCaseSlug(festivalSlug)`; each upserted row includes `festival_slug` and `festival_name`; `onConflict: 'user_id,festival_slug,festival_year,slug'`. Badge evaluation and the godlike/dry-run behaviour stay unchanged.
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
  - `type HistoryGroup = { key: string; festivalSlug: string; festivalName: string; year: number; rows: UserBadgeHistory[] }` where `key = \`${festival_slug}:${festival_year}\``
  - `groupBadgeHistory(rows: UserBadgeHistory[]): HistoryGroup[]` — sorted by year descending, then festival name ascending
  - `wallRows(groups: HistoryGroup[], selectedKey: string): UserBadgeHistory[]` — all rows flattened in group order for `ALL_GROUPS_KEY` or any key not present; otherwise that group's rows
  - `peekRows(groups: HistoryGroup[], max?: number): UserBadgeHistory[]` — first `max` (default 5) rows of the flattened order
  - `historyGroupLabel(group: HistoryGroup): string` — `\`${festivalName} ${String(year).slice(-2)}\``
  - `historyRowToBadge(row: UserBadgeHistory): BadgeConfig` — moved from `BadgeHistorySection.tsx` unchanged in behaviour

- [ ] **Step 1: Write failing tests**: (a) two festivals in 2026 plus one in 2025 give groups ordered `[2026 a-name, 2026 b-name, 2025]`; (b) same slug in two festivals stays in separate groups; (c) `wallRows` with a missing key equals the `ALL` result; (d) `wallRows` with a valid key returns only that group's rows in original order; (e) `peekRows` caps at 5 and at fewer rows when fewer exist; (f) `historyGroupLabel({festivalName:'Wacken', year:2026,...})` is `'Wacken 26'`; (g) `historyRowToBadge` returns `condition: { type: 'assigned' }` and `year: row.festival_year`.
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

- [ ] **Step 1: Write failing test**: renders `BadgeDetailModal` with `festivalLabel="Wacken 26"` and `showDescription={false}` and expects the text `Wacken 26` in the document; a second render without the prop expects no such text.
- [ ] **Step 2: Run** `rtk npm test -- BadgeDetailModal` — expect FAIL.
- [ ] **Step 3: Implement** the prop and CSS class using existing tokens.
- [ ] **Step 4: Run** `rtk npm test -- BadgeDetailModal` — expect PASS.
- [ ] **Step 5: Commit** `rtk git add src/components/BadgeDetailModal.tsx src/components/BadgesDisplay.module.css src/__tests__/BadgeDetailModal.test.tsx && rtk git commit -m "feat(badges): festival label in badge detail modal"`.

---

### Task 6: Rewrite `BadgeHistorySection` and i18n

**Files:**
- Modify: `src/components/BadgeHistorySection.tsx`, `src/components/BadgeHistorySection.module.css`
- Modify: `src/i18n/ProfilePage_{br,en,es,de}.json`
- Test: `src/__tests__/BadgeHistorySection.test.tsx`

**Interfaces:**
- Consumes: `useUserBadgeHistory(userId)` (unchanged), `groupBadgeHistory`, `wallRows`, `peekRows`, `historyGroupLabel`, `historyRowToBadge`, `ALL_GROUPS_KEY` (Task 4), `BadgeDetailModal` `festivalLabel` prop (Task 5), `PatchTile` / `badgeYearSuffix` from `src/components/badges/PatchTile.tsx`.
- Produces: default export `BadgeHistorySection({ userId }: { userId: string })` (props unchanged, so `ProfilePage.tsx` needs no edit).
- i18n keys in `ProfilePage_*`: keep `badgeHistoryTitle`; remove `badgeHistoryYear`, `badgeHistoryExpand`, `badgeHistoryCollapse`; add `badgeHistoryFestivalCount` (`"{count} festivals"`), `badgeHistoryFestivalCountOne` (`"1 festival"`), `badgeHistoryAll` (`"All"`), `badgeHistoryFilterLabel` (`"Filter by festival"`), `badgeHistoryToggle` (`"Show or hide previously achieved badges"`), translated in all four languages. Before removing keys, `rtk grep` that nothing else uses them.

- [ ] **Step 1: Write failing component tests** (mock `../hooks/useUserBadgeHistory` and `../lib/i18n` so `t` returns the key; stub `BadgeDetailModal` if needed): (a) renders `null` when `loading` or `rows` is empty; (b) starts collapsed: header button has `aria-expanded="false"` and no wall patches are in the DOM; (c) clicking the header expands (`aria-expanded="true"`) and shows one patch button per row; (d) with two groups, chip buttons `badgeHistoryAll` + one per group exist, and clicking a group chip leaves only that group's patches; (e) with a single group, no chip row (`role="group"` with name `badgeHistoryFilterLabel` absent); (f) after switching the mock `rows` so the selected group no longer exists, all patches show again (fall back to `ALL`); (g) clicking a patch opens the modal with `festivalLabel` equal to that group's label.
- [ ] **Step 2: Run** `rtk npm test -- BadgeHistorySection` — expect FAIL.
- [ ] **Step 3: Implement the component.** State `open` (initial `false`), `selectedKey` (initial `ALL_GROUPS_KEY`), `selectedBadge` plus its label. Collapsed header: one `<button aria-expanded aria-label={t('badgeHistoryToggle')}>` with the title, count, festival-count text, a peek strip of up to 5 thumbnails (decorative `alt=""`), and the existing chevron icon. Expanded body: when more than one group, a sticky horizontally scrollable row of chip buttons inside a `role="group"` labelled `badgeHistoryFilterLabel` (`aria-pressed` on the active one, `ALL` first); then the wall of patches rendered with `PatchTile` (`animate={false}`), wrapping to the container width, newest festival first; when `ALL` is active, a thin mono festival label divides festivals inside the wall. Chip text is `historyGroupLabel(group)`, truncated with ellipsis at a max width; chips and patches have ≥ 44px hit area. Remove the `opacity: 0.94` and the 400px block styling in favour of the same width/padding as neighbouring profile sections (see `.pfSection` in `src/pages/ProfilePage.module.css`). Remove `historyRowToBadge` from this file (now imported).
- [ ] **Step 4: Run** `rtk npm test -- BadgeHistorySection ProfilePage` — expect PASS (the profile gating test mocks this component and must stay green).
- [ ] **Step 5: CSS review** at 320px width: no horizontal page scroll with 30+ patches; chip row scrolls on its own; dark theme tokens only (read the CSS once more against the DS page).
- [ ] **Step 6: Run the `offline-sync-auditor` agent** to confirm the component reads only via the hook/repository; address findings.
- [ ] **Step 7: Commit** `rtk git add src/components/BadgeHistorySection.tsx src/components/BadgeHistorySection.module.css src/i18n src/__tests__/BadgeHistorySection.test.tsx && rtk git commit -m "feat(profile): collapsed vest wall for badge history with festival chips"`.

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
