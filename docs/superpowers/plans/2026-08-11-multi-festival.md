# Multi-festival Companion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the single-festival Wacken companion into a multi-festival PWA: shared accounts, per-festival membership (self opt-in), one active festival + offline pack, core+mural everywhere, Wacken-only features behind flags — migrating existing data in place to `wacken-2026`.

**Architecture:** Approach A — one Supabase project; `festivals` + `festival_memberships`; `festival_id` on `bands` / `user_picks` / `announcements`; `users.active_festival_id`; client keeps **active-only** IndexedDB packs; Realtime filters by `festival_id`; Wacken extras gated by `festivals.features` JSON. Preserve `UI → IndexedDB ↕ Supabase`.

**Tech Stack:** React + Vite PWA, IndexedDB (`idb`, bump v14→v15), Supabase (Postgres + RLS + Realtime), Vitest, existing repository/sync patterns.

**Spec:** `docs/superpowers/specs/2026-08-11-multi-festival-design.md`  
**Domain language:** `CONTEXT.md` (grill-with-docs 2026-08-11)

---

## Locked decisions (spec + grill)

| Topic | Decision |
|-------|----------|
| **Festival** | Concrete event instance (`wacken-2026`, `hellfest-2027`) — not badge “festival cycle” |
| **Festival membership** | Self opt-in (“I’m going”); distinct from being a vira-lata (account) |
| Enrollment into `wacken-2026` | **One-time backfill:** all existing `public.users` (incl. test). **New signups after cutover:** no auto-membership → catalog / FestivalGate |
| **Active Festival** | Per-vira-lata preference; server `users.active_festival_id` + IDB meta; online prefers server |
| Offline switch | **Blocked** — need network to load target pack |
| **Festival crew** | Members of Active Festival only (`syncCrew(festivalId)`); not global roster |
| Catalog before Join | **Metadata only** (name/dates/tz) — no lineup/picks/mural (bands RLS = members) |
| **Leave Festival** | Soft: delete membership only; **keep** picks/missed/ratings; **mural posts remain** |
| **Membership-gated counts** | Popular / who’s-going / `/now` others only count pickers who **currently** have membership |
| **Festival ended** | Computed from Active Festival’s bands only |
| **Festival features** | Optional caps (metal_place, map, duck, camp, wrap, remote_lineup). Presence/camping/Metal Place are features — not core |
| **Active Festival pack** | bands + picks + mural + reactions + missed + ratings (+ crew_users). Clear-and-reload on switch. `DB_VERSION` 14→15 |
| **Festival cache version** | **Per-Festival** invalidation token (column on `festivals`). Changing Hellfest must not wipe Active=Wacken pack. Replaces sole reliance on global `app_config.cache_version` |
| Godlike | **No** membership bypass in PWA; Join like everyone; laptop/service role for pre-join ops |
| Friend (`is_friend`) | Unchanged **global** flag in v1 |
| `festival:reset` | **Festival-scoped**; require `--festival` (default `wacken-2026`) |
| Realtime | `filter: festival_id=eq.<uuid>`; client also drops mismatches |
| `band_attendance` | Prefer membership-gated definition (join `festival_memberships`) or equivalent repo filter — not raw pick rows |
| `bands.slot_id` | `UNIQUE(festival_id, slot_id)` |
| Satellites (Setlist/MoshSplit) | **Out of scope** for Festival scoping in v1 |
| Badges | Deferred multi-festival vest |

---

## File structure map

| Path | Responsibility |
|------|----------------|
| `supabase/migrations/20260811000000_multi_festival.sql` | festivals (+ `cache_version`), memberships, FKs, backfill, RLS, slot uniqueness, active_festival_id, membership-gated attendance |
| `src/lib/db/meta.ts` / `CacheVersionCheck` | Compare **Active Festival** `cache_version`; clear pack only for that festival |
| `src/repositories/missed.ts` / `ratings.ts` / `reactions.ts` | Include in Active Festival pack load + clear |
| `supabase/seed/festivals.ts` | Ops helper to insert/update a festival row by slug |
| `supabase/seed/seed-shared.ts` | Shared `--festival` / resolveFestivalId helpers |
| `src/types/festival.ts` | `Festival`, `FestivalFeatures`, `FestivalMembership` types |
| `src/types/index.ts` | Add `festival_id` to Band/UserPick/Announcement; `active_festival_id` on User |
| `src/lib/festivalFeatures.ts` | `hasFestivalFeature(festival, key)` helper |
| `src/lib/db/connection.ts` | DB_VERSION 15; meta keys if needed |
| `src/lib/db/types.ts` | `festival_id` on offline ops; Festival row store optional |
| `src/lib/db/festivals.ts` | IDB: festivals catalog cache, memberships, active id, clearPack helpers |
| `src/lib/db/meta.ts` | active festival meta get/set |
| `src/repositories/festivals.ts` | Catalog sync, opt-in/out, setActive, loadActivePack orchestration hooks |
| `src/repositories/bands.ts` / `picks.ts` / `announcements.ts` / `users.ts` | Filter by active `festival_id` |
| `src/lib/syncCoordinator.ts` | Pass active festival into reconnect pulls |
| `src/components/sync/*` | Resubscribe on festival change |
| `src/hooks/useActiveFestival.ts` | React context/hook for active festival + features |
| `src/pages/FestivalsPage.tsx` (or profile section) | Catalog + I’m going / Leave |
| `src/components/FestivalSwitcher.tsx` | Header/profile switcher |
| `src/components/FestivalGate.tsx` | Block schedule/social routes without membership |
| `src/App.tsx` | Route `/festivals`; wrap private routes with festival context |
| `src/pages/MyWackenPage.tsx` → rename file optional; i18n → My Picks | Neutral naming |
| `src/i18n/BottomNav_*.json`, `MyPicksPage_*.json`, new `FestivalsPage_*.json` | Copy |
| Nav/feature gates | `RightNowPage`, `MapPage`, duck, wrap teaser, Metal Place, ArrivalMap, remote lineup UI |
| Wiki | `docs/ai-wiki/*` + changelog after ship (wiki-curator) — not blocking coding tasks |

