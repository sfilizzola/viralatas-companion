# Jungle Stage Go-Live — Design Spec

**Date:** 2026-07-07  
**Status:** Approved (brainstorming)  
**Goal:** When Wacken publishes Welcome to the Jungle in the official running order, CLI and godlike remote sync can fill confirmed slots automatically. When Jungle is absent from the feed, the app continues to show nothing for that stage.

---

## Decisions (locked)

| Topic | Choice |
|-------|--------|
| Apply path | Laptop CLI **and** godlike phone sync — identical behavior |
| Visibility | Show only slots with a **confirmed band name** in the official feed |
| Times | **`docs/ai-wiki/stages.md`** grid (operator confirms `Confirmed = YES` before apply) |
| Slot ID mapping | **Chronological** global counter per abbrev — same as FAS/WAK/etc. |
| Approach | **Feed-gated auto-enable** (Approach 1) |

---

## Problem

Today Jungle is invisible in the app because:

1. `bands.ts` omits all `JUN1`–`JUN8` rows (`Name = TBD` in `lineup.md`).
2. `STAGE_UID_TO_ABBREV` has no Jungle mapping — events are dropped at filter time.
3. `isJungleSlot()` permanently skips JUN slots in diff, patch, and remote plan builders.

This is correct while Wacken has not published Jungle. It breaks the moment Jungle appears in `events-concert.json` unless an operator hand-edits multiple files under festival pressure.

---

## Success criteria

1. **Feed absent:** Zero Jungle events in official JSON → no JUN bands in DB, nothing on `/schedule`. No regression.
2. **Feed partial:** e.g. 3 confirmed Jungle bands → exactly 3 bands appear; official TBD slots stay hidden.
3. **CLI parity:** `lineup:check-official` → `--lineup` → `--complete` → `seed:bands:sync --apply` produces the same DB state as godlike preview + apply for the same feed snapshot.
4. **Picks preserved:** UPDATE and blocked-DELETE rules unchanged for existing bands.
5. **No UI work:** Schedule/filter/stage colors already support `"Welcome to the Jungle"`.

---

## Architecture

### Feed-gated policy

Replace the permanent `isJungleSlot()` skip with a conditional gate:

```typescript
function jungleIsPublished(official: Map<string, OfficialSlot>): boolean {
  for (const [slotId, slot] of official) {
    if (!slotId.startsWith('JUN')) continue;
    if (slot.status === 'CONFIRMED' && slot.name.trim() !== '') return true;
  }
  return false;
}

function isPolicySkippedSlot(slotId: string, official: Map<string, OfficialSlot>): boolean {
  if (OVERRIDE_SLOT_IDS.has(slotId)) return true; // HAR13
  if (slotId.startsWith('JUN') && !jungleIsPublished(official)) return true;
  return false;
}
```

- **`jungleIsPublished` = false:** JUN behaves exactly as today (wiki placeholders only; no sync).
- **`jungleIsPublished` = true:** JUN flows through the same pipeline as other camping stages.

### Stage UID resolution

Do **not** hardcode a Jungle `stage.uid`. Resolve at fetch time from `stages.json`:

- Match stage title against a normalized pattern (e.g. `welcome to the jungle`, `jungle`).
- Map matched UID → abbrev `JUN` in `buildOfficialSlots`.

Falls back to current behavior (no JUN events) if the stage is not in `stages.json`.

### Slot ID assignment

Unchanged: sort filtered Jungle events by `start` ascending; assign `JUN1`, `JUN2`, … globally across all festival days. Matches existing `buildOfficialSlots` logic and wiki `JUN1`–`JUN8` ordering in `stages.md`.

### Field sources for Jungle rows

| Field | Source |
|-------|--------|
| `slot_id` | Official chronological counter |
| `name` | Official JSON (CONFIRMED only) |
| `image_url` | Official JSON (same patch rules as other stages) |
| `stage` | `"Welcome to the Jungle"` |
| `start_time` / `end_time` | **`JUN_SLOT_TIMES[slot_id]`** from `stages.md` grid |
| `genre` | `"Metal"` fallback (`TBD_GENRE` in seed) |
| `category` | `"band"` |

**Jungle-only time override:** `officialRowToDbFields` (and seed row generator) use `stages.md` times for `JUN*` when building INSERT/UPDATE targets. Other stages keep official unix timestamps for UPDATE drift detection.

### INSERT eligibility

A JUN slot is inserted only when:

1. `jungleIsPublished(official)` is true, **and**
2. Official slot `status === 'CONFIRMED'` with a non-empty band name, **and**
3. `!isDroppedTbdOfficialSlot(official)` (name ≠ `TBD`), **and**
4. No existing DB row for that `slot_id`.

Official TBD / empty Jungle slots are never inserted — same policy as other `Name=TBD` slots.

