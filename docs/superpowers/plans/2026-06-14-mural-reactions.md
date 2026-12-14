# Phase 43 — Mural Reactions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add fixed-emoji toggle reactions to `/announcements` with IDB-first optimism, Supabase sync, Realtime propagation, and offline queue flush on reconnect.

**Architecture:** Dedicated `reactionsRepository` mirroring `ratingsRepository` (toggle + `byId` offline dedup). Client-side aggregation in `useAnnouncements`. Reconnect flush/pull sequences announcements before reactions (FK dependency). UI: **Variant B · Pit stamps** — `ReactionBar` + inline `EmojiPicker` below post body.

**Tech stack:** Supabase PostgreSQL + RLS + Realtime, IndexedDB (idb), React + CSS Modules, i18n (br/en/es/de), Vitest.

**Design spec:** `docs/superpowers/specs/2026-06-14-mural-reactions-design.md`  
**Locked UI prototype:** `docs/superpowers/prototypes/mural-reactions/variants.html` — **Variant B** (Pit stamps)

**Prerequisites (read before Task 1):**
1. `docs/ai-wiki/flows/announcements.md`
2. `docs/ai-wiki/flows/duck.md`
3. `docs/ai-wiki/supabase-schema.md`
4. `src/repositories/ratings.ts` (primary toggle precedent)
5. `src/repositories/announcements.ts`
6. `src/hooks/useAnnouncements.ts`
7. `src/components/sync/RealtimeSync.tsx`
8. `src/lib/syncCoordinator.ts`
9. `src/lib/db/connection.ts`

---

## File map

| File | Responsibility |
|---|---|
| `supabase/migrations/20260614000000_phase43_announcement_reactions.sql` | Table, RLS, index, Realtime |
| `src/lib/db/reactions.ts` | IDB CRUD + offline queue helpers |
| `src/lib/db/types.ts` | Store types |
| `src/lib/db/connection.ts` | Version bump + store creation |
| `src/lib/db/index.ts` | Barrel exports |
| `src/repositories/reactions.ts` | Toggle, flush, sync, realtime |
| `src/repositories/index.ts` | Export |
| `src/lib/syncCoordinator.ts` | Ordered flush/pull |
| `src/hooks/useAnnouncements.ts` | Summaries + `toggleReaction` |
| `src/components/announcements/ReactionBar.tsx` | Pills + add button |
| `src/components/announcements/EmojiPicker.tsx` | 8-emoji grid |
| `src/pages/AnnouncementsPage.tsx` | Mount reaction bar |
| `src/i18n/*.ts` | Aria strings |
| `public/vira-lata-ds.html` | DS section update (43.F) |

---

## Sub-phase 43.A — Database + IDB stores

### Task 1: Migration

**Files:**
- Create: `supabase/migrations/20260614000000_phase43_announcement_reactions.sql`

- [ ] **Step 1: Write migration**

```sql
-- Phase 43: announcement reactions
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

ALTER TABLE public.announcement_reactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY announcement_reactions_select ON public.announcement_reactions
  FOR SELECT TO authenticated USING (true);

CREATE POLICY announcement_reactions_insert ON public.announcement_reactions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY announcement_reactions_delete ON public.announcement_reactions
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

ALTER PUBLICATION supabase_realtime ADD TABLE public.announcement_reactions;
```

- [ ] **Step 2: Delegate `migration-validator` subagent** on the migration file

### Task 2: IDB module

**Files:**
- Create: `src/lib/db/reactions.ts`
- Modify: `src/lib/db/types.ts`
- Modify: `src/lib/db/connection.ts`
- Modify: `src/lib/db/index.ts`
- Test: `src/__tests__/db.test.ts`

- [ ] **Step 1: Add types to `types.ts`**