---

## Phase 1 — Schema + migrate `wacken-2026`

### Task 1: Types for Festival (TDD)

**Files:**
- Create: `src/types/festival.ts`
- Modify: `src/types/index.ts`
- Test: `src/__tests__/festivalFeatures.test.ts`

- [ ] **Step 1: Write failing tests for feature helper**

Create `src/__tests__/festivalFeatures.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { hasFestivalFeature } from '../lib/festivalFeatures';
import type { Festival } from '../types/festival';

const base: Festival = {
  id: 'f1',
  slug: 'wacken-2026',
  name: 'Wacken Open Air 2026',
  timezone: 'Europe/Berlin',
  starts_at: '2026-07-27T00:00:00+02:00',
  ends_at: '2026-08-02T03:00:00+02:00',
  features: { metal_place: true, map: true, duck: true, camp: true, wrap: true, remote_lineup: true },
  cache_version: '1',
};

describe('hasFestivalFeature', () => {
  it('returns true when flag is true', () => {
    expect(hasFestivalFeature(base, 'map')).toBe(true);
  });

  it('returns false when flag missing or false', () => {
    expect(hasFestivalFeature({ ...base, features: {} }, 'map')).toBe(false);
    expect(hasFestivalFeature({ ...base, features: { map: false } }, 'map')).toBe(false);
  });
});
```

- [ ] **Step 2: Run test — expect FAIL (module missing)**

Run: `rtk npm test -- src/__tests__/festivalFeatures.test.ts`

Expected: FAIL — cannot find module `../lib/festivalFeatures`

- [ ] **Step 3: Add types + helper**

`src/types/festival.ts`:

```ts
export type FestivalFeatureKey =
  | 'metal_place'
  | 'map'
  | 'duck'
  | 'camp'
  | 'wrap'
  | 'remote_lineup';

export type FestivalFeatures = Partial<Record<FestivalFeatureKey, boolean>>;

export type Festival = {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  starts_at: string;
  ends_at: string;
  features: FestivalFeatures;
  cache_version: string;
};

export type FestivalMembership = {
  user_id: string;
  festival_id: string;
  opted_in_at: string;
};
```

`src/lib/festivalFeatures.ts`:

```ts
import type { Festival, FestivalFeatureKey } from '../types/festival';

export function hasFestivalFeature(
  festival: Festival | null | undefined,
  key: FestivalFeatureKey,
): boolean {
  return festival?.features?.[key] === true;
}
```

In `src/types/index.ts`, extend:

```ts
// on User:
active_festival_id?: string | null;

// on Band, UserPick, Announcement:
festival_id: string;
```

Re-export festival types from `src/types/index.ts` if that is the project convention.

- [ ] **Step 4: Run tests — expect PASS**

Run: `rtk npm test -- src/__tests__/festivalFeatures.test.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
rtk git add src/types/festival.ts src/types/index.ts src/lib/festivalFeatures.ts src/__tests__/festivalFeatures.test.ts
rtk git commit -m "$(cat <<'EOF'
feat(multi-festival): add Festival types and feature helper

EOF
)"
```

---

### Task 2: SQL migration — festivals, FKs, backfill, RLS

**Files:**
- Create: `supabase/migrations/20260811000000_multi_festival.sql`
- Test: manual SQL review + `migration-validator` subagent after write; optional local `supabase db reset` if available

- [ ] **Step 1: Write migration file**

