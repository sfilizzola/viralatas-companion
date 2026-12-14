# Jungle as a normal stage — Design

**Date:** 2026-07-16  
**Status:** Approved (brainstorming)  
**Supersedes:** FUTURE_IDEAS Idea 5 (feed-gated Jungle go-live) — cancelled for this work

## Goal

Treat **Welcome to the Jungle** like every other camping stage in lineup tooling: official JSON → wiki/seed → DB (CLI) and official JSON → DB (godlike), with the same slot-id, TBD, and image rules as Faster/Harder/etc.

## Locked decisions

| Topic | Choice |
|-------|--------|
| Approach | Minimal “same as other stages” — no feed-gate |
| Stage map | Official `stages.json` uid **13** → abbrev `JUN` |
| Day filter | Existing `WACKEN_2026_DAY_UIDS` = `{34,35,36,37}` only (Wed–Sat). Sun/Mon/Tue Jungle events stay ignored |
| Slot IDs | Official chronological counter → **JUN1–JUN12** (not wiki’s old JUN1–JUN14) |
| Picks on cutover | Accept pick loss on affected JUN rows (no MOVE / pick-repoint) |
| Ceremony override | **HAR13** only — Jungle is not policy-skipped |
| TBD policy | Unchanged: `Name=TBD` may live in `lineup.md`; omit from `bands.ts` / sync INSERT (`isDroppedTbdOfficialSlot`) |
| Work order | **Docs first**, then code + seed + prod sync |
| UI | None — schedule/stage colors already support Jungle |

## Current problem

Official feed already publishes Jungle (uid 13, 12 Wed–Sat sets). Wiki and `bands.ts` already contain Jungle rows, but code still hard-skips all `JUN*` via `isJungleSlot`, so `lineup:check-official` and godlike remote plan never compare or patch Jungle. Slot numbering has also drifted (wiki JUN1–JUN14 with TBD gaps vs official JUN1–JUN12).

## Target official slots (Wed–Sat feed snapshot used in design)

| Slot | Band |
|------|------|
| JUN1 | Thomas Nicholas Band |
| JUN2 | Acoustic Steel |
| JUN3 | Vika Goes Wild |
| JUN4 | Alien Rockin Explosion |
| JUN5 | Mambo Kurt |
| JUN6 | System of a Down by Anett & Livi Acoustic + Radó Éden |
| JUN7 | Alien Rockin Explosion |
| JUN8 | Dovydas |
| JUN9 | Mambo Kurt |
| JUN10 | Alien Rockin Explosion |
| JUN11 | Mambo Kurt |
| JUN12 | Alien Rockin Explosion |

**Removed from our lineage:** old JUN13/JUN14 rows; empty JUN9/JUN10 TBD placeholders; **Maschine's Late Night Show** (not in Wed–Sat official feed).

Re-fetch at implement time — if the feed changed, use the live official list with the same rules.

## Architecture

```
wacken events-concert.json + stages.json
  → buildOfficialSlots (STAGE_UID_TO_ABBREV includes 13→JUN)
  → CLI: computeDiff / patch lineup.md + bands.ts
  → CLI: seed:bands:sync  OR  godlike: buildLineupPlan / applyLineupPlan
```

No new modules. No `jungleIsPublished`. Jungle uses the same paths as FAS/LOU/etc.

### Policy after change

| Slot / case | Behavior |
|-------------|----------|
| JUN* (Wed–Sat in feed) | Compared, patched, planned, applied like any stage |
| Jungle on day uid 31–33 | Filtered out before slot build (same day gate as other stages) |
| HAR13 | Still override / ceremony |
| Official `Name=TBD` | No seed INSERT (existing helper) |

## Phase 1 — Documentation

Update committed wiki so Jungle is described as a normal confirmed stage:

- `docs/ai-wiki/lineup-official-source.md` — remove “JUN wiki-only / not in feed”; document uid 13 → JUN; JUN participates in check/`--complete`
- `docs/ai-wiki/lineup-sync.md` — remove Jungle exclusion from script policy
- `docs/ai-wiki/flows/lineup-remote-sync.md` — note Jungle is not policy-skipped
- `docs/ai-wiki/lineup.md` — rewrite Jungle day tables to JUN1–JUN12; update source notes / summary / last-updated
- `docs/ai-wiki/stages.md` — slot range JUN1–JUN12; Day 3 = three slots; Day 4 = JUN11–JUN12; times aligned to official (local festival clock, same convention as other stages)
- `docs/ai-wiki/changelog.md` — dated entry when shipping
- `FUTURE_IDEAS.md` Idea 5 — mark **cancelled / superseded** by this design (do not implement feed-gate)

## Phase 2 — Code + seed + prod

### Code touchpoints

| File | Change |
|------|--------|
| `src/lib/lineup-official-source.ts` | Add `13: 'JUN'`; delete `isJungleSlot` and all call sites; remove `skippedJungle` from `DiffResult` and from `formatDiffReport` |
| `src/lib/lineup-remote-plan.ts` | `isPolicySkippedSlot` = `OVERRIDE_SLOT_IDS` only (no Jungle) |
| Tests (`lineup-official-source`, `lineup-remote-plan`) | Expect JUN compared/updated; HAR13 still skipped; drop assertions about Jungle skip banner |
| `supabase/seed/bands.ts` | Twelve confirmed JUN rows matching wiki (swap/renumber in place; row count stays **199** unless feed differs); drop JUN13/JUN14 and Maschine's; Dovydas at JUN8; fix comments |

### Operator apply

1. After docs + code + seed edits: `npm run lineup:check-official` → expect in sync (or only intentional leftover diffs)
2. `npm run seed:bands:sync` dry-run → review DELETE/UPDATE/INSERT (expect DELETE of obsolete JUN slot_ids / Maschine's; INSERT/UPDATE for Dovydas renumber)
3. `npm run seed:bands:sync -- --apply` — picks on deleted JUN band ids may be lost (accepted)
4. Godlike preview should agree with CLI when prod matches seed

Deploy Edge Function `lineup-sync` if shared `src/lib` changes require it for godlike parity in prod.

## Error handling / safety

- No new safety rails beyond existing sync (NULL `slot_id` abort, HAR13 override, TBD skip, blocked deletes for non-JUN cases)
- Cutover explicitly allows JUN pick loss — do not block on JUN pick counts
- Production still has no PITR — operator confirms `--apply` knowingly

## Testing

- Unit: official slot build includes Jungle when uid 13 present; `computeDiff` patches JUN name/image; remote plan UPDATEs JUN (does not skip)
- Unit: HAR13 still skipped
- Manual: `lineup:check-official` no longer prints “Jungle placeholders not compared”
- Manual: sync dry-run then apply; `/schedule` shows Dovydas / twelve Jungle bands

## Out of scope

- Feed-gated auto-enable / `jungleIsPublished` / `jungle-slot-times.ts` from Idea 5
- Pick MOVE / `seed:bands:move` for Jungle renumber
- Importing Sun/Mon/Tue Jungle concerts
- New UI or stage-color work

## Success criteria

1. Docs state Jungle is a normal stage (uid 13, compared like others)
2. `lineup:check-official` compares JUN and reports real diffs (no Jungle skip banner)
3. Wiki + `bands.ts` + prod use official JUN1–JUN12
4. Godlike remote plan treats JUN like FAS (only HAR13 policy-skipped)
5. `rtk npm test` and `rtk npm run build` green