```typescript
export const REACTION_EMOJIS = ['🤘', '🍺', '🐶', '💀', '🔥', '😂', '👎', '👍'] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export type AnnouncementReactionRow = {
  announcement_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
};

export type OfflineAnnouncementReactionOp = {
  id: string;
  announcement_id: string;
  user_id: string;
  emoji: string;
  op: 'add' | 'remove';
};
```

Add to `ViralatasDB` interface:
```typescript
announcement_reactions: {
  key: [string, string, string];
  value: AnnouncementReactionRow;
  indexes: { by_announcement: string };
};
offline_announcement_reactions: {
  key: string;
  value: OfflineAnnouncementReactionOp;
};
```

- [ ] **Step 2: Bump `DB_VERSION` to 12** in `connection.ts`; add stores to `VIRALATAS_OBJECT_STORES` and `upgrade()`:

```typescript
if (!db.objectStoreNames.contains('announcement_reactions')) {
  const store = db.createObjectStore('announcement_reactions', {
    keyPath: ['announcement_id', 'user_id', 'emoji'],
  });
  store.createIndex('by_announcement', 'announcement_id');
}
if (!db.objectStoreNames.contains('offline_announcement_reactions')) {
  db.createObjectStore('offline_announcement_reactions', { keyPath: 'id' });
}
```

- [ ] **Step 3: Implement `reactions.ts` helpers**

Exports needed:
- `saveAnnouncementReaction(row)`
- `removeAnnouncementReaction(announcementId, userId, emoji)`
- `loadAllAnnouncementReactions()`
- `loadAnnouncementReactionsByAnnouncement(announcementId)`
- `removeAnnouncementReactionsForPost(announcementId)` — orphan cleanup
- `replaceAllAnnouncementReactions(rows)` — clear + bulk put
- `enqueueOfflineAnnouncementReaction(op)`
- `loadOfflineAnnouncementReactionsQueue()`
- `removeFromOfflineAnnouncementReactionsQueue(id)`

Follow patterns from `src/lib/db/ratings.ts`. Call `emitAnnouncementsChanged()` after mutating `announcement_reactions` store.

- [ ] **Step 4: Export from `index.ts`**

- [ ] **Step 5: Add db.test.ts cases** for new stores (save, remove, replaceAll, offline queue)

- [ ] **Step 6: Run tests**

Run: `rtk npm test -- src/__tests__/db.test.ts`  
Expected: PASS

---

## Sub-phase 43.B — Repository + offline queue

### Task 3: reactionsRepository

**Files:**
- Create: `src/repositories/reactions.ts`
- Modify: `src/repositories/index.ts`
- Modify: `src/lib/syncCoordinator.ts`
- Test: `src/__tests__/reactionsRepository.test.ts`
- Test: `src/__tests__/syncCoordinator.test.ts`

- [ ] **Step 1: Write failing repository tests**

Cover:
- `toggle` online → IDB row + Supabase INSERT
- `toggle` existing → IDB DELETE + Supabase DELETE
- `toggle` offline → offline queue entry, no Supabase
- `flushOfflineQueue` processes add/remove ops
- Realtime INSERT handler adds IDB row + emits event
- Realtime DELETE handler removes IDB row + emits event
- `byId` dedup: rapid add→remove offline leaves single remove op

Mock `supabase`, `navigator.onLine`, IDB helpers (follow `ratingsRepository.test.ts`).

- [ ] **Step 2: Run tests — expect FAIL**

Run: `rtk npm test -- src/__tests__/reactionsRepository.test.ts`

- [ ] **Step 3: Implement `reactions.ts`**

