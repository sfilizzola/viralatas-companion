# Godlike Remote Lineup Sync — Design Spec

**Date:** 2026-07-07  
**Phase:** 46 (proposed)  
**Status:** Approved for planning  
**Author:** Brainstorming session (sfilizzola + agent)

---

## Problem

The operator lineup pipeline is laptop-only:

1. `npm run lineup:check-official` — fetch wacken.com JSON, diff vs `docs/ai-wiki/lineup.md`, optionally patch `lineup.md` and `supabase/seed/bands.ts`
2. `npm run seed:bands:sync` — dry-run then `--apply` to push seed changes to `public.bands` (requires `.env.local` service role)

During the festival (e.g. Tuesday at camping), Wacken may update the running order — band swap, time shift, slot relocation — but the operator may not have access to a computer. The app must be updatable from a phone with dry-run preview and explicit confirm before writing to production.

## Goal

A **godlike power** in the PWA: fetch official lineup, preview diff against production DB, apply non-destructive changes including **slot moves with pick migration**, bump `cache_version` so all vira-latas refresh on next load.

## Non-goals (v1)

- Writing `lineup.md` or `bands.ts` from the phone (post-festival laptop reconcile instead)
- GitHub Actions / CI trigger from the app
- Audit log table (`lineup_sync_log`) — deferred
- Push notifications to vira-latas after sync
- Realtime subscription on `bands`
- Auto-apply without explicit operator confirm

## Locked decisions

| Decision | Choice |
|----------|--------|
| Delivery surface | Option A — godlike section in PWA (`/profile`) |
| Scope | B — same-slot updates **plus** slot moves with automatic pick migration |
| Implementation | Shared plan module used by Edge Function (and eventually CLI alignment) |
| Move detection | Auto-detect CONFIRMED band relocations by `namesEquivalent`; show prominently in preview |
| Source of truth at apply time | Live wacken.com JSON vs `public.bands` (not local seed files) |

---

## User flow

```
Godlike opens /profile → Godlike Admin → Lineup Sync
    → [Check official lineup]
    → Preview report (dry-run, no writes)
    → Review updates / moves / inserts / deletes + pick impact
    → [Apply to production] (with extra friction for moves/deletes)
    → Success + cache_version bumped
```

**Post-festival reconcile** (documented, not automated):

```bash
npm run lineup:check-official -- --complete
npm run seed:bands:sync          # dry-run — should be empty
```

Brings git-tracked files back in sync with production.

---

## Architecture

```
┌─────────────────────────────────────┐
│  LineupSyncSection (GodlikeAdmin)   │
│  src/components/profile/            │
└──────────────┬──────────────────────┘
               │ supabase.functions.invoke('lineup-sync')
               ▼
┌─────────────────────────────────────┐
│  Edge Function: lineup-sync         │
│  supabase/functions/lineup-sync/    │
│  • godlike JWT gate                 │
│  • service role for DB              │
│  • actions: preview | apply         │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│  buildLineupPlan() — shared module  │
│  (new: src/lib/lineup-remote-plan.ts)│
│  • fetchOfficialSlots()             │
│  • loadDbBands()                    │
│  • classify plan buckets            │
│  • computePickImpact()            │
└─────────────────────────────────────┘
```

### Edge Function contract

**Auth:** Same pattern as `assign-badge` — verify JWT, load `users.role`, reject non-godlike with 403.

**`preview` request:**

```json
{ "action": "preview" }
```

**`preview` response:**

```json
{
  "ok": true,
  "fetchedAt": "2026-07-07T12:00:00.000Z",
  "planToken": "<signed-or-hashed token>",
  "planTokenExpiresAt": "2026-07-07T12:10:00.000Z",
  "summary": { "updates": 2, "moves": 1, "inserts": 0, "deletes": 0 },
  "report": "<human-readable multiline string>",
  "plan": { "updates": [], "moves": [], "inserts": [], "deletes": [] },
  "blockedDeletes": []
}
```

**`apply` request:**

```json
{
  "action": "apply",
  "planToken": "<from preview>",
  "confirmDeletes": false
}
```

When deletes have pick impact, `confirmDeletes: true` required (UI collects typed `DELETE` first).

**`apply` response:**

```json
{
  "ok": true,
  "applied": { "updates": 2, "moves": 1, "inserts": 0, "deletes": 0 },
  "cacheVersion": "42",
  "report": "<execution log>"
}
```

### Plan token