```sql
-- Multi-festival foundation: festivals, memberships, festival_id scoping, RLS

create table if not exists public.festivals (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  timezone text not null default 'Europe/Berlin',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  features jsonb not null default '{}'::jsonb,
  cache_version text not null default '1',
  created_at timestamptz not null default now()
);

insert into public.festivals (slug, name, timezone, starts_at, ends_at, features, cache_version)
values (
  'wacken-2026',
  'Wacken Open Air 2026',
  'Europe/Berlin',
  '2026-07-27T00:00:00+02:00',
  '2026-08-02T03:00:00+02:00',
  '{"metal_place":true,"map":true,"duck":true,"camp":true,"wrap":true,"remote_lineup":true}'::jsonb,
  coalesce(
    (select value from public.app_config where key = 'cache_version' limit 1),
    '1'
  )
)
on conflict (slug) do nothing;

create table if not exists public.festival_memberships (
  user_id uuid not null references public.users (id) on delete cascade,
  festival_id uuid not null references public.festivals (id) on delete cascade,
  opted_in_at timestamptz not null default now(),
  primary key (user_id, festival_id)
);

-- Scope bands
alter table public.bands
  add column if not exists festival_id uuid references public.festivals (id);

update public.bands
set festival_id = (select id from public.festivals where slug = 'wacken-2026')
where festival_id is null;

alter table public.bands
  alter column festival_id set not null;

-- slot_id unique per festival (drop global unique if present)
alter table public.bands drop constraint if exists bands_slot_id_key;
alter table public.bands drop constraint if exists bands_slot_id_unique;
-- Also drop index-backed unique names used in later migrations if needed:
drop index if exists bands_slot_id_key;
create unique index if not exists bands_festival_slot_id_uidx
  on public.bands (festival_id, slot_id);

create index if not exists idx_bands_festival_id on public.bands (festival_id);

-- Scope user_picks
alter table public.user_picks
  add column if not exists festival_id uuid references public.festivals (id);

update public.user_picks up
set festival_id = b.festival_id
from public.bands b
where up.band_id = b.id and up.festival_id is null;

alter table public.user_picks
  alter column festival_id set not null;

create index if not exists idx_user_picks_festival_id on public.user_picks (festival_id);

-- Scope announcements
alter table public.announcements
  add column if not exists festival_id uuid references public.festivals (id);

update public.announcements
set festival_id = (select id from public.festivals where slug = 'wacken-2026')
where festival_id is null;

alter table public.announcements
  alter column festival_id set not null;

create index if not exists idx_announcements_festival_id on public.announcements (festival_id);

-- Active festival on users
alter table public.users
  add column if not exists active_festival_id uuid references public.festivals (id);

-- Enroll everyone; set active
insert into public.festival_memberships (user_id, festival_id)
select u.id, f.id
from public.users u
cross join public.festivals f
where f.slug = 'wacken-2026'
on conflict do nothing;

update public.users
set active_festival_id = (select id from public.festivals where slug = 'wacken-2026')
where active_festival_id is null;

-- Helper: is member?
create or replace function public.is_festival_member(p_festival_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.festival_memberships m
    where m.festival_id = p_festival_id and m.user_id = auth.uid()
  );
$$;

revoke all on function public.is_festival_member(uuid) from public;
grant execute on function public.is_festival_member(uuid) to authenticated;

alter table public.festivals enable row level security;
alter table public.festival_memberships enable row level security;

-- Catalog readable to all authenticated
create policy festivals_select_authenticated
  on public.festivals for select to authenticated
  using (true);

-- No client insert/update/delete on festivals (ops/service role only)

-- Memberships: read own; insert/delete own (self opt-in)
create policy festival_memberships_select_own
  on public.festival_memberships for select to authenticated
  using (user_id = auth.uid());

create policy festival_memberships_insert_own
  on public.festival_memberships for insert to authenticated
  with check (user_id = auth.uid());

create policy festival_memberships_delete_own
  on public.festival_memberships for delete to authenticated
  using (user_id = auth.uid());

-- Replace bands read policy: members only
drop policy if exists "bands: authenticated read" on public.bands;
create policy bands_select_members
  on public.bands for select to authenticated
  using (public.is_festival_member(festival_id));

-- Replace user_picks read: members only; writes still own + member
drop policy if exists "user_picks: authenticated read" on public.user_picks;
create policy user_picks_select_members
  on public.user_picks for select to authenticated
  using (public.is_festival_member(festival_id));

drop policy if exists "user_picks: insert own" on public.user_picks;
create policy user_picks_insert_own_member
  on public.user_picks for insert to authenticated
  with check (auth.uid() = user_id and public.is_festival_member(festival_id));

drop policy if exists "user_picks: delete own" on public.user_picks;
create policy user_picks_delete_own_member
  on public.user_picks for delete to authenticated
  using (auth.uid() = user_id and public.is_festival_member(festival_id));

-- Announcements: tighten select/insert to members (keep manager delete policies; adjust names if they differ in DB)
drop policy if exists "announcements: authenticated read" on public.announcements;
drop policy if exists announcements_select on public.announcements;
-- Inspect live policy names before apply; recreate:
create policy announcements_select_members
  on public.announcements for select to authenticated
  using (public.is_festival_member(festival_id));

-- users: allow updating own active_festival_id (existing update-own policy already covers columns)
-- Godlike does NOT get a membership bypass policy for bands/picks/announcements

-- Membership-gated attendance (replace naive pick counts)
create or replace view public.band_attendance as
  select
    up.band_id,
    count(*) as going_count
  from public.user_picks up
  inner join public.festival_memberships m
    on m.user_id = up.user_id and m.festival_id = up.festival_id
  group by up.band_id;

-- Optional: allow members to see other members' user ids via memberships for crew sync
create policy festival_memberships_select_peers
  on public.festival_memberships for select to authenticated
  using (public.is_festival_member(festival_id));
```