```typescript
import { supabase } from '../lib/supabase';
import { subscribePostgresChanges } from '../lib/realtimeSync';
import { createOptimisticQueue } from '../lib/optimisticQueue';
import {
  saveAnnouncementReaction,
  removeAnnouncementReaction,
  loadAllAnnouncementReactions,
  replaceAllAnnouncementReactions,
  enqueueOfflineAnnouncementReaction,
  loadOfflineAnnouncementReactionsQueue,
  removeFromOfflineAnnouncementReactionsQueue,
  emitAnnouncementsChanged,
} from '../lib/db';
import type { OfflineAnnouncementReactionOp, AnnouncementReactionRow } from '../lib/db';

function reactionQueueId(announcementId: string, userId: string, emoji: string) {
  return `${announcementId}|${userId}|${emoji}`;
}

const reactionsOfflineQueue = createOptimisticQueue<OfflineAnnouncementReactionOp>(
  { load: loadOfflineAnnouncementReactionsQueue, remove: removeFromOfflineAnnouncementReactionsQueue },
  {
    getId: (op) => op.id,
    dedup: { strategy: 'byId' },
    syncOne: async (op) => {
      if (op.op === 'add') {
        return supabase.from('announcement_reactions').insert({
          announcement_id: op.announcement_id,
          user_id: op.user_id,
          emoji: op.emoji,
        });
      }
      return supabase
        .from('announcement_reactions')
        .delete()
        .eq('announcement_id', op.announcement_id)
        .eq('user_id', op.user_id)
        .eq('emoji', op.emoji);
    },
  },
);

async function toggle(announcementId: string, userId: string, emoji: string): Promise<void> {
  const existing = (await loadAllAnnouncementReactions()).find(
    (r) => r.announcement_id === announcementId && r.user_id === userId && r.emoji === emoji,
  );
  const queueId = reactionQueueId(announcementId, userId, emoji);

  if (existing) {
    await removeAnnouncementReaction(announcementId, userId, emoji);
    if (!navigator.onLine) {
      await enqueueOfflineAnnouncementReaction({
        id: queueId, announcement_id: announcementId, user_id: userId, emoji, op: 'remove',
      });
      return;
    }
    const { error } = await supabase.from('announcement_reactions').delete()
      .eq('announcement_id', announcementId).eq('user_id', userId).eq('emoji', emoji);
    if (error) {
      await enqueueOfflineAnnouncementReaction({
        id: queueId, announcement_id: announcementId, user_id: userId, emoji, op: 'remove',
      });
    }
  } else {
    const row: AnnouncementReactionRow = {
      announcement_id: announcementId, user_id: userId, emoji,
      created_at: new Date().toISOString(),
    };
    await saveAnnouncementReaction(row);
    if (!navigator.onLine) {
      await enqueueOfflineAnnouncementReaction({
        id: queueId, announcement_id: announcementId, user_id: userId, emoji, op: 'add',
      });
      return;
    }
    const { error } = await supabase.from('announcement_reactions').insert({
      announcement_id: announcementId, user_id: userId, emoji,
    });
    if (error) {
      await enqueueOfflineAnnouncementReaction({
        id: queueId, announcement_id: announcementId, user_id: userId, emoji, op: 'add',
      });
    }
  }
  emitAnnouncementsChanged();
}

async function flushOfflineQueue(): Promise<number> {
  return reactionsOfflineQueue.flush();
}

async function syncFromRemote(): Promise<void> {
  const { data, error } = await supabase.from('announcement_reactions').select('*');
  if (error || !data) return;
  await replaceAllAnnouncementReactions(data as AnnouncementReactionRow[]);
}

function subscribeToRealtime(): () => void {
  return subscribePostgresChanges('announcement_reactions_live', [
    {
      filter: { event: 'INSERT', table: 'announcement_reactions' },
      handler: async (payload) => {
        await saveAnnouncementReaction(payload.new as AnnouncementReactionRow);
        emitAnnouncementsChanged();
      },
    },
    {
      filter: { event: 'DELETE', table: 'announcement_reactions' },
      handler: async (payload) => {
        const old = payload.old as Partial<AnnouncementReactionRow>;
        if (old.announcement_id && old.user_id && old.emoji) {
          await removeAnnouncementReaction(old.announcement_id, old.user_id, old.emoji);
          emitAnnouncementsChanged();
        }
      },
    },
  ]);
}

export const reactionsRepository = {
  toggle, flushOfflineQueue, syncFromRemote, subscribeToRealtime,
};
```

