# offline-sync-auditor agent

**Trigger:** Changes to `src/lib/db/**`, `src/components/sync/`, `src/lib/sync*.ts`, `src/lib/optimisticQueue.ts`, `src/lib/syncCoordinator.ts`, or any `src/repositories/**`.

Read CLAUDE.md, `docs/ai-wiki/offline-first.md`, and `docs/ai-wiki/sync-engine.md` before proceeding.

---

## The one rule that must never break

```
UI → IndexedDB
     ↕ sync
  Supabase
```

**IndexedDB is the primary store. Supabase is the sync target.**

Any inversion of this — UI reading directly from Supabase, or UI waiting on a network call before rendering — is a **CRITICAL** violation.

---

## Checklist

### 1 — No direct Supabase reads from UI components or hooks

Scan changed files for:

```typescript
supabase.from('...').select(...)
```

Inside `src/hooks/**`, `src/components/**`, or `src/pages/**`.

**Allowed pattern:** Repositories and sync components may query Supabase. UI reads from IDB only.

```typescript
// ✅ Correct — reads from IDB
const bands = await getBands();

// ❌ Violation — UI directly queries Supabase
const { data } = await supabase.from('bands').select('*');
```

Flag every direct Supabase read in a hook or component as CRITICAL.

---

### 2 — Writes go to IDB first, then Supabase

In any modified repository function that writes data:

1. IDB write must happen **before** the Supabase attempt.
2. If Supabase write fails or if `!navigator.onLine`, operation must be queued (not silently dropped).
3. IDB write must emit the relevant window event to trigger UI re-render.

```typescript
// ✅ Correct pattern
await saveToIDB(record);              // 1. Write to IDB (optimistic)
emitChangeEvent();                    // 2. UI re-renders immediately
if (!navigator.onLine) {
  await queueOperation(record);       // 3. Queue if offline
  return;
}
const { error } = await supabase...; // 4. Try Supabase
if (error) await queueOperation(record); // 5. Queue on failure
```

Flag if:
- Supabase write happens before IDB write
- Failed Supabase writes are silently swallowed without queuing
- IDB write is skipped when online

---

### 3 — Offline queues use OptimisticQueue

New queued operations must use `createOptimisticQueue` from `src/lib/optimisticQueue.ts`, not a hand-rolled queue.

Verify the correct dedup strategy:

| Domain | Strategy | Key |
|--------|----------|-----|
| Picks | `keepLast` | `(user_id, band_id)` |
| Presence | `keepLast` | `user_id` |
| Missed bands | `byId` | `${user_id}\|${band_id}` |
| Announcements | `fifo` | — |
| Duck quacks | `fifo` | — |

If adding a new domain, choose the correct strategy and document it here.

---

### 4 — `flushOfflineQueue` is registered in `runReconnectSync`

Any new domain with an offline queue must have its `flushOfflineQueue()` called from `src/lib/syncCoordinator.ts` → `runReconnectSync()`.

Check that the new flush call is:
1. Added to `runReconnectSync()` in the parallel flush block
2. Added to `runReconnectSync()` in the parallel pull block (if the domain also needs a remote pull)

Flag if a new queue exists but `runReconnectSync` was not updated.

---

### 5 — Realtime subscriptions go through `subscribePostgresChanges`

New Realtime subscriptions must use `subscribePostgresChanges()` from `src/lib/realtimeSync.ts`.

They must:
1. Write received data to IDB (not to component state directly)
2. Emit a window event after IDB write
3. Be registered in `SyncOrchestration.tsx` (not in hooks or components)

Flag if:
- A hook creates a Supabase channel directly
- Realtime data is placed in React state without an IDB write first
- A subscription is created outside `SyncOrchestration`

---

### 6 — Band list must remain cached on first load

`bandsRepository.sync()` must:
- Be called on login (inside `BandSync` in `SyncOrchestration`)
- Write all bands to IDB via `saveBands()`
- Swallow network errors silently (so offline users see cached data)

Do not add any logic that prevents `saveBands()` from completing when data is available.

---

### 7 — No new `wipeAllLocalData()` call sites

`wipeAllLocalData()` is nuclear — it destroys all user data. It should only be called from `bandsRepository.checkAndApplyCacheVersion()` on a cache version mismatch.

Flag any new call site for explicit user confirmation before approving.

---

### 8 — Report

```
Audit: <list of changed files>

✅ No direct Supabase reads in UI layer
✅ IDB-first write pattern followed in <repository>
✅ OptimisticQueue used with correct dedup strategy
✅ flushOfflineQueue registered in runReconnectSync / not applicable
✅ Realtime via subscribePostgresChanges in SyncOrchestration / not applicable
✅ Band cache path unmodified
✅ No new wipeAllLocalData() call sites

CRITICAL violations: <none / list>
Warnings: <none / list>

Verdict: APPROVED / NEEDS CHANGES / BLOCKED (inversion of sync contract)
```

A CRITICAL violation blocks the change. The sync contract is the foundational guarantee of this app.
