# Badge history redesign ("Previously Achieved" → vest wall)

Date: 2026-12-14. Status: draft for approval. Size: project.

## Intent and why

The profile has a collapsible "Previously Achieved" section (`src/components/BadgeHistorySection.tsx`) listing consolidated badges from past festivals. Today it is a flat 4-column grid grouped by `festival_year`, with the heading hard-coded to "Achieved in Wacken {year}", rendered at 0.94 opacity in a 400px block that looks unlike the rest of the profile.

Vira-latas will accumulate badges from several festivals (not only Wacken, possibly more than one per year). They want to:
- see the section look like the rest of the app (mono uppercase headings, patch/vest aesthetic, dark mode),
- scan and navigate 30+ consolidated badges easily,
- not have the section open by default (bug: `useState(true)` at `BadgeHistorySection.tsx:37`).

## Goals

1. Section starts collapsed. Collapsed header shows a summary: title, total count, festival count, and a peek strip of up to 5 patch thumbnails.
2. Expanded: one consolidated **vest wall** of all patches, newest festival first, with a sticky **chip row** for filtering: `ALL` + one chip per festival (name + short year + count). Tapping a chip filters the wall; `ALL` is the default.
3. Each patch keeps a small year chip; tapping a patch opens the existing `BadgeDetailModal`, which should additionally show the festival name.
4. Festival identity (name) is stored on each history row so it works offline and after a festival is closed and its local pack is purged.
5. Visual match with the app: use existing tokens (`--font-mono`, `--s-*`, `--text*`), existing `src/ui` primitives (`Chip`, `Collapsible` where they fit) and the current patch visuals (`PatchTile`). Dark mode is mandatory.

## Non-goals

- No change to how badges are earned or evaluated.
- No timeline/shelf layouts (directions A and C were considered and rejected).
- No change to the live vest (`BadgesDisplay`).
- No search box, sorting options or per-badge stats.

## Anti-goals (a failure even if it technically works)

- Any UI read that depends on Supabase or the festival catalog instead of IndexedDB (offline-first rule).
- Losing or mislabelling existing history rows during migration.
- Decorative noise: no icon on every heading, no card-in-card containers, no gradients.

## Constraints

- Offline-first: `UI → IndexedDB ↔ sync ↔ Supabase`. History is read via `badgeHistoryRepository.loadLocal`.
- Production DB has no point-in-time restore. The migration must be **additive only** (new columns with defaults + one backfill-safe change of the unique key). It is written but **never applied by the agent**; the user applies it. `supabase db push` and `supabase db reset` are denied.
- Closing a festival drops its pack and catalog entry from clients ("consolidated badges stay"), so names cannot be resolved from the festival catalog.
- IndexedDB store `user_badge_history` has keyPath `[user_id, festival_year, slug]`; changing the key needs a DB version bump (currently 15) with a rebuild of the store, and history is re-fetchable from Supabase, so dropping and refilling the store on upgrade is acceptable.
- Copy: "vira-latas", not "crew". i18n in all four languages (`ProfilePage_{br,en,es,de}.json` as present).
- Project rules: update wiki pages, `docs/ai-wiki/changelog.md`, `public/vira-lata-ds.html` and its `#ds-manifest` after the UI change; `migration-validator` agent for the migration; `edge-function-reviewer` for the function; `offline-sync-auditor` for `src/lib/db` and repository changes.

## Approaches considered