- [ ] **Step 4: Export from `repositories/index.ts`**

- [ ] **Step 5: Update `syncCoordinator.ts`**

```typescript
import { reactionsRepository } from '../repositories';

export async function runReconnectSync(userId: string): Promise<number> {
  const [picksFlushed, presenceFlushed, announcementsFlushed, duckFlushed, , ratingsFlushed] =
    await Promise.all([
      picksRepository.flushOfflineQueue(),
      presenceRepository.flushOfflineQueue(),
      announcementsRepository.flushOfflineQueue(),
      duckRepository.flushOfflineQueue(),
      missedRepository.flushOfflineQueue(),
      ratingsRepository.flushOfflineQueue(),
    ]);
  const reactionsFlushed = await reactionsRepository.flushOfflineQueue();

  await announcementsRepository.sync();
  await reactionsRepository.syncFromRemote();
  await Promise.all([
    picksRepository.syncCrewFromRemote(),
    usersRepository.syncCrew(),
    presenceRepository.syncCrewFromRemote(),
    missedRepository.syncFromRemote(userId),
    ratingsRepository.syncCrewFromRemote(),
  ]);

  return picksFlushed + presenceFlushed + announcementsFlushed + duckFlushed
    + ratingsFlushed + reactionsFlushed;
}
```

- [ ] **Step 6: Update `syncCoordinator.test.ts`** for reactions flush count + ordering

- [ ] **Step 7: Run all repository + coordinator tests**

Run: `rtk npm test -- src/__tests__/reactionsRepository.test.ts src/__tests__/syncCoordinator.test.ts`  
Expected: PASS

- [ ] **Step 8: Wire orphan cleanup** in `announcementsRepository` delete/realtime DELETE handlers — call `removeAnnouncementReactionsForPost(id)`

---

## Sub-phase 43.C — Hook extension

### Task 4: useAnnouncements reactions

**Files:**
- Modify: `src/hooks/useAnnouncements.ts`
- Test: `src/__tests__/useAnnouncements.test.ts`

- [ ] **Step 1: Write failing hook tests**

- Hook returns `reactions` summaries after IDB seed
- `reactedByMe` true only for current user
- `reactors` resolves display names from crewUsers
- Pills would sort count-desc (test summary builder as pure function if extracted)

- [ ] **Step 2: Implement summary builder** (inline or `src/services/announcementsDisplay.ts`)

```typescript
export function buildReactionSummaries(
  rows: AnnouncementReactionRow[],
  announcementId: string,
  currentUserId: string | null,
  displayNameByUserId: Map<string, string>,
): AnnouncementReactionSummary[] {
  const EMOJI_ORDER = ['🤘', '🍺', '🐶', '💀', '🔥', '😂', '👎', '👍'];
  const forPost = rows.filter((r) => r.announcement_id === announcementId);
  const byEmoji = new Map<string, { userIds: string[]; reactedByMe: boolean }>();
  for (const r of forPost) {
    const entry = byEmoji.get(r.emoji) ?? { userIds: [], reactedByMe: false };
    entry.userIds.push(r.user_id);
    if (r.user_id === currentUserId) entry.reactedByMe = true;
    byEmoji.set(r.emoji, entry);
  }
  return Array.from(byEmoji.entries())
    .map(([emoji, { userIds, reactedByMe }]) => ({
      emoji,
      count: userIds.length,
      reactedByMe,
      reactors: userIds
        .map((id) => displayNameByUserId.get(id) ?? id)
        .sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return EMOJI_ORDER.indexOf(a.emoji) - EMOJI_ORDER.indexOf(b.emoji);
    });
}
```

- [ ] **Step 3: Extend hook** — load reactions in `refreshFromCache`, attach to each announcement, expose `toggleReaction`

- [ ] **Step 4: Run tests**