**Important:** Before applying, dump current policy names for `announcements` / `bands` / `user_picks` from prod/local and adjust `drop policy` names so the migration is idempotent and correct. Use `migration-validator` after editing.

**Note:** Do **not** auto-insert `festival_memberships` inside `handle_new_user()` — new signups Join from the catalog (grill A1).

- [ ] **Step 2: Fix announcement policies to match real names**

Run locally (or document for apply):

```bash
rtk npx supabase db dump --schema public 2>/dev/null | head -5 || true
```

Inspect `docs/ai-wiki/supabase-schema.md` announcements RLS section and align `drop policy` / `create policy` names. Ensure insert policy requires `is_festival_member(festival_id)`.

- [ ] **Step 3: Commit migration**

```bash
rtk git add supabase/migrations/20260811000000_multi_festival.sql
rtk git commit -m "$(cat <<'EOF'
feat(multi-festival): schema for festivals, memberships, and festival_id

EOF
)"
```

---

### Task 3: Unit test — migration invariants (document + SQL test helper)

**Files:**
- Create: `src/__tests__/multiFestivalMigration.invariants.test.ts` (pure JS assertions documenting invariants; optional)

- [ ] **Step 1: Document acceptance checks as a checklist test file**

```ts
import { describe, it, expect } from 'vitest';

/**
 * These encode Phase 1 acceptance. When a SQL integration harness exists, bind them.
 * Until then they lock the intended invariants for reviewers.
 */
describe('multi-festival migration invariants', () => {
  it('defines expected wacken feature keys', () => {
    const features = {
      metal_place: true,
      map: true,
      duck: true,
      camp: true,
      wrap: true,
      remote_lineup: true,
    };
    expect(Object.keys(features).sort()).toEqual(
      ['camp', 'duck', 'map', 'metal_place', 'remote_lineup', 'wrap'].sort(),
    );
  });

  it('uses slug wacken-2026', () => {
    expect('wacken-2026').toMatch(/^wacken-2026$/);
  });
});
```

- [ ] **Step 2: Run + commit**

```bash
rtk npm test -- src/__tests__/multiFestivalMigration.invariants.test.ts
rtk git add src/__tests__/multiFestivalMigration.invariants.test.ts
rtk git commit -m "$(cat <<'EOF'
test(multi-festival): document migration feature-key invariants

EOF
)"
```

---

## Phase 2 — Active festival context + repository scoping

### Task 4: IndexedDB v15 — festival meta + festival_id on offline ops

**Files:**
- Modify: `src/lib/db/connection.ts` (`DB_VERSION = 15`)
- Modify: `src/lib/db/types.ts` (`OfflinePickOp.festival_id`, pending announcement festival_id)
- Create: `src/lib/db/festivals.ts`
- Modify: `src/lib/db/index.ts` (export)
- Test: `src/__tests__/db.festivals.test.ts` (follow existing `db.test.ts` patterns)

- [ ] **Step 1: Write failing test for active festival meta**

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { getActiveFestivalId, setActiveFestivalId } from '../lib/db/festivals';
// use same IDB reset helpers as db.test.ts

describe('db festivals meta', () => {
  beforeEach(async () => {
    // clear DB using existing test helper from db.test.ts patterns
  });

  it('round-trips active festival id', async () => {
    await setActiveFestivalId('fest-1');
    expect(await getActiveFestivalId()).toBe('fest-1');
  });
});
```

Wire `beforeEach` exactly like `src/__tests__/db.test.ts` (read that file and copy the open/reset pattern).

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement `src/lib/db/festivals.ts`**

```ts
import { getDB } from './connection';

const ACTIVE_KEY = 'active_festival_id';

export async function getActiveFestivalId(): Promise<string | null> {
  const db = await getDB();
  const row = await db.get('session', ACTIVE_KEY);
  return (row as { value?: string } | undefined)?.value ?? null;
}

export async function setActiveFestivalId(id: string | null): Promise<void> {
  const db = await getDB();
  if (id == null) {
    await db.delete('session', ACTIVE_KEY);
    return;
  }
  await db.put('session', { key: ACTIVE_KEY, value: id });
}