---

## Components

### `src/lib/lineup-official-source.ts`

- Add dynamic JUN stage UID resolution in `buildOfficialSlots`.
- Add `jungleIsPublished`, replace `isJungleSlot` skip with `isPolicySkippedSlot(slotId, official)`.
- Add `JUN_SLOT_TIMES: Record<string, { start: string; end: string }>` — ISO timestamps keyed by `JUN1`…`JUN8`, values taken from `stages.md` Day 1–4 Jungle tables (single source; document sync obligation when `stages.md` times change).
- Update `computeDiff`, `targetWikiSlot`, `patchBandsTsContent` to use conditional skip.
- Add `generateBandsTsRowsForJungle(patches, existingContent)` — append new single-line seed entries for confirmed JUN slots missing from `bands.ts`.

### `src/lib/lineup-remote-plan.ts`

- Replace `isPolicySkippedSlot(slotId)` with `(slotId, officialSlots)`.
- For `JUN*` INSERT/UPDATE targets: apply `JUN_SLOT_TIMES` override after `officialRowToDbFields`.
- INSERT bucket: confirmed JUN slots when published; skip TBD.

### `supabase/seed/lineup-check-official.ts`

- `--complete` mode: after lineup.md write, call jungle row generator when patches include new JUN slots.
- Preview new `bands.ts` lines before confirm (same y/N gate).

### `supabase/seed/bands-sync.ts`

- No logic change — INSERTs flow from new `bands.ts` rows via existing plan builder.
- Update `EXPECTED_BAND_COUNT` / `assertSeedIntegrity` to accept dynamic count (187 + N confirmed JUN rows) or derive expected count from seed array length.

### Tests

| File | Cases |
|------|-------|
| `lineup-official-source.test.ts` | `jungleIsPublished` false → JUN skipped; true → diff produces patches; stage UID resolution from title |
| `lineup-remote-plan.test.ts` | JUN INSERT when published + confirmed; no INSERT when unpublished; no INSERT for official TBD; times from `JUN_SLOT_TIMES` not official unix |
| Parity fixture | Same official map → CLI diff plan matches remote `buildLineupPlan` INSERT/UPDATE set |

### Wiki (committed truth after ship)

- `docs/ai-wiki/lineup-official-source.md` — replace “JUN wiki-only forever” with feed-gated policy.
- `docs/ai-wiki/lineup-sync.md` — Jungle go-live operator sequence.
- `docs/ai-wiki/changelog.md` — on implementation.

---

## Operator workflows

### Pre-festival (laptop)

```bash
npm run lineup:check-official
# Review JUN* diffs — only if jungleIsPublished

# Ensure stages.md Jungle slots Confirmed = YES

npm run lineup:check-official -- --lineup
npm run lineup:check-official -- --complete
npm run seed:bands:sync
npm run seed:bands:sync -- --apply
```

### Infield (godlike, no laptop)

1. `/profile` → Lineup sync → **Check official lineup**
2. Review JUN INSERT rows in preview
3. **Apply to production**
4. Vira-latas refresh on next load (`cache_version` bump)

### Post-festival reconcile

```bash
npm run lineup:check-official -- --complete
npm run seed:bands:sync   # dry-run should be empty
```

---

## Edge cases

| Scenario | Behavior |
|----------|----------|
| No Jungle in official feed | Hidden — identical to today |
| Jungle in feed, all slots TBD | `jungleIsPublished` false → hidden |
| 3 confirmed, 5 TBD in feed | 3 INSERTs; 5 skipped |
| Official order ≠ wiki slot identity | Diff flags name mismatch on affected `slot_id`; operator fixes `lineup.md` before apply |
| Jungle slot removed after publish | DELETE in plan; blocked if picks exist |
| `stages.md` times still `Confirmed = NO` | Warn in preview; apply still uses grid times (operator responsibility) |
| Wacken publishes ≠ 8 slots | Only confirmed slots with matching chronological `JUNn` are inserted; wiki rows for unpublished slots stay TBD in `lineup.md` |

---

## Out of scope

- Auto-updating `stages.md` from official JSON times (operator confirms grid first).
- Metal Battle on Jungle stage.
- UI badge or announcement when Jungle goes live.
- CI-triggered sync.

---

## Risks

| Risk | Mitigation |
|------|------------|
| Slot ID misalignment vs wiki | Chronological order + diff preview before any write |
| `JUN_SLOT_TIMES` drift from `stages.md` | Document: update constant when grid changes; optional future parser |
| Unknown Jungle `stage.uid` before publish | Title-based resolution from `stages.json` |
| Partial publish confuses vira-latas | Only confirmed names shown — no empty placeholders |

---

**Approved by:** sfilizzola (2026-07-07, brainstorming session)