Run: `rtk npm test -- src/__tests__/useAnnouncements.test.ts`  
Expected: PASS

---

## Sub-phase 43.D — UI components (Variant B · Pit stamps — locked)

**Visual reference:** `docs/superpowers/prototypes/mural-reactions/variants.html` column **B · Pit stamps**. Port `.vb-*` styles to CSS modules using DS tokens — do not copy prototype class names into production.

### Task 5: ReactionBar + EmojiPicker

**Files:**
- Create: `src/components/announcements/ReactionBar.tsx`
- Create: `src/components/announcements/ReactionBar.module.css`
- Create: `src/components/announcements/EmojiPicker.tsx`
- Create: `src/components/announcements/EmojiPicker.module.css`
- Modify: `src/pages/AnnouncementsPage.tsx`
- Modify: `src/i18n/br.ts`, `en.ts`, `es.ts`, `de.ts`

- [ ] **Step 1: Implement `EmojiPicker` (perforated strip)**

Props: `activeEmojis: Set<string>`, `onSelect(emoji)`, `onClose()`, `label: string` (from `t('reactionPicker')`).

```tsx
// EmojiPicker.tsx — structure
export function EmojiPicker({ activeEmojis, onSelect, label }: EmojiPickerProps) {
  return (
    <div className={styles.strip} role="group" aria-label={label}>
      <span className={styles.stripLabel}>{label}</span>
      <div className={styles.grid}>
        {REACTION_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className={activeEmojis.has(emoji) ? styles.cellActive : styles.cell}
            onClick={() => onSelect(emoji)}
            aria-label={emoji}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
```

CSS (from prototype B):
- `.strip` — dashed `2px` border, diagonal stripe background, `padding: var(--s-3)`, `margin-bottom: 8px`
- `.stripLabel` — mono 8px uppercase letter-spacing, positioned overlapping top border (not `::before` hardcoded English)
- `.grid` — `grid-template-columns: repeat(4, 1fr)`, `gap: 6px`
- `.cell` — `height: 40px`, `2px` border, `border-radius: 2px`, per-`nth-child` rotation via CSS vars
- `.cellActive` — accent border + `inset` accent soft glow
- `@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)` — zero rotation on cells

- [ ] **Step 2: Implement `ReactionBar` (pit stamps)**

Props: `announcementId`, `reactions: AnnouncementReactionSummary[]`, `toggleReaction`, `currentUserId`.

```tsx
// ReactionBar.tsx — structure
export function ReactionBar({ announcementId, reactions, toggleReaction }: ReactionBarProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const activeEmojis = new Set(reactions.filter((r) => r.reactedByMe).map((r) => r.emoji));
  const sorted = reactions.filter((r) => r.count > 0); // already sorted by hook

  return (
    <div className={styles.bar} ref={outsideClickRef}>
      {pickerOpen && (
        <EmojiPicker
          activeEmojis={activeEmojis}
          label={t('reactionPicker')}
          onSelect={(emoji) => { toggleReaction(announcementId, emoji); setPickerOpen(false); }}
        />
      )}
      <div className={styles.stampRow}>
        {sorted.map((r) => (
          <button
            key={r.emoji}
            type="button"
            className={r.reactedByMe ? styles.stampMine : styles.stamp}
            title={r.reactors.join(', ')}
            aria-label={t('reactionCount', { count: r.count })}
            onClick={() => toggleReaction(announcementId, r.emoji)}
          >
            {r.emoji}
            <span className={styles.badge}>{r.count}</span>
          </button>
        ))}
        <button
          type="button"
          className={styles.stampAdd}
          aria-label={t('reactionAdd')}
          onClick={() => setPickerOpen((o) => !o)}
        >
          ＋
        </button>
      </div>
    </div>
  );
}
```

