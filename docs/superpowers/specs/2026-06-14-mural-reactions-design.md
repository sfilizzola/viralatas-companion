# Phase 43 — Mural Reactions — Design Spec

**Date:** 2026-06-14  
**Status:** Approved  
**Companion app only** — no admin-panel work in v1.

---

## Goal

Add emoji reactions to announcements on `/announcements`. Users tap one of 8 fixed emojis to react to a post. Tapping again removes the reaction. Reactions are optimistic (IDB-first), sync to Supabase, propagate via Realtime, and queue offline like band ratings (toggle) and duck quacks (queue flush).

---

## Locked decisions

| Decision | Value |
|---|---|
| Emoji set | Fixed 8: 🤘 🍺 🐶 💀 🔥 😂 👎 👍 — no open picker |
| Toggle semantics | Same user + same emoji + same post = DELETE existing row |
| Composite PK | `(announcement_id, user_id, emoji)` |
| Aggregate strategy | Client-side: derive counts from raw IDB rows |
| Reaction on own post | Allowed |
| Reactions on deleted posts | Hidden with post (CASCADE + local purge) |
| Offline behaviour | Queue to `offline_announcement_reactions`; flush in `runReconnectSync()` |
| Realtime | Subscribe in `RealtimeSync.tsx` |
| UI placement | Reaction bar below post body (`styles.body`), above mod controls |
| Pill sort order | Count descending; ties → fixed emoji-set order |
| **UI variant (locked)** | **B · Pit stamps** — see prototype `docs/superpowers/prototypes/mural-reactions/variants.html` |

---

## Architecture (recommended: dedicated repository)

**Approach A — `reactionsRepository`** (chosen): mirrors `ratingsRepository` for toggle + `byId` offline dedup + Realtime INSERT/DELETE + full remote pull.

Rejected alternatives:
- **B** — extend `announcementsRepository` (mixes concerns)
- **C** — server-side aggregate counters (violates client-side aggregate decision; unnecessary at ~20 users)

### Precedents

| Pattern | Source |
|---|---|
| Toggle add/remove + offline `byId` dedup | `src/repositories/ratings.ts` |
| INSERT-only offline queue (simpler) | `src/repositories/duck.ts` |
| Reconnect flush + pull | `src/lib/syncCoordinator.ts` |
| Realtime mount | `src/components/sync/RealtimeSync.tsx` |
| Hook refresh event | `ANNOUNCEMENTS_CHANGED_EVENT` in `src/lib/db/events.ts` |

### Codebase corrections (from draft plan)

| Draft reference | Actual location |
|---|---|
| `runReconnectSync` in `services/time.ts` | `src/lib/syncCoordinator.ts` |
| `.post-body` | `styles.body` in `AnnouncementsPage.tsx` |
| `flushOfflineReactions` | `flushOfflineQueue()` naming convention |
| Migration CHECK typo `'💀, '🔥'` | `'💀', '🔥'` |

---

## Data model

### Postgres: `public.announcement_reactions`

```sql
CREATE TABLE public.announcement_reactions (
  announcement_id uuid NOT NULL
    REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL
    REFERENCES public.users(id) ON DELETE CASCADE,
  emoji           text NOT NULL
    CHECK (emoji IN ('🤘', '🍺', '🐶', '💀', '🔥', '😂', '👎', '👍')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id, emoji)
);

CREATE INDEX announcement_reactions_by_announcement
  ON public.announcement_reactions (announcement_id);
```

**RLS:**
- SELECT: `auth.role() = 'authenticated'`
- INSERT: `auth.uid() = user_id`
- DELETE: `auth.uid() = user_id`

**Realtime:** `ALTER PUBLICATION supabase_realtime ADD TABLE public.announcement_reactions;`

### IndexedDB (version 11 → 12)

| Store | Key | Index | Fields |
|---|---|---|---|
| `announcement_reactions` | `[announcement_id, user_id, emoji]` | `by_announcement` on `announcement_id` | row + `created_at` |
| `offline_announcement_reactions` | `id` = `` `${announcement_id}\|${user_id}\|${emoji}` `` | — | `announcement_id`, `user_id`, `emoji`, `op: 'add' \| 'remove'` |

### TypeScript types

```typescript
type AnnouncementReactionRow = {
  announcement_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
};

type AnnouncementReactionSummary = {
  emoji: string;
  count: number;
  reactedByMe: boolean;
  reactors: string[]; // display_names, A→Z
};
```

Hook extends feed `Announcement` with `reactions: AnnouncementReactionSummary[]`.

---

## Repository contract (`reactionsRepository`)

### `toggle(announcementId, userId, emoji)`

1. Read IDB for composite key
2. If exists → DELETE from IDB, queue `op: 'remove'`; else INSERT to IDB, queue `op: 'add'`
3. `emitAnnouncementsChanged()`
4. Online → Supabase INSERT/DELETE; on error → enqueue offline
5. Offline → enqueue only (`createOptimisticQueue`, `dedup: { strategy: 'byId' }`)

### `flushOfflineQueue()`

Process `offline_announcement_reactions`; execute add/remove on Supabase; remove from queue on success.

### `syncFromRemote()`

`select *` from `announcement_reactions` → `replaceAllAnnouncementReactions()` (bulk replace, like ratings).

