# Metal Place — Multi-Window Configuration

**Date:** 2026-06-23  
**Status:** Approved (brainstorming)  
**Companion phase:** 44  
**Scope:** `viralatas-companion` only — admin app follow-up is out of scope.

---

## Problem

Metal Place is configured as a **single** festival day + time window on `metal_place_config` (`id = 1`). Real festivals need **multiple windows** across days, e.g.:

| Day | Start | End   |
|-----|-------|-------|
| D1  | 14:00 | 16:00 |
| D2  | 11:00 | 14:00 |
| D3  | 12:00 | 15:00 |

---

## Decisions (locked)

| Topic | Decision |
|-------|----------|
| Gap between windows | **Auto-checkout** at window end (same as today) |
| Overnight windows | **Not supported** — same calendar day only; `end_time ≤ 23:59`; enforce `start_time < end_time` |
| Overlapping slots (same day) | **Forbidden** — reject on save (client + server) |
| Test mode (`test_override_day`) | **Remove** — Time Travel covers testing |
| Disabled state | **Zero slots** = Metal Place off (no toggle, no crew group) |
| Slots per day | **Multiple allowed**; typical 3–5 total; hard cap **8** |
| Mid-window config edit | **Should not happen** operationally; runtime = today (Realtime sync → immediate `validateAndAutoCheckout`) |
| Migration (SQL) | **Strict** — migrate only when day + both times set; partial legacy → zero windows |
| IDB offline upgrade | **Read shim** — synthesize one window from legacy cache shape until sync |
| `festival:reset` | **Preserve** `metal_place_windows` (like `metal_place_config` today) |
| Location visits | **Per check-in session** — each false→true on `is_at_metal_place` |
| Live Band Test | **Fully independent** — remove `MetalPlaceBridge` and all mutual-exclusion UI |
| Godlike save | **Batch Save only** — local draft until Save; atomic replace-all |
| Window order | **Auto-sort** on Save: `festival_day` asc, then `start_time` asc |
| Window row `id` | **Stable UUIDs** — keep server id on edit; new id only on Add |
| `/now` crew card | **Only when ≥1 member** checked in; toggle when any window active |
| `label` column | **Keep, no UI** in Phase 44 |
| Admin app | **Out of scope** for Phase 44; companion godlike panel is the config UI |

---

## Recommended schema (Approach 1)

### New table: `metal_place_windows`

```sql
CREATE TABLE public.metal_place_windows (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  festival_day integer NOT NULL CHECK (festival_day IN (1, 2, 3, 4)),
  start_time   time NOT NULL,
  end_time     time NOT NULL,
  sort_order   integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CHECK (start_time < end_time),
  CHECK (end_time <= time '23:59')
);
```

- RLS: authenticated read; godlike insert/update/delete (same pattern as `metal_place_config`).
- Realtime: add table to `supabase_realtime` publication.
- Overlap validation: app-layer on save (SQL exclusion constraint optional; not required for v1).

### Slim `metal_place_config`

Keep single metadata row `id = 1`:

- **Keep:** `label`, `updated_by`, `updated_at`
- **Drop:** `festival_day`, `start_time`, `end_time`, `test_override_day`

### Data migration

1. If `metal_place_config.festival_day` IS NOT NULL **and** both `start_time` and `end_time` are set → `INSERT` one row into `metal_place_windows`.
2. **Otherwise** → no rows (zero windows / Metal Place off). No lenient defaults for partial legacy rows.
3. Drop obsolete columns from `metal_place_config`.

---

## TypeScript model

```typescript
type MetalPlaceWindow = {
  id: string;
  festival_day: 1 | 2 | 3 | 4;
  start_time: string; // HH:MM
  end_time: string;   // HH:MM
  sort_order?: number;
};

type MetalPlaceConfig = {
  id?: number;
  label?: string;
  windows: MetalPlaceWindow[];
  updated_by?: string;
  updated_at?: string;
};
```

IndexedDB: store full `MetalPlaceConfig` (metadata + `windows[]`) at key `'current'` in `metal_place_config` store.

**Offline upgrade:** on read, if legacy shape (`festival_day` + times, no `windows[]`), synthesize one window locally until sync — same strict rules as SQL migration.

---

## Runtime rules

### `isMetalPlaceWindowActive(windows, now)`

Returns `true` if **any** window matches:

1. `getFestivalDay(now) === window.festival_day`
2. Wall-clock CEST in `[start_time, end_time)` (end exclusive — unchanged)

No `test_override_day` branch.

### Unchanged behaviors

- Auto-checkout when outside all windows (`shouldAutoCheckout` / `validateAndAutoCheckout`)
- Presence toggle: Metal Place option only when window active
- Crew grouping order: bands → camping → metal place → lost
- Badges (`metal-place-mob`, `metal-place-2026`): use window-active check + presence flags
- Offline-first: writes to IDB first; sync to Supabase on reconnect

### UI tweak

`/now` Metal Place group subtitle shows the **currently active slot’s** `start–end`, not all configured slots.

---

## Godlike UI (`MetalPlaceAdminSection`)

Replace single day + time + test-mode form with:

- **Slot list** — each row: Day (1–4) · Start · End · Delete
- **Add window** — disabled when 8 slots exist
- **Save** — replace-all windows (delete removed ids, upsert rest); validate cap, time rules, overlaps
- **Delete last slot** — confirm (“Metal Place will be disabled”)
- Remove test-mode checkbox and related Live Band Test conflict branch

---

## Realtime & sync

- Subscribe to `metal_place_windows` (`*` events) **and** `metal_place_config` (metadata updates).
- On any change: reload full config (metadata + ordered windows) → IDB → `METAL_PLACE_CONFIG_CHANGED_EVENT`.
- `syncMetalPlaceConfig()` on boot: `SELECT` windows + metadata row.

---

## Out of scope

- `viralatas-companion-admin` Metal Place card (breaks until a separate admin phase)
- Overnight / cross-midnight windows
- Per-slot labels or multiple venue types
- Historical slot analytics

---

## Wiki updates (on phase close)

- `docs/ai-wiki/supabase-schema.md` — new table, slim config
- `docs/ai-wiki/domain-model.md` — `MetalPlaceWindow`, zero-slots = off
- `docs/ai-wiki/flows/live-now.md` — multi-window + remove overnight example (or mark unsupported)
- `docs/ai-wiki/changelog.md`
- `public/vira-lata-ds.html` — godlike Metal Place admin section if markup changes

---

## Acceptance criteria

- [ ] Existing single-window prod config migrates to one slot; behavior identical until more slots added
- [ ] Two non-overlapping slots on different days both open their toggles at the right times
- [ ] Auto-checkout fires at each window end
- [ ] Zero slots → no Metal Place toggle, no crew group
- [ ] Overlap on same day rejected on save
- [ ] `end_time` after 23:59 or `end ≤ start` rejected on save
- [ ] `test_override_day` removed from schema, types, UI, and policy
- [ ] Realtime config change triggers checkout for users outside all windows
- [ ] Build green · tests green (extend `presencePolicy.test.ts` for multi-slot + overlap helper)