- Issued on `preview`; TTL **10 minutes**
- Payload: `base64(JSON({ hash, exp }))` — **no HMAC** in v1; integrity via apply-time revalidation + godlike JWT gate
- `hash` covers the **full** plan (applicable and blocked rows alike)
- **Single-use:** any successful apply (full or partial) consumes the token; operator must preview again before next apply
- `apply` re-fetches official JSON, rebuilds plan, compares hash to token payload
- If official feed changed since preview → reject with `plan_stale` error; operator must re-check
- **No DB revision gate** — concurrent godlike applies rely on operator discipline (same posture as CLI `bands-sync`)

**`apply` response (partial apply):**

```json
{
  "ok": true,
  "applied": { "updates": 3, "moves": 0, "inserts": 0, "deletes": 0 },
  "skipped": { "blockedMoves": 1, "blockedDeletes": 0 },
  "cacheVersion": "42",
  "report": "<execution log>"
}
```

---

## Plan buckets

### UPDATE

**When:** Same `slot_id` in DB and official feed; one or more metadata fields differ.

**Fields synced from official:** `name`, `stage`, `start_time`, `end_time`, `genre` (preserve DB if official has no genre), `image_url` (same policy as `lineup:check-official`), `category`.

**Time mapping:** Official `OfficialSlot.start` / `.end` Unix timestamps → ISO `timestamptz` for DB (same convention as `bands.ts` seed).

**Picks:** Preserved — row `id` unchanged.

### MOVE

**When:**

- DB row at slot **A** has a **CONFIRMED** band name matching official slot **B** (`namesEquivalent`)
- Official slot **A** has a **different** band (not the same name)
- Slots A and B differ
- Neither slot is `HAR13` or `JUN*`

**Not auto-moved:** `TBD`, `TDB MTB`, `CEREMONY` — treated as slot-level UPDATEs only (picks stay on `slot_id`).

**Blocked move:** When the destination slot's current band has picks or missed-band records and that displaced band is **not** accounted for elsewhere in the same plan (no matching MOVE or DELETE for it), the move is detected but marked `blocked: true` — excluded from apply. Preview shows it in the report (`BLOCKED`) and an amber warning banner; it does **not** appear in the summary move chip count.

**`PlanMove` shape (preview snapshot):**

```typescript
{
  fromSlotId, toSlotId, fromBandId, toBandId, bandName,
  pickUserIds: string[],      // snapshotted from user_picks on fromBandId
  missedUserIds: string[],    // snapshotted from user_missed_bands on fromBandId
  fromPickCount, toPickCount,
  blocked: boolean,
  blockedReason?: string
}
```

**Execution** (extends `bands-move.ts` with deferred deletes + snapshotted repoints):

**MOVE phase (all moves, sorted by `fromSlotId`):**
1. For each non-blocked move: repoint snapshotted `pickUserIds` on `user_picks` (dedupe per `bands-move.ts`)
2. Repoint snapshotted `missedUserIds` on `user_missed_bands`
3. Repoint `live_band_test_config.band_id` from source to destination
4. UPDATE destination row metadata from official feed
5. **Do not DELETE source rows yet**

**After all moves complete:** DELETE source `bands` rows for executed moves

Snapshotted repoints prevent swap collisions (repointing only users who held the moving band at preview time, not all current pickers on a shared destination row).

**Slot swap (A↔B):** Plan may contain two MOVE entries; apply in deterministic `fromSlotId` lex order; deferred deletes make both moves safe in one apply.

### INSERT

**When:** Official camping slot has no matching DB row.

**Action:** INSERT new `bands` row with official metadata + `slot_id`.

### DELETE

**When:** DB row exists for a slot absent from official feed (excluding `HAR13`, `JUN*`).

**Default:** If `user_picks` or `user_missed_bands` count > 0 for that band → **excluded from apply** unless `confirmDeletes: true`.

**UI:** Show pick impact prominently; require typed `DELETE` before enabling apply with deletes.

### Apply order

```
MOVE repoints + destination UPDATEs (deferred deletes)
  → deferred MOVE source DELETEs
  → UPDATEs
  → INSERTs
  → DELETEs
```

**Partial apply:** Execute only non-blocked buckets. Blocked moves and blocked deletes (unless `confirmDeletes: true`) are skipped. `cache_version` still bumps if anything applied. Success UI shows applied and skipped counts separately. Operator must preview again before next apply.