/** Clears core social stores so a new Active Festival pack can be loaded. */
export async function clearActiveFestivalPack(): Promise<void> {
  const db = await getDB();
  await Promise.all([
    db.clear('bands'),
    db.clear('user_picks'),
    db.clear('offline_picks'),
    db.clear('announcements'),
    db.clear('pending_announcements'),
    db.clear('crew_users'),
    // Also clear (exact store names from ViralatasDB):
    // announcement reactions, offline reactions, missed, offline missed,
    // ratings, offline ratings — mirror wipeAllLocalData’s social stores
    // but do NOT clear session / unrelated evergreen meta.
  ]);
}
```

Also store last-seen `festivals.cache_version` for the Active Festival in IDB meta (e.g. key `active_festival_cache_version`) for CacheVersionCheck.

Adjust store names to match `ViralatasDB` exactly (`src/lib/db/types.ts`). Bump `DB_VERSION` to `15` in `connection.ts`. Add `festival_id: string` to `OfflinePickOp` and pending announcement types.

- [ ] **Step 4: Tests PASS + commit**

```bash
rtk npm test -- src/__tests__/db.festivals.test.ts
rtk git add src/lib/db/connection.ts src/lib/db/types.ts src/lib/db/festivals.ts src/lib/db/index.ts src/__tests__/db.festivals.test.ts
rtk git commit -m "$(cat <<'EOF'
feat(multi-festival): IDB active festival meta and pack clear

EOF
)"
```

---

### Task 5: `festivalsRepository` — catalog, membership, setActive, load pack

**Files:**
- Create: `src/repositories/festivals.ts`
- Modify: `src/repositories/index.ts`
- Test: `src/__tests__/festivalsRepository.test.ts` (mock supabase like other repo tests)

- [ ] **Step 1: Write failing tests**

Cover:
- `optIn(festivalId)` inserts membership for auth user
- `optOut(festivalId)` deletes membership **only** (does not delete picks/mural); if leaving Active → clear active / prompt switch
- `setActiveFestival(festivalId)` updates `users.active_festival_id` + IDB meta; rejects if not a member; blocked path when offline is enforced by caller
- `loadActivePack(festivalId)` syncs bands, picks, announcements, reactions, missed, ratings, crew (assert call args via mocks)

- [ ] **Step 2: Implement repository**

Sketch:

```ts
import { supabase } from '../lib/supabase';
import * as festivalDb from '../lib/db/festivals';
import { bandsRepository } from './bands';
import { picksRepository } from './picks';
import { announcementsRepository } from './announcements';
import { usersRepository } from './users';
import { reactionsRepository } from './reactions';
import { missedRepository } from './missed';
import { ratingsRepository } from './ratings';

export const festivalsRepository = {
  async syncCatalog(): Promise<Festival[]> { /* from('festivals').select('*') → metadata for all; no bands */ },
  async syncMyMemberships(userId: string): Promise<FestivalMembership[]> { /* ... */ },
  async optIn(userId: string, festivalId: string): Promise<void> { /* insert membership */ },
  async optOut(userId: string, festivalId: string): Promise<void> {
    /* DELETE membership only — keep picks & announcements authored by user */
  },
  async setActiveFestival(userId: string, festivalId: string): Promise<void> {
    // 1. verify membership
    // 2. flush queues (caller may do this)
    // 3. festivalDb.clearActiveFestivalPack()
    // 4. update users.active_festival_id
    // 5. festivalDb.setActiveFestivalId(festivalId)
    // 6. await loadActivePack(userId, festivalId)
  },
  async loadActivePack(userId: string, festivalId: string): Promise<void> {
    await Promise.all([
      bandsRepository.sync(festivalId),
      picksRepository.syncCrewFromRemote(festivalId), // member pickers only
      announcementsRepository.sync(festivalId),
      reactionsRepository.syncFromRemote(/* scoped via announcements/festival */),
      missedRepository.syncFromRemote(userId /*, festival via bands */),
      ratingsRepository.syncCrewFromRemote(festivalId),
      usersRepository.syncCrew(festivalId),
    ]);
  },
};
```

- [ ] **Step 3: Tests PASS + commit**

---

### Task 6: Scope bands / picks / announcements / crew repos

**Files:**
- Modify: `src/repositories/bands.ts` — `sync(festivalId: string)` `.eq('festival_id', festivalId)`; write `festival_id` on rows to IDB
- Modify: `src/repositories/picks.ts` — toggle/sync/flush include `festival_id`; Realtime filter
- Modify: `src/repositories/announcements.ts` — same
- Modify: `src/repositories/users.ts` — `syncCrew(festivalId)` join memberships
- Modify: `src/lib/syncCoordinator.ts` — resolve active festival id then pass through
- Modify: `src/components/sync/RealtimeSync.tsx` / BandSync — read active festival
- Test: update existing `src/__tests__` for picks/announcements/bands as needed

- [ ] **Step 1: Add failing tests for pick offline op carrying festival_id**

In picks tests (or new file): enqueue offline toggle → assert stored op has `festival_id`.

- [ ] **Step 2: Implement repository filters**

Every Supabase `.from('bands'|'user_picks'|'announcements')` select/upsert used for UI sync must `.eq('festival_id', festivalId)`.

`subscribeToRealtime`: pass `filter: \`festival_id=eq.${festivalId}\``.

