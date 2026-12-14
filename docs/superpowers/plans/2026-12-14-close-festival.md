# Close a past Festival Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Godlike can close an ended, badge-consolidated Festival so normal users no longer see it and their devices drop its local pack, while `user_badge_history` stays untouched. Godlike can reopen.

**Architecture:** Soft close. `festivals.closed_at` is set/cleared only through a godlike-only security-definer RPC (`close_festival` / `reopen_festival`) that holds the guards. Clients keep reading the whole catalog (closed rows stay readable so the client has an unambiguous purge signal), filter closed rows out of everything user-facing, and clear the Active pack when the Active Festival is closed. No server rows are deleted.

**Tech Stack:** React + Vite, TypeScript, IndexedDB (`idb`), Supabase Postgres (RLS, RPC), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-14-close-festival-design.md`

## Global Constraints

- Offline-first: UI reads IndexedDB only; no new server-dependent UI reads. Queued offline writes are never dropped silently.
- User-facing copy says "vira-latas", never "crew". Copy exists in 4 languages: `br`, `en`, `es`, `de` (`src/i18n/GodlikeAdmin_*.json` for admin strings, `src/i18n/*` equivalents for others).
- Dark mode mandatory for any new UI; reuse existing admin section styles from `ProfilePage.module.css`.
- `user_badge_history`, the IDB badge store and `BadgeHistorySection` are not modified.
- Another Festival's change must never wipe the Active pack (`shouldInvalidatePack` semantics).
- Migrations: never run `supabase db push` / `db reset`; the user applies migrations. Run the `migration-validator` agent on the new migration.
- Shell commands prefixed with `rtk`. `rtk npm run build` and `rtk npm test` green before commit.
- Version bump only in `src/version.ts`, per `.claude/rules/release-and-phases.md`.
- Docs: update wiki pages, `docs/ai-wiki/changelog.md`, and `public/vira-lata-ds.html` (+ `#ds-manifest`) if UI changed (use `wiki-curator`).

## Review Focus

1. **Same-year, other Festival:** Summer Breeze 2026 also ends in 2026; a year-only guard would let it close with Wacken's badges. Guard must match slug `wacken-<year>`.
2. **Closed Festival is the Active one while offline:** purge must wait (never wipe unflushed offline picks/posts); app keeps working from IDB.
3. **Active Festival closed, user has no other membership:** lands on `/festivals` with an empty/clean list, no crash loop in `FestivalGate`.
4. **Direct API abuse:** a normal user cannot set `closed_at` (column grant), cannot call the RPCs, cannot Join a closed Festival.
5. **Reopen:** festival reappears for existing members, pack reloads from server, previous memberships intact.

---

## File Structure

- Create `supabase/migrations/20261214000000_festival_closed_at.sql` — column, RPCs, membership-insert guard.
- Create `src/lib/festivalClosure.ts` — pure helpers: `isClosed`, `openFestivals`, `closedFestivals`.
- Modify `src/types/festival.ts` — `closed_at` on `Festival`.
- Modify `src/repositories/festivals.ts` — read `closed_at`, add `closeFestival`, `reopenFestival`, `purgeClosedActiveFestival`.
- Modify `src/components/festival/ActiveFestivalProvider.tsx` — filter catalog, trigger purge, expose `closedCatalog`.
- Modify `src/pages/FestivalsPage.tsx` — only render open Festivals (via filtered `catalog`; verify no change needed).
- Create `src/components/profile/CloseFestivalSection.tsx` + mount in `GodlikeAdminPanel.tsx`.
- Modify `src/i18n/GodlikeAdmin_{br,en,es,de}.json` — new strings.
- Tests in `src/__tests__/`.

---

### Task 1: Migration — `closed_at`, close/reopen RPCs, join guard

**Files:**
- Create: `supabase/migrations/20261214000000_festival_closed_at.sql`
- Test: `src/__tests__/festivalClosedMigration.invariants.test.ts` (reads the SQL file as text, same style as `multiFestivalMigration.invariants.test.ts`)

**Interfaces:**
- Produces: column `public.festivals.closed_at timestamptz null`; RPC `public.close_festival(p_festival_id uuid) returns void`; RPC `public.reopen_festival(p_festival_id uuid) returns void`.

- [ ] **Step 1: Write the failing test.** Read the migration file and assert it contains: `add column if not exists closed_at timestamptz`, `function public.close_festival(p_festival_id uuid)`, `function public.reopen_festival(p_festival_id uuid)`, `security definer`, `set search_path`, a godlike role check (`role = 'godlike'`), an ended check (`ends_at`), the slug match (`'wacken-'`), a `user_badge_history` existence check, and a membership insert policy that references `closed_at is null`. Also assert it does NOT grant `update (closed_at)` to `authenticated`.
- [ ] **Step 2: Run** `rtk npx vitest run src/__tests__/festivalClosedMigration.invariants.test.ts`. Expected: FAIL (file missing).
- [ ] **Step 3: Write the migration.**
  - `alter table public.festivals add column if not exists closed_at timestamptz;`
  - `close_festival`: `security definer`, `set search_path = public`. Raises `not_godlike` unless caller `role = 'godlike'`; `festival_not_ended` unless `ends_at < now()`; `badges_not_consolidated` unless the slug equals `'wacken-' || extract(year from ends_at at time zone timezone)::int` **and** an `user_badge_history` row exists with that `festival_year` (temporary until Phase 52: comment says so). Then sets `closed_at = now()` (idempotent if already closed) and clears `users.active_festival_id` for nobody (clients handle that themselves).
  - `reopen_festival`: godlike-only, sets `closed_at = null`.
  - `revoke all … from public; grant execute … to authenticated` for both.
  - Replace policy `festival_memberships_insert_own` with `with check (user_id = auth.uid() and exists (select 1 from public.festivals f where f.id = festival_id and f.closed_at is null))`.
  - Do not touch the `festivals` SELECT policy or the existing column grant.
- [ ] **Step 4: Run the test.** Expected: PASS.
- [ ] **Step 5: Run the `migration-validator` agent** on the file; fix findings.
- [ ] **Step 6: Commit** `feat(db): festivals.closed_at with close/reopen RPCs`.

---

### Task 2: Type + pure helpers

**Files:**
- Modify: `src/types/festival.ts` (add `closed_at: string | null` to `Festival`)
- Create: `src/lib/festivalClosure.ts`
- Test: `src/__tests__/festivalClosure.test.ts`

**Interfaces:**
- Produces: `isClosed(f: Pick<Festival,'closed_at'>): boolean`, `openFestivals(catalog: Festival[]): Festival[]`, `closedFestivals(catalog: Festival[]): Festival[]`.

- [ ] **Step 1: Write failing tests.** `closed_at: null` and `undefined` → open; ISO string → closed. `openFestivals` keeps order and drops closed. `closedFestivals` returns only closed. Empty catalog → `[]`.
- [ ] **Step 2: Run** `rtk npx vitest run src/__tests__/festivalClosure.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the three functions. Treat a missing `closed_at` (old IDB catalogs cached before this change) as open. Fix any test fixtures that build a `Festival` so `tsc` stays green (`rtk tsc`).
- [ ] **Step 4: Run tests + `rtk tsc`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: festival closure helpers`.

---

### Task 3: Repository — read `closed_at`, close, reopen

**Files:**
- Modify: `src/repositories/festivals.ts` (`asFestival` maps `closed_at: (row.closed_at ?? null) as string | null`; add functions below; export them on `festivalsRepository`)
- Test: `src/__tests__/festivalsRepository.test.ts` (extend; it already mocks `../lib/supabase`)

**Interfaces:**
- Consumes: RPCs from Task 1.
- Produces: `closeFestival(festivalId: string): Promise<void>` (calls `supabase.rpc('close_festival', { p_festival_id })`, throws on `error`, then `syncCatalog()`), `reopenFestival(festivalId: string): Promise<void>` (same with `reopen_festival`). Both throw `Error('offline')` when `navigator.onLine` is false. `setActiveFestival` additionally throws `Error('Festival is closed')` if the fetched row has `closed_at`.

- [ ] **Step 1: Write failing tests.** `closeFestival` calls the RPC with `{ p_festival_id: 'f1' }` then refreshes the catalog; propagates an RPC error message (`badges_not_consolidated`); throws `offline` when offline and makes no RPC call. `reopenFestival` mirrors it. `syncCatalog` result includes `closed_at`. `setActiveFestival` rejects for a closed row and does not call `setActiveFestivalId`.
- [ ] **Step 2: Run** `rtk npx vitest run src/__tests__/festivalsRepository.test.ts`. Expected: new tests FAIL.
- [ ] **Step 3: Implement** as specified.
- [ ] **Step 4: Run the file.** Expected: all PASS.
- [ ] **Step 5: Commit** `feat: festivals repository close/reopen`.

---

### Task 4: Client purge in `ActiveFestivalProvider`

**Files:**
- Modify: `src/repositories/festivals.ts` (add `purgeIfActiveClosed`)
- Modify: `src/components/festival/ActiveFestivalProvider.tsx`
- Test: `src/__tests__/festivalsRepository.test.ts` (purge unit tests), `src/__tests__/ActiveFestivalProvider.closed.test.tsx` (new)

**Interfaces:**
- Consumes: `isClosed`, `openFestivals`, `closedFestivals` (Task 2); `runReconnectSync(userId: string): Promise<number>` from `src/lib/syncCoordinator.ts`; `clearActiveFestivalPack`, `clearActiveFestivalId` from `src/lib/db/festivals`.
- Produces: `purgeIfActiveClosed(userId: string, catalog: Festival[]): Promise<boolean>` — returns `true` when a purge happened. Context gains `closedCatalog: Festival[]`; `catalog` becomes open Festivals only.

- [ ] **Step 1: Write failing tests for `purgeIfActiveClosed`:**
  - active id not in catalog or Festival open → returns `false`, nothing cleared.
  - active Festival closed + online → calls `runReconnectSync(userId)` **before** `clearActiveFestivalPack`, then `clearActiveFestivalId`, then updates `users.active_festival_id` to `null`; returns `true`.
  - active Festival closed + offline → returns `false`, nothing cleared, no sync call (Review Focus 2).
  - `runReconnectSync` throws → returns `false`, nothing cleared.
  - Memberships for the closed Festival are left alone (server data stays).
- [ ] **Step 2: Write failing provider test:** with a catalog `[open A, closed B]` and active id `B`, after hydrate: `catalog` is `[A]`, `closedCatalog` is `[B]`, `activeFestivalId` is `null`, `festival` is `null`. With no other membership, `ready` is `true` and `memberships` still lists B (Review Focus 3).
- [ ] **Step 3: Run** both files. Expected: FAIL.
- [ ] **Step 4: Implement.** In `hydrate`, after the catalog/membership sync and before reconciling the server active id: call `purgeIfActiveClosed`; if it returns `true` set `activeId = null`. Skip the server-active reconcile `setActiveFestival` if the server id points at a closed Festival (treat as `null`). Expose `openFestivals(nextCatalog)` as `catalog` and `closedFestivals(nextCatalog)` as `closedCatalog`; keep the IDB catalog unfiltered. Also filter closed Festivals out of `memberships`-derived UI only where consumers join memberships to catalog (verify `FestivalsPage` and `FestivalSwitcher` use `catalog`, so no change is expected).
- [ ] **Step 5: Run both files + `FestivalGate.test.tsx`.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: purge closed Active Festival pack on sync`.

---

### Task 5: Godlike admin UI + copy

**Files:**
- Create: `src/components/profile/CloseFestivalSection.tsx`
- Modify: `src/components/profile/GodlikeAdminPanel.tsx` (mount next to `ConsolidateBadgesSection`)
- Modify: `src/i18n/GodlikeAdmin_br.json`, `_en.json`, `_es.json`, `_de.json`
- Test: `src/__tests__/CloseFestivalSection.test.tsx`

**Interfaces:**
- Consumes: `useActiveFestival()` for `catalog` and `closedCatalog` (Task 4), `festivalsRepository.closeFestival` / `reopenFestival` (Task 3).
- Produces: `CloseFestivalSection({ t })` with the same `t` prop shape as `ConsolidateBadgesSection`. New i18n keys: `closeFestivalTitle`, `closeFestivalDescription`, `closeFestivalAction`, `closeFestivalConfirm`, `closeFestivalClosedHeading`, `closeFestivalReopen`, `closeFestivalErrorNotEnded`, `closeFestivalErrorNotConsolidated`, `closeFestivalErrorOffline`, `closeFestivalErrorGeneric`.

- [ ] **Step 1: Write failing tests.** Lists open Festivals whose `ends_at` is in the past with a Close button; Close opens a confirmation `Modal`; confirming calls `closeFestival(id)`. RPC error `badges_not_consolidated` renders `closeFestivalErrorNotConsolidated`; `festival_not_ended` renders the not-ended copy; offline shows the offline copy. Closed list renders each with Reopen, which calls `reopenFestival(id)`. Nothing renders for a Festival that has not ended. Render only for godlike (the panel already gates this; test the section itself assumes godlike).
- [ ] **Step 2: Run** `rtk npx vitest run src/__tests__/CloseFestivalSection.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the component following `ConsolidateBadgesSection` (confirm `Modal`, inline error text, `styles` from `ProfilePage.module.css`). Add the keys in all four JSON files; copy says vira-latas wherever it mentions users (the confirm text says closing hides the Festival from all vira-latas and removes it from their devices, keeping badges). Add an i18n completeness check if one exists for `GodlikeAdmin_*.json` (run the existing i18n test).
- [ ] **Step 4: Run the test + existing i18n tests.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: godlike close/reopen festival section`.

---

### Task 6: Docs, DS, version, verification

**Files:**
- Modify: `docs/ai-wiki/{domain-model,supabase-schema,sync-engine,routes}.md`, `docs/ai-wiki/changelog.md`, `PHASES.md` only if the user assigns a phase number (ask; do not invent one), `public/vira-lata-ds.html` + `#ds-manifest` (new admin section), `src/version.ts` (minor bump per release rules).

- [ ] **Step 1: Run the `wiki-curator` agent** for the pages above; include the temporary slug-based guard and its Phase 52 replacement note.
- [ ] **Step 2: Run** `rtk npm run build` and `rtk npm test`. Expected: both green.
- [ ] **Step 3: Run** `rtk grep -r "ANTHROPIC\|sk-" src/`. Expected: no matches.
- [ ] **Step 4: Commit** `docs: close-festival wiki, DS, changelog`.
- [ ] **Step 5: Hand the migration to the user** with the exact file path to apply; do not run `supabase db push`.

---

## Self-Review

- **Spec coverage:** `closed_at` + godlike-only write (T1); guard ended + consolidated (T1); hidden from list (T2, T4); client purge incl. Active redirect and queued-write safety (T4); badges untouched (Global Constraints); reopen (T1, T3, T5); 4-language copy (T5); docs (T6).
- **Deviation from spec, flagged:** the spec said RLS would hide closed rows from normal users. This plan keeps the festivals SELECT policy and filters client-side, because a hidden row is indistinguishable from "offline" and would give clients no reliable purge signal. Join on a closed Festival is blocked by the membership insert policy and `setActiveFestival`.
- **Type consistency:** `closed_at: string | null` on `Festival`; helpers take `Festival[]`; RPC param `p_festival_id` used identically in T1/T3.