CSS (from prototype B):
- `.stampRow` — flex wrap, `gap: 8px`, `align-items: flex-end`, `margin-top: var(--s-3)`
- `.stamp` / `.stampMine` — square stamp, `min-width: 36px`, `height: 32px`, `2px` border, offset shadow, alternating `transform: rotate(±1–2deg)`
- `.stamp:hover` — `rotate(0deg) translateY(-1px)`
- `.stampMine` — accent border, accent offset shadow, inset accent glow
- `.badge` — absolute corner count badge (mono 9px), not inline with emoji
- `.stampAdd` — same stamp shell as add control, mono `＋`
- Long-press tooltip: `useLongPress` or pointer events → show `reactors.join(', ')` on touch (optional hook; `title` sufficient for v1 if timeboxed)

- [ ] **Step 3: Integrate in `AnnouncementsPage`** — mount `<ReactionBar>` between `styles.body` and `styles.cardActions`; pass `reactions`, `toggleReaction`, `userId`

- [ ] **Step 4: Add i18n keys** (`reactionAdd`, `reactionCount`, `reactionPicker`) in br/en/es/de

- [ ] **Step 5: Manual smoke** — zero reactions shows only `＋` stamp; tap opens perforated picker; stamp highlight on toggle; rotations flatten under reduced-motion

---

## Sub-phase 43.E — Realtime wiring

### Task 6: RealtimeSync

**Files:**
- Modify: `src/components/sync/RealtimeSync.tsx`
- Test: `src/__tests__/RealtimeSync.test.tsx`

- [ ] **Step 1: Add test** expecting `reactionsRepository.subscribeToRealtime` in mount list

- [ ] **Step 2: Wire subscription**

```typescript
import { reactionsRepository } from '../../repositories';
// in useEffect unsubscribers array:
reactionsRepository.subscribeToRealtime(),
```

- [ ] **Step 3: Run test**

Run: `rtk npm test -- src/__tests__/RealtimeSync.test.tsx`  
Expected: PASS

- [ ] **Step 4: E2E manual** — two browsers, react online, confirm ~3s propagation; offline toggle → reconnect toast → crew sees reaction

---

## Sub-phase 43.F — Wiki + close

### Task 7: Documentation + phase close

- [ ] **Delegate `wiki-curator` subagent:**
  - `docs/ai-wiki/changelog.md` — Phase 43 entry
  - `docs/ai-wiki/flows/announcements.md` — reactions section
  - `docs/ai-wiki/supabase-schema.md` — `announcement_reactions` table
  - `docs/ai-wiki/architecture.md` — `reactionsRepository` in repositories table
  - `public/vira-lata-ds.html` — remove "no reactions" bullet; add **Pit stamps** ReactionBar + EmojiPicker section + manifest entry (reference Variant B anatomy)

- [ ] **Delegate `offline-sync-auditor`** on `src/lib/db/reactions.ts`, `reactionsRepository`, `syncCoordinator` changes

- [ ] **Delegate `phase-closer` subagent:** `rtk npm run build` + `rtk npm test` green, single commit, version bump on main

- [ ] **Append `docs/ai-wiki/phases-history.md`** Phase 43 entry

- [ ] **Reset `PHASES.md`** to `## No active phased work` with `**Next phase:** 44`

---

## Self-review checklist

- [x] All locked decisions reflected
- [x] `syncCoordinator` path corrected (not `services/time.ts`)
- [x] Flush/pull ordering for FK dependency
- [x] `byId` offline dedup (not fifo)
- [x] Pill sort: count desc
- [x] Orphan reaction cleanup on announcement delete
- [x] Migration CHECK typo fixed
- [x] DS update in 43.F
- [x] UI Variant B (Pit stamps) locked with prototype reference
- [x] No placeholder steps

---

## Execution handoff

Plan saved to `docs/superpowers/plans/2026-06-14-mural-reactions.md`.

**1. Subagent-Driven (recommended)** — fresh implementer per sub-phase (43.A–F), review between sub-phases

**2. Inline Execution** — execute in one session via executing-plans with checkpoints

Which approach?