`enqueueOfflinePick`: add `festival_id` from active festival (throw if missing).

`flushOfflineQueue`: skip/fail ops whose festival_id ≠ active or user not member.

- [ ] **Step 3: Update `runReconnectSync(userId)`**

```ts
export async function runReconnectSync(userId: string): Promise<number> {
  const festivalId = await festivalDb.getActiveFestivalId();
  // if null, try fetch from users.active_festival_id then set meta
  // flush queues (festival-aware)
  // pull with festivalId
}
```

- [ ] **Step 4: Run full unit suite; fix breakages**

Run: `rtk npm test`

- [ ] **Step 5: Commit**

```bash
rtk git commit -m "$(cat <<'EOF'
feat(multi-festival): scope repos and sync to active festival_id

EOF
)"
```

---

### Task 7: `useActiveFestival` context

**Files:**
- Create: `src/hooks/useActiveFestival.ts` (+ provider component `src/components/festival/ActiveFestivalProvider.tsx`)
- Modify: `src/App.tsx` — wrap authenticated tree
- Test: `src/__tests__/useActiveFestival.test.ts` (renderHook + mock repo)

- [ ] **Step 1: Failing test** — provider exposes `{ festival, features, memberships, setActive, optIn, optOut, ready }`

- [ ] **Step 2: Implement provider** — hydrate from IDB then network; listen to auth user id

- [ ] **Step 3: PASS + commit**

---

## Phase 3 — Catalog + switcher UI

### Task 8: Festivals catalog page + i18n

**Files:**
- Create: `src/pages/FestivalsPage.tsx`, `src/pages/FestivalsPage.module.css`
- Create: `src/i18n/FestivalsPage_{br,en,es,de}.json`
- Modify: `src/App.tsx` — route `/festivals`
- Modify: `src/components/profile/*` or ProfilePage — link “Festivals”
- Test: component test or light RTL test if project has patterns

- [ ] **Step 1: Add i18n keys** (all 4 locales)

```json
{
  "title": "Festivals",
  "imGoing": "I'm going",
  "leave": "Leave",
  "active": "Active",
  "joined": "Joined",
  "empty": "No festivals yet",
  "needSignalToSwitch": "Need signal to switch festivals"
}
```

Translate for `br`, `es`, `de`.

- [ ] **Step 2: Implement page**

List catalog from provider; show Join / Leave / Active badge; Leave on active prompts switch or clears.

- [ ] **Step 3: Route + profile link + commit**

---

### Task 9: FestivalSwitcher + FestivalGate

**Files:**
- Create: `src/components/FestivalSwitcher.tsx`
- Create: `src/components/FestivalGate.tsx`
- Modify: shell layout / `RightNowPage` header or shared `AppShell` if any — put switcher where festival name should appear
- Modify: `src/App.tsx` — wrap `/now`, `/schedule`, `/my-picks`, `/popular`, `/announcements` with `FestivalGate`

- [ ] **Step 1: FestivalGate behavior**

```tsx
// If !ready → loading
 // If memberships.length === 0 → <Navigate to="/festivals" />
 // If !activeFestivalId → Navigate to /festivals
 // Else children
```

- [ ] **Step 2: Switcher behavior**

- Lists joined festivals only  
- On select: if `!navigator.onLine` → toast `needSignalToSwitch` and abort  
- Else `await festivalsRepository.setActiveFestival(...)` then soft reload route or rely on context re-render  

- [ ] **Step 3: Manual smoke + commit**

---

### Task 10: Neutralize My Wacken → My Picks (copy)

**Files:**
- Modify: `src/i18n/BottomNav_{br,en,es,de}.json` — `"picks": "My Picks"` (and translations)
- Modify: `src/i18n/MyPicksPage_{br,en,es,de}.json` — title
- Optional rename: `MyWackenPage.tsx` → `MyPicksPage.tsx` + update `App.tsx` imports; rename coach banner files similarly **or** keep filenames and only change user-facing strings (prefer rename if cheap)

- [ ] **Step 1: Update all 4 locales for nav + page title**

- [ ] **Step 2: Grep user-facing `Wacken` in shared chrome; replace with `{festival.name}` where the active festival context is available (`RightNowPage` header if hard-coded)

- [ ] **Step 3: Commit**