**Mid-apply failure:** Best-effort sequential (same as CLI `bands-sync`) — completed writes stand; error returned; operator re-previews; idempotent re-apply for already-synced rows.

Matches risk profile of `bands-sync` (destructive last).

### Policy parity with CLI

Reuse from `src/lib/lineup-official-source.ts`:

- `OVERRIDE_SLOT_IDS` (`HAR13`) — never auto-patched
- `isJungleSlot` (`JUN*`) — excluded from compare/apply
- Camping stages filter (exclude LGH Clubstage uid 21)
- `namesEquivalent`, `imagesEquivalent`
- Image patch only on newly confirmed or identity-changing slots

---

## Godlike UI — `LineupSyncSection`

**Locked layout (2026-07-07):** **Option A — Ops strip** + **light B** confirm friction. No bottom sheet, no full wizard, no per-move ack cards.

**Location:** `GodlikeAdminPanel.tsx` — **first section** inside the Godlike **Tools** collapsible, **above** `CacheResetSection` (festival-critical ops before cache wipe).

**Visual shell:** Amber godlike panel — same family as Metal Place (`--role-godlike` border/bg). New CSS module class `.lineupSyncSection` in `ProfilePage.module.css` (mirror `.metalPlaceSection` structure).

**Title:** `Lineup sync` (plain text; optional leading icon only if DS already uses emoji in sibling sections — prefer no new emoji).

**i18n:** `useGodlikeAdminI18n()` — add keys to godlike admin locale files (br, en, es, de).

**DS:** Add section to `public/vira-lata-ds.html` godlike admin manifest entry.

### Layout (Ops strip)

Single self-contained panel (~400px godlike width). No second page.

```
┌─ Lineup sync ─────────────────────────────┐
│ Description (muted, 0.78rem)              │
│ Last checked: … (localStorage, optional)  │
│                                           │
│ [ Check official lineup ]  full-width     │
│                                           │
│ ── preview only ──                        │
│ 2 upd · 1 move · 0 ins · 0 del  (chips)  │
│ ┌ scroll report max ~240px ────────────┐  │
│ │ MOVE rows: amber left accent         │  │
│ │ DELETE rows: red accent              │  │
│ │ UPDATE/INSERT: default elevated bg   │  │
│ └──────────────────────────────────────┘  │
│ ▼ Review details (accordion, collapsed    │  │  ← light B: optional expand
│   by default if report > 6 lines)         │  │     duplicates scroll area
│ ⚠ Move warning banner (if moves > 0)      │  │
│ [ type DELETE ] (if blocked deletes)      │  │
│ [ Apply to production ]  saveButton       │  │
└───────────────────────────────────────────┘
```

**Summary chips:** Applicable counts only — what Apply will execute. `N updates · N moves · N inserts · N deletes`; omit zero buckets. **Blocked** moves/deletes do **not** increment chips; they appear in warning banners and report `BLOCKED` lines only.

**Report area:** `font-family: var(--font-mono)`; `font-size: 11–12px`; `max-height: 240px`; `overflow-y: auto`. Server `report` string is primary content; optional client-side row coloring by parsing line prefixes (`MOVE`, `DELETE`, etc.) if structured `plan` JSON is also returned.

**Accordion (light B):** When preview has content, show collapsed **「Review details」** chevron below chips. Collapsed = chips + warnings + Apply only (report hidden). Expanded = same scroll report visible. Default **collapsed** when `updates + moves + inserts + deletes > 3`; else expanded. Reduces first-hit overwhelm on phone without a wizard step.

### UI states

| State | UI |
|-------|-----|
| Idle | "Check official lineup" CTA; optional "Last checked" from `localStorage` |
| Loading | Spinner + "Fetching Wacken running order…" |
| In sync | Green message — no apply button |
| Preview | Applicable summary chips; blocked warnings; scrollable report; apply CTA |
| Applying | Disabled controls + progress |
| Success | Applied counts + skipped counts (if any) + new `cache_version`; reload hint; nudge to re-check if skipped > 0 |
| Error | Network / godlike / stale plan / apply failure messages |

### Confirm friction

| Condition | Friction |
|-----------|----------|
| Plan has only UPDATEs/INSERTs | Single apply tap after preview (accordion may stay collapsed) |
| Plan has MOVEs (applicable) | Amber `⚠` warning banner above Apply + apply tap ("Picks will move between slots") |
| Plan has blocked MOVEs | Amber banner explaining blocked move(s); partial apply still runs safe buckets |
| Plan has DELETEs with picks | Red warning + text input; Apply disabled until `DELETE` typed exactly + `confirmDeletes: true` |

