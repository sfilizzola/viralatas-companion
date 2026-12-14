# MoshSplit Feature Flag — Design Spec

**Date:** 2026-06-08  
**Feature slug:** `moshsplit-feature-flag`  
**Status:** Approved, pending implementation

---

## Problem

`MoshSplitSection` is currently always rendered in `ProfilePage` (when the user has an email). There is no way to hide it during development or after a breaking change without a code deploy. A feature flag is needed to show/hide the component on demand.

---

## Decision

Follow the **registration-style direct fetch** pattern — the same pattern used by `registration_enabled` in `app_settings`. No context or hook is needed because `MoshSplitSection` has exactly one call site (`ProfilePage.tsx`). A full context (duck pattern) would be overkill for a single consumer.

**Rationale for pattern choice:**
- Duck got a context because it gates UI in two independent pages (`RightNowPage` + `LineupPage`) that need shared reactive state.
- Registration uses direct fetch because each page just needs a one-time gate at mount.
- MoshSplit has one call site → registration pattern is the correct fit.

---

## Architecture

```
app_settings.moshsplit_enabled (Supabase)
  ↓
getMoshSplitEnabled() / setMoshSplitEnabled()  (src/lib/appSettings.ts)
  ↓
ProfilePage — fetch on mount, conditional render
  ↓
<MoshSplitSection userEmail={...} />  (shown only when enabled)
```

---

## Database

**Migration:** `supabase/migrations/YYYYMMDD_moshsplit_enabled.sql`

```sql
ALTER TABLE public.app_settings
  ADD COLUMN moshsplit_enabled BOOLEAN NOT NULL DEFAULT false;
```

- Default `false` — hidden until explicitly enabled (safe default during dev).
- No new table, no RLS changes — existing policies cover it:
  - `app_settings_select`: all authenticated users can read
  - `app_settings_update`: only `sfilizzola@gmail.com` (godlike) can write

---

## Service layer

**File:** `src/lib/appSettings.ts`

Two new functions matching the registration pattern:

```ts
export async function getMoshSplitEnabled(): Promise<boolean> {
  // reads app_settings.moshsplit_enabled
  // fail-open to false on error (keeps it hidden if Supabase unreachable)
}

export async function setMoshSplitEnabled(enabled: boolean): Promise<void> {
  // updates app_settings.moshsplit_enabled + updated_at
}
```

Fail-open default is `false` — safer than `true` since the flag is being introduced to hide a component under development.

---

## UI gate

**File:** `src/pages/ProfilePage.tsx`

```tsx
const [moshSplitEnabled, setMoshSplitEnabledState] = useState(false);

useEffect(() => {
  getMoshSplitEnabled().then(setMoshSplitEnabledState);
}, []);

// in JSX, replace current unconditional render:
{moshSplitEnabled && <MoshSplitSection userEmail={user.email ?? ''} />}
```

No loading state needed — `MoshSplitSection` already handles its own internal loading/error/not_found states. The section simply won't mount when disabled.

---

## Admin toggle

**File:** `src/components/profile/FeatureFlagsSection.tsx`

New row inside the existing Feature Flags section in `GodlikeAdminPanel`. Structure mirrors the duck/registration toggle:
- Label + description
- Enabled/disabled status chip
- Toggle button
- Error state

On toggle: calls `setMoshSplitEnabled()`. No refresh hook needed — `ProfilePage` re-fetches the flag on next mount.

---

## i18n

New keys in all four locales: `src/i18n/GodlikeAdmin_{en,br,es,de}.json`

| Key | Purpose |
|---|---|
| `moshsplitToggle` | Toggle button label |
| `moshsplitToggleDescription` | One-line description in admin UI |
| `moshsplitEnabled` | Status chip — enabled state |
| `moshsplitDisabled` | Status chip — disabled state |
| `moshsplitLoading` | Loading state label |
| `moshsplitToggleError` | Error message on toggle failure |

---

## Files touched

| File | Change |
|---|---|
| `supabase/migrations/YYYYMMDD_moshsplit_enabled.sql` | New migration — ADD COLUMN |
| `src/lib/appSettings.ts` | +2 functions (`getMoshSplitEnabled`, `setMoshSplitEnabled`) |
| `src/pages/ProfilePage.tsx` | Fetch flag on mount, conditional render of `MoshSplitSection` |
| `src/components/profile/FeatureFlagsSection.tsx` | New toggle row in Feature Flags section |
| `src/i18n/GodlikeAdmin_en.json` | 6 new keys |
| `src/i18n/GodlikeAdmin_br.json` | 6 new keys |
| `src/i18n/GodlikeAdmin_es.json` | 6 new keys |
| `src/i18n/GodlikeAdmin_de.json` | 6 new keys |

**Total scope:** ~60 lines across 8 files. No new files, no new contexts, no new hooks.

---

## Out of scope

- No IndexedDB caching — `app_settings` flags are not cached offline (consistent with duck and registration).
- No Realtime subscription — admin toggle takes effect on next `ProfilePage` mount (acceptable; this is a dev-facing flag, not a real-time UX concern).
- No role restriction — when disabled, the flag hides MoshSplit for everyone including godlike (full killswitch, same as duck).
- No tests — `MoshSplitSection` has no existing tests; this flag adds no new logic to test beyond the existing `appSettings.ts` pattern.