1. **Denormalised festival columns on the history row (chosen).** Add `festival_slug` (the **Festival's own slug**, e.g. `wacken-2026`) and `festival_name` to `user_badge_history`; backfill existing rows as `wacken-{festival_year}` / `Wacken {festival_year}`; unique key is `(user_id, festival_slug, slug)`; the edge function fills them. Correct for several festivals per year, works offline and after closure. Costs a migration, an edge-function change and a types regen.
2. **Only a `festival_id`, name resolved from the catalog.** Rejected: closed festivals leave the client catalog, so names would vanish offline, breaking the offline-first rule.
3. **Stay year-only with "Wacken" hard-coded.** Rejected: cannot separate two festivals in one year; only postpones the problem.

Layout directions considered: A "festival shelves", **B "vest wall" with filter chips (chosen)**, C "timeline spine". B chosen for fastest scanning of 30+ patches and one-tap navigation.

## Design

### Data model

`user_badge_history` (new migration, additive):
- `festival_slug text not null` (equals `festivals.slug`, e.g. `wacken-2026`; a history row belongs to one **Festival** as defined in `CONTEXT.md`, never to a brand stem)
- `festival_name text not null` (e.g. `Wacken 2026` for backfilled rows; `festivals.name` for new ones)
- Columns are added nullable, backfilled with an `UPDATE` (`'wacken-' || festival_year`, `'Wacken ' || festival_year`; all pre-existing history is Wacken), then set `not null` with **no defaults**, so any insert path that forgets the fields fails loudly instead of being silently mislabelled. The edge function is the only writer today; the godlike "manage" RLS policy still allows manual inserts, which must then name the festival.
- `close_festival(uuid)` is replaced (`create or replace`, same signature and grants) so its "badges consolidated" guard checks `h.festival_slug = f.slug` instead of year only, so rows of another Festival of the same year cannot let this one be closed. The temporary `f.slug <> 'wacken-' || v_year` restriction stays until Phase 52. No regex or stem mapping is needed because history stores the full Festival slug.
- Replace unique `(user_id, festival_year, slug)` with `(user_id, festival_slug, slug)`. `festival_year` stays as data (ordering, year chip).
- Index on `(user_id, festival_slug, festival_year)` is optional; builder decides.
- Keep RLS unchanged.

A festival "group" on the client = `festival_slug`; its chip label = `festival_name` (e.g. `Wacken 2026`), truncated with ellipsis when long. Two different Festivals in the same year are two groups.

Regenerate `src/lib/supabase.types.ts` and update `UserBadgeHistory` in `src/types/index.ts` (new fields required on read; treat missing as `wacken` for rows cached before the upgrade).

### Edge function `consolidate-year-badges`

- Request gains optional `festivalSlug`, the full Festival slug (default `'wacken-' + year`, preserving today's behaviour and the existing admin UI). **It is a label only.** Badge evaluation stays exactly as today (global bands/picks/presence, filtered by `badge.year === year`). Real per-festival scoring of inputs is Phase 52 (see the TEMPORARY comment in `close_festival`) and is out of scope; this change makes the *storage and UI* multi-festival-ready, not the badge engine. Consolidating two festivals of the same year before Phase 52 is not supported and the wiki must say so.
- Looks up `festivals.name` where `slug = festivalSlug`; if no row, falls back to a title-cased slug (`wacken-2026` becomes `Wacken 2026`).
- Upserts rows with `festival_slug`, `festival_name`, `onConflict: 'user_id,festival_slug,slug'`.
- Godlike-only guard and dry-run behaviour unchanged. The admin `ConsolidateBadgesSection` keeps working with the default; adding a festival picker to it is out of scope (builder may leave a TODO in the wiki).

### Local DB

- Bump `DB_VERSION` 15 → 16. In `upgradeDatabase`, delete and recreate `user_badge_history` with keyPath `[user_id, festival_slug, slug]` and the `by_user` index; data is refilled by `syncFromRemote`.
- Update `replaceUserBadgeHistory` delete key and the `ViralatasDB` type; archive-preview seeding (`seedLocalPreview`, `archivePreviewSeed.test.ts`) must produce rows with the new fields.

### UI

`BadgeHistorySection` (rewritten, same props `userId`):
- State: `open` (default `false`), `selectedGroupKey` (default `all`), `selectedBadge`.
- Collapsed header (button, `aria-expanded`): `PREVIOUSLY ACHIEVED · {n}` + `{k} FESTIVALS` in mono, thumbnail peek strip (max 5, most recent first), chevron. No "expand/collapse" hint text needed, but keep an accessible label.
- Expanded body: sticky chip row (horizontally scrollable, `ALL` first, then groups newest first, with counts), then the wall: patch grid wrapping the available width (not the fixed 4×48px), patches ordered newest festival first. Filtering never reorders within a festival.
- When a filter is active the wall shows only that group; no group headings needed. When `ALL` is active, a thin mono label divides festivals inside the wall so the festival is readable without tapping (builder's call on exact treatment).
- If only one group exists, hide the chip row and show the wall directly.
- Section still renders nothing while loading or with zero rows.
- `BadgeDetailModal` receives an optional `festivalLabel` prop and shows it for history badges.
- Styling uses tokens from the design system; remove the `opacity: 0.94` and fixed 400px block feel in favour of the same section width/padding used by neighbouring profile sections. Touch targets: chips and patches ≥ 44px hit area.
- Strings: replace `badgeHistoryYear` ("Achieved in Wacken {year}") with festival-name-based copy; add keys for the festivals count, filter label (`ALL`) and aria labels, in every language file present.

### Tests

- Grouping/filtering logic extracted as a pure helper and unit-tested (two festivals in one year, legacy row defaults, single-group hides chips, ordering).
- Component tests: starts collapsed; expand shows wall; chip filters; modal opens with festival label.
- Update `badgeHistoryRepository.test.ts`, `db.test.ts`, `archivePreviewSeed.test.ts` for the new key/fields; migration invariants test following `festivalClosedMigration.invariants.test.ts`.
- `rtk npm run build` and `rtk npm test` green.

### Docs

`docs/ai-wiki/badges.md` (and `domain-model.md` / `supabase-schema.md` / `sync-engine.md` as relevant), `docs/ai-wiki/changelog.md`, `public/vira-lata-ds.html` + `#ds-manifest` (new "history wall / festival chip" component), and a version bump in `src/version.ts` per release rules.

## Decisions made by the assistant (calls to check)

- Festival identity stored as the Festival's own `festival_slug` + `festival_name` (not a `festival_id` FK) because old festivals may have no `festivals` row and the name must survive closure. Decided in the grill session: history belongs to a **Festival**, not to a brand plus a year.
- The edge function default is `'wacken-' + year`, and backfilled rows use the same form, since all existing history is Wacken.
- Rebuild the IndexedDB store on upgrade instead of migrating records in place (data is re-syncable).
- Admin consolidate UI is not extended with a festival picker in this change.
- `festivalSlug` is label-only; badge scoring per festival stays Phase 52 (reviewer question 1).
- `close_festival` guard is updated to compare the full Festival slug, and the columns have no defaults after backfill (reviewer questions 2 and 3).
- A locally cached history row with no festival fields (cached before the IndexedDB upgrade) is treated as `wacken-{festival_year}` / `Wacken {festival_year}`; the v16 upgrade empties the store anyway and `syncFromRemote` refills it, so this is only a transient fallback.
- Chip label collisions (identical names for different Festivals, long names): truncate with ellipsis at a sensible max width and append the slug only if two chips would otherwise be identical. Builder's detail.

## Left to the builder

Exact chip/wall visuals within the design-system tokens, in-wall festival dividers, index choices, test file layout, whether `Collapsible`/`Chip` primitives fit or a local variant is cleaner, version bump number.