### Offline

If `!navigator.onLine`, disable check button with copy explaining network required.

---

## Safety rails

| Risk | Mitigation |
|------|------------|
| Accidental apply | Two-step: preview then apply; never auto-run |
| Non-godlike access | Edge Function 403 |
| Stale plan | `planToken` hash re-validation on apply |
| DELETE pick loss | Blocked by default; typed confirm |
| Displaced-band pick corruption | Blocked moves when destination picks unaccounted for |
| Partial apply failure | Post-condition checks; idempotent re-run (same as `bands-sync`) |
| Repo drift | Documented post-festival reconcile workflow |
| Wacken fetch failure | Abort preview; no DB writes |

---

## Shared module strategy

**New file:** `src/lib/lineup-remote-plan.ts`

**Exports:**

- `buildLineupPlan(dbBands, officialSlots): LineupPlan`
- `formatLineupPlanReport(plan): string`
- `hashLineupPlan(plan): string` (for plan token)
- `applyLineupPlan(supabase, plan, options): ApplyResult` (used by Edge Function; optionally refactor CLI later)

**Dependencies:** Reuse `fetchOfficialSlots`, `namesEquivalent`, `imagesEquivalent`, override rules from `lineup-official-source.ts`. Port move helpers from `bands-move.ts` into shared functions or importable module.

**Edge Function:** Import shared logic from `src/lib/` via relative path. Vitest remains behavioral contract. CI or `supabase functions serve` smoke catches import breakage. See `docs/adr/0001-lineup-sync-shared-plan-module.md`. Duplicate under `supabase/functions/` only as last resort if deploy blocks `src/` imports.

**CLI alignment (optional follow-up):** Refactor `bands-sync.ts` / `bands-move.ts` to call shared apply helpers — not required for Phase 46 ship but reduces drift long-term.

---

## Testing

### Unit (`src/__tests__/lineup-remote-plan.test.ts`)

- UPDATE: same slot, time/name change
- MOVE: CONFIRMED band relocates slot; picks repointed
- Slot swap: two moves with snapshotted repoints + deferred deletes
- Blocked move: destination picks, displaced band not in plan
- Partial apply: skips blocked move, applies UPDATEs
- Plan hash includes blocked rows
- Blocked move excluded from chip count
- INSERT: new official slot
- DELETE blocked when picks > 0
- DELETE allowed with confirm when picks = 0
- `HAR13` / `JUN*` skipped
- `TBD`/`TDB MTB` not auto-moved
- Empty plan when in sync
- Plan hash stable for same inputs

### Edge Function (integration or manual)

- Non-godlike → 403
- Preview → no DB mutation
- Apply → `cache_version` increments
- Stale token → error

### Manual operator checklist

1. Godlike login on prod/staging
2. Preview only — verify report matches expectation
3. Apply a harmless UPDATE (if available)
4. Verify pick count unchanged in SQL
5. Verify app shows updated band after reload / cache invalidation

---

## Phase 46 acceptance criteria

- [ ] `supabase/functions/lineup-sync/` — `preview` and `apply` actions, godlike-only
- [ ] `src/lib/lineup-remote-plan.ts` — plan builder with MOVE detection
- [ ] `LineupSyncSection` in godlike admin panel
- [ ] Pick migration semantics match `bands-move.ts`
- [ ] `cache_version` bump on successful apply
- [ ] Godlike admin i18n (4 locales)
- [ ] `public/vira-lata-ds.html` — Lineup Sync section documented
- [ ] `docs/ai-wiki/` — new flow page or extend `lineup-sync.md` + `changelog.md`
- [ ] `PHASES.md` — Phase 46 spec (when implementation starts)
- [ ] Unit tests for plan builder

---

## Cross-references

- `docs/ai-wiki/lineup-official-source.md` — fetch/filter/diff policy
- `docs/ai-wiki/lineup-sync.md` — CLI `seed:bands:sync` operator tooling
- `supabase/seed/bands-move.ts` — pick migration reference implementation
- `supabase/functions/assign-badge/index.ts` — godlike auth pattern
- `src/components/profile/GodlikeAdminPanel.tsx` — host panel

---

## Open questions

- _(none — UI locked Ops strip + light B, 2026-07-07)_
- _(apply semantics locked grill-with-docs session, 2026-07-07 — see CONTEXT.md + PHASES.md architectural notes)_