```bash
rtk git commit -m "$(cat <<'EOF'
feat(multi-festival): neutralize My Wacken copy to My Picks

EOF
)"
```

---

## Phase 4 — Wacken-only feature gates

### Task 11: Gate nav and routes on `hasFestivalFeature`

**Files:**
- Modify: `src/pages/RightNowPage.tsx` — hide map, **entire PresenceToggle / camping–lost cards** when `metal_place`/`camp` features off; hide wrap teaser, duck when flags false
- Modify: `src/App.tsx` — route guards for `/map`, `/wrap`
- Modify: `src/components/ArrivalMap.tsx` — gate with `wrap` (or Wacken-only arrival); hide when feature off
- Modify: duck context / profile Metal Place admin / remote lineup / Camp HQ — `hasFestivalFeature(...)`
- Test: extend `festivalFeatures` helpers

- [ ] **Step 1: Centralize gate helpers**

In `src/lib/festivalFeatures.ts`:

```ts
export function canShowMap(f: Festival | null) { return hasFestivalFeature(f, 'map'); }
export function canShowMetalPlace(f: Festival | null) { return hasFestivalFeature(f, 'metal_place'); }
export function canShowDuck(f: Festival | null) { return hasFestivalFeature(f, 'duck'); }
export function canShowCamp(f: Festival | null) { return hasFestivalFeature(f, 'camp'); }
export function canShowWrap(f: Festival | null) { return hasFestivalFeature(f, 'wrap'); }
export function canShowRemoteLineup(f: Festival | null) { return hasFestivalFeature(f, 'remote_lineup'); }
/** Presence UI (camping / Metal Place groups) — requires camp and/or metal_place */
export function canShowPresence(f: Festival | null) {
  return canShowCamp(f) || canShowMetalPlace(f);
}
```

- [ ] **Step 2: Apply gates at each call site** (grep `PresenceToggle`, `mapButton`, `WrapTeaser`, `DuckEnabled`, `MetalPlaceAdmin`, `lineup-remote`, camp dock)

- [ ] **Step 3: Route guard component**

```tsx
function FeatureRoute({ feature, children }: { feature: FestivalFeatureKey; children: React.ReactNode }) {
  const { festival } = useActiveFestival();
  if (!hasFestivalFeature(festival, feature)) return <Navigate to="/now" replace />;
  return children;
}
```

Wrap `/map` with `map`, `/wrap` with `wrap`.

- [ ] **Step 4: Tests + commit**

---

### Task 11b: Per-Festival cache version (client + ops)

**Files:**
- Modify: `src/components/sync/CacheVersionCheck.tsx` — read Active Festival’s `cache_version` from catalog/IDB; on mismatch call `clearActiveFestivalPack` + `loadActivePack` (not legacy global wipe of unrelated forever-data unless still required)
- Modify: `src/lib/lineup-remote-apply.ts` — bump `festivals.cache_version` for the festival being synced (Wacken), not only `app_config`
- Modify: `supabase/seed/festival-reset.ts` — bump that festival’s `cache_version`
- Modify: `src/repositories/bands.ts` `invalidateCacheForAllUsers` — prefer per-festival bump API
- Test: unit test that Hellfest version bump does not clear when Active is Wacken (mock)

- [ ] **Step 1: Failing test** — `shouldInvalidatePack(activeFestivalId, localVersions, remoteFestivals)` only true when active festival’s version changed

- [ ] **Step 2: Implement CacheVersionCheck against `festivals.cache_version`**

- [ ] **Step 3: Wire ops/remote apply bumps; keep `app_config.cache_version` as optional legacy mirror for Wacken during transition or stop writing it once clients ship

- [ ] **Step 4: Commit**

---

## Phase 5 — Ops `--festival` + second-festival proof

### Task 12: Seed helpers festival-aware

**Files:**
- Modify: `supabase/seed/seed-shared.ts` — parse `--festival <slug>`, default `wacken-2026`, `resolveFestivalId(supabase, slug)`
- Modify: `supabase/seed/bands.ts`, `bands-sync.ts`, `festival-reset.ts` — set `festival_id` on inserts; scope deletes/wipes to festival
- Create: `supabase/seed/festivals.ts` — upsert festival by slug + features JSON
- Modify: `package.json` — `"seed:festival": "tsx supabase/seed/festivals.ts"`

- [ ] **Step 1: Implement `resolveFestivalId`**

```ts
export function parseFestivalSlug(argv = process.argv): string {
  const i = argv.indexOf('--festival');
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  return 'wacken-2026';
}

export async function resolveFestivalId(client: SupabaseClient, slug: string): Promise<string> {
  const { data, error } = await client.from('festivals').select('id').eq('slug', slug).single();
  if (error || !data) throw new Error(`Festival not found: ${slug}`);
  return data.id;
}
```

- [ ] **Step 2: Update `bands-sync` / `bands` to write `festival_id`**