### `subscribeToRealtime()`

- INSERT → save row + `emitAnnouncementsChanged()`
- DELETE → remove row + `emitAnnouncementsChanged()`

### Orphan cleanup

When an announcement is removed from IDB (realtime DELETE or local delete), purge all `announcement_reactions` rows for that `announcement_id`.

---

## Sync coordinator changes

**Flush ordering** — announcements before reactions (FK + react-to-pending-post):

```typescript
const announcementsFlushed = await announcementsRepository.flushOfflineQueue();
const reactionsFlushed = await reactionsRepository.flushOfflineQueue();
// other flushes remain parallel among themselves
```

**Pull ordering** — reactions after announcements:

```typescript
await announcementsRepository.sync();
await reactionsRepository.syncFromRemote();
```

Include `reactionsFlushed` in reconnect toast total.

---

## Hook (`useAnnouncements`)

- After loading announcements + `crewUsers`, load reaction rows from IDB
- Group by `announcement_id` → build summaries (count, `reactedByMe`, `reactors`)
- Expose `toggleReaction(announcementId, emoji)`
- Re-render on `ANNOUNCEMENTS_CHANGED_EVENT` (no new event)

---

## UI — Variant B · Pit stamps (locked 2026-06-14)

**Prototype reference:** `docs/superpowers/prototypes/mural-reactions/variants.html` (column B)

Shares flyer-grit rotation DNA with mod `actionBtn` — square stamps, slight tilt, hard offset shadow.

### `ReactionBar` (below `styles.body`, above `styles.cardActions`)

- **Stamps** (not rounded pills): square chips, `border-radius: 2px`, `2px` border, offset `box-shadow: 2px 2px 0`
- Deterministic micro-rotation per stamp (`:nth-child` alternates ±1–2°); hover flattens to `0deg` + `translateY(-1px)`
- **Count** in corner badge (absolute top-right), mono 9px — emoji centered in stamp body (no inline count)
- Show stamps only for emojis with count ≥ 1, sorted count-desc / emoji-order tiebreak
- `＋` stamp always visible (mono label styling); alone when zero reactions
- **`reactedByMe`:** accent border + accent offset shadow + inset accent glow
- Tooltip: `title` on hover; long-press (~500ms) on touch for comma-separated `reactors[]`
- `＋` opens inline `EmojiPicker` above bar; closes on outside tap or emoji selection

### `EmojiPicker`

- Inline above bar (not modal)
- **Perforated wristband strip:** `2px dashed` border, subtle diagonal stripe `repeating-linear-gradient` background
- Micro-label above grid: `t('reactionPicker')` in mono uppercase (replaces prototype hardcoded "PICK ONE")
- 4×2 grid; each cell square `40px` tall, `2px` border, slight per-cell rotation (deterministic nth-child)
- Active emojis (user already reacted on this post): accent border + inset accent soft fill
- CSS modules + DS tokens only; CSS transitions only (no animation library)
- `prefers-reduced-transparency` / `prefers-contrast: more`: flatten rotations and shadows (match announcement card reduced-motion rules)

### i18n (aria only)

- `reactionAdd` — "Add reaction"
- `reactionCount` — "{{count}} reactions"
- `reactionPicker` — "Pick a reaction"

All four locales: br, en, es, de.

---

## Testing

| Area | File |
|---|---|
| Repository toggle/flush/realtime | `src/__tests__/reactionsRepository.test.ts` |
| Hook summaries | `src/__tests__/useAnnouncements.test.ts` |
| Reconnect ordering | `src/__tests__/syncCoordinator.test.ts` |
| Realtime mount | `src/__tests__/RealtimeSync.test.tsx` |
| IDB stores | `src/__tests__/db.test.ts` |

---

## Acceptance criteria

- [ ] Tapping 🤘 shows highlighted pill within 50ms (optimistic IDB)
- [ ] Tapping 🤘 again removes reaction (toggle)
- [ ] Crew sees reaction within ~3s (Realtime)
- [ ] Reaction survives offline → reconnect (queue flush, announcements first)
- [ ] Soft-deleted / hard-deleted posts hide reactions (CASCADE + local purge)
- [ ] Zero reactions → only `＋` visible
- [ ] Pill order: count desc, ties → fixed emoji order
- [ ] All 4 locales have aria-label strings
- [ ] `migration-validator` passes
- [ ] All new tests pass; no regressions
- [ ] `public/vira-lata-ds.html` updated (remove "no reactions" line; document reaction bar)

---

## Out of scope (v1)

- Reaction counts on Popular or Wrap
- Push notification on reaction
- Reaction badges / achievements
- Open emoji picker
- Godlike admin reaction analytics

---

## Sub-phases

| ID | Scope |
|---|---|
| 43.A | Migration + IDB stores |
| 43.B | Repository + offline queue + tests |
| 43.C | Hook extension + tests |
| 43.D | ReactionBar + EmojiPicker + page integration + i18n |
| 43.E | Realtime + reconnect sync ordering |
| 43.F | Wiki + DS + phase close |

**Execution mode:** subagent-driven-development — fresh implementer per sub-phase.

**Implementation plan:** `docs/superpowers/plans/2026-06-14-mural-reactions.md`