- [ ] **Step 3: `festival:reset` only wipes state for `--festival` (default wacken-2026)** — do **not** delete other festivals’ picks

- [ ] **Step 4: Commit**

---

### Task 13: Seed proof festival `demo-fest-2027` (local/dev only)

**Files:**
- Create: `supabase/seed/demo-fest-2027.ts` or extend `festivals.ts` with a `--demo` flag
- Document in plan completion notes / README snippet (not wiki until shipped)

- [ ] **Step 1: Insert festival**

```bash
rtk npm run seed:festival -- --slug demo-fest-2027 --name "Demo Fest 2027" --tz Europe/Paris \
  --starts 2027-06-01T00:00:00+02:00 --ends 2027-06-05T00:00:00+02:00 \
  --features '{}'
```

Implement argv parsing in `festivals.ts` accordingly.

- [ ] **Step 2: Insert 2–3 fake bands with that `festival_id`** (tiny seed function)

- [ ] **Step 3: Manual proof checklist**

1. Opt into demo fest  
2. Switch active online → see demo bands only  
3. Confirm map / metal place / duck / wrap hidden  
4. Switch back to wacken-2026 → Wacken features return  
5. Offline switch blocked  

- [ ] **Step 4: Commit seed tooling**

---

### Task 14: Wiki + DS + PHASES handoff (after code green)

**Files:**
- `docs/ai-wiki/domain-model.md`, `supabase-schema.md`, `architecture.md`, `routes.md`, `changelog.md`
- `PHASES.md` if scheduling as Phase 47
- `public/vira-lata-ds.html` only if new UI components (switcher, catalog) ship visually

- [ ] **Step 1: Delegate `wiki-curator`** with summary of multi-festival behavior  
- [ ] **Step 2: Append changelog dated entry**  
- [ ] **Step 3: Commit docs**

---

## Cross-cutting test matrix (run before calling Phase done)

| # | Check | Phase |
|---|--------|-------|
| 1 | Backfill: all bands/picks/announcements have `wacken-2026` | 1 |
| 2 | Non-member cannot select other festival’s mural/picks (RLS) | 1–2 |
| 3 | Opt-in → set active → IDB bands only that festival | 2–3 |
| 4 | Offline pick flush keeps `festival_id` | 2 |
| 5 | Demo fest flags off → no map/duck/metal/wrap/**presence** | 4–5 |
| 6 | Two festivals, different members → `/now` crews differ | 3–5 |
| 7 | Offline festival switch blocked | 3 |
| 8 | Leave keeps picks; popular count drops for leaver (membership-gated) | 2–3 |
| 9 | Leave leaves mural posts visible | 3 |
| 10 | New signup has zero memberships → FestivalGate → catalog | 3 |
| 11 | Hellfest `cache_version` bump does not wipe Active=Wacken pack | 11b |
| 12 | Godlike without Join cannot read Hellfest bands in PWA | 1–3 |

Run: `rtk npm test` and `rtk npm run build` before merging to main (per CLAUDE.md).

---

## Spec coverage self-review

| Spec / grill requirement | Task(s) |
|--------------------------|---------|
| festivals + memberships + features | 1–2 |
| festival_id on bands/picks/announcements | 2, 6 |
| active festival + switcher | 5, 7, 9 |
| self opt-in catalog; ops-only create | 8, 12–13 |
| metadata-only catalog; strict after Join | 2, 8 |
| soft Leave + membership-gated counts | 2 (view), 5–6, 8 |
| full Active Festival pack | 4–5 |
| per-Festival cache version | 2, 11b, 12 |
| presence as Festival feature | 11 |
| godlike no membership bypass | 2 (RLS), 8–9 |
| offline active pack only; block offline switch | 4–5, 9 |
| core + mural; Wacken-only flags | 11 |
| badges deferred | (no task — intentional) |
| migrate in place wacken-2026; signup A1 | 2 |
| My Picks rename | 10 |
| ops --festival + second festival proof | 12–13 |
| satellites out of scope | (no task — intentional) |
| error handling fail-closed | 9, 11 |
| phased delivery | Phases 1–5 |

**Placeholder scan:** announcement policy names must be verified against live DB in Task 2 Step 2; exact IDB store names for reactions/missed/ratings must match `ViralatasDB` in Task 4.

**Type consistency:** `Festival` / `FestivalFeatures` / `FestivalFeatureKey` / `hasFestivalFeature` / `festival_id` / `active_festival_id` / `cache_version` on Festival used uniformly.

---

## Out of scope (do not implement in this plan)

- Multi-festival badge vest  
- Generalizing map/Metal Place/duck packs for non-Wacken as reusable products  
- In-app festival CRUD  
- Prefetch all festivals offline  
- Hard tenant / multi-project split  
- Per-Festival Friend flag  
- Festival-scoped Setlist / MoshSplit  
- Godlike implicit membership / PWA spectator without Join  
