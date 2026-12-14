# MoshSplit Feature Flag — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an `app_settings.moshsplit_enabled` boolean flag (default `false`) that a godlike admin can toggle to show or hide `MoshSplitSection` for all users.

**Architecture:** New column in the existing `app_settings` singleton table. Two new functions in `src/lib/appSettings.ts` following the registration pattern (direct fetch, no context). `ProfilePage` fetches the flag on mount and conditionally renders `MoshSplitSection`. Admin toggle added to `FeatureFlagsSection` alongside the existing registration/duck/playlist toggles.

**Tech Stack:** Supabase PostgreSQL (migration), TypeScript, React (useState + useEffect), Vite/React project.

---

## File Map

| File | Change |
|---|---|
| `supabase/migrations/20260608000000_moshsplit_enabled.sql` | **Create** — ADD COLUMN migration |
| `src/lib/appSettings.ts` | **Modify** — add `getMoshSplitEnabled` + `setMoshSplitEnabled` |
| `src/pages/ProfilePage.tsx` | **Modify** — fetch flag in `ProfileForm`, conditional render of `MoshSplitSection` |
| `src/components/profile/FeatureFlagsSection.tsx` | **Modify** — add moshsplit state, effect, handler, and JSX block |
| `src/i18n/GodlikeAdmin_en.json` | **Modify** — add 6 keys |
| `src/i18n/GodlikeAdmin_br.json` | **Modify** — add 6 keys |
| `src/i18n/GodlikeAdmin_es.json` | **Modify** — add 6 keys |
| `src/i18n/GodlikeAdmin_de.json` | **Modify** — add 6 keys |

---

## Task 1: Database migration

**Files:**
- Create: `supabase/migrations/20260608000000_moshsplit_enabled.sql`

- [ ] **Step 1: Create the migration file**

```sql
-- Add moshsplit_enabled flag to app_settings singleton.
-- Default false: hidden until explicitly enabled by godlike admin.
ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS moshsplit_enabled BOOLEAN NOT NULL DEFAULT false;
```

- [ ] **Step 2: Apply to local Supabase**

```bash
supabase db reset
```

Expected: migration runs cleanly with no errors.

- [ ] **Step 3: Verify column exists**

```bash
supabase db diff
```

Expected: diff shows no pending changes (column is present).

- [ ] **Step 4: Commit**

```bash
rtk git add supabase/migrations/20260608000000_moshsplit_enabled.sql
rtk git commit -m "feat: add moshsplit_enabled column to app_settings"
```

---

## Task 2: Service layer

**Files:**
- Modify: `src/lib/appSettings.ts`

- [ ] **Step 1: Add `getMoshSplitEnabled` and `setMoshSplitEnabled` at the end of the file**

Append after the last function (`setPlaylistTesting`):

```ts
// Defaults to false on any error so a network failure keeps MoshSplit hidden
// rather than accidentally showing a broken component to all users.
export async function getMoshSplitEnabled(): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('moshsplit_enabled')
      .limit(1)
      .single();

    if (error) {
      console.error('Failed to fetch moshsplit_enabled flag:', error);
      return false;
    }

    return data?.moshsplit_enabled ?? false;
  } catch (err) {
    console.error('Error fetching moshsplit_enabled flag:', err);
    return false;
  }
}

export async function setMoshSplitEnabled(enabled: boolean): Promise<boolean> {
  try {
    const { data: settings, error: fetchError } = await supabase
      .from('app_settings')
      .select('id')
      .limit(1)
      .single();

    if (fetchError || !settings) {
      console.error('Failed to fetch app settings row:', fetchError);
      throw fetchError ?? new Error('App settings row not found');
    }

    const { error } = await supabase
      .from('app_settings')
      .update({
        moshsplit_enabled: enabled,
        updated_at: new Date().toISOString(),
      })
      .eq('id', settings.id);

    if (error) {
      console.error('Failed to update moshsplit_enabled flag:', error);
      throw error;
    }

    return true;
  } catch (err) {
    console.error('Error updating moshsplit_enabled flag:', err);
    throw err;
  }
}
```

- [ ] **Step 2: Build check**

```bash
rtk npm run build
```

Expected: no TypeScript errors.

- [ ] **Step 3: Commit**

```bash
rtk git add src/lib/appSettings.ts
rtk git commit -m "feat: add getMoshSplitEnabled / setMoshSplitEnabled"
```

---

## Task 3: Gate MoshSplitSection in ProfilePage

**Files:**
- Modify: `src/pages/ProfilePage.tsx`

The `MoshSplitSection` is rendered inside the `ProfileForm` inner component (line 112). The flag must be fetched there.

- [ ] **Step 1: Add the import at the top of `ProfilePage.tsx`**

The file already imports `useState` and `useEffect` from React (line 1). Add `getMoshSplitEnabled` to the existing `appSettings` import block. Currently there is no appSettings import — add it:

```ts
import { getMoshSplitEnabled } from '../lib/appSettings';
```

Place it after the existing `announcementsRepository` import (line 8).

- [ ] **Step 2: Add state and effect inside `ProfileForm`**

Inside the `ProfileForm` function, after the existing `showWrapTeaser` line (line 88), add:

```ts
const [moshSplitEnabled, setMoshSplitEnabledState] = useState(false);

useEffect(() => {
  getMoshSplitEnabled().then(setMoshSplitEnabledState);
}, []);
```

- [ ] **Step 3: Gate the render**

Replace the unconditional `<MoshSplitSection>` (line 112):

```tsx
// Before:
<MoshSplitSection userEmail={user.email ?? ''} />

// After:
{moshSplitEnabled && <MoshSplitSection userEmail={user.email ?? ''} />}
```

- [ ] **Step 4: Build check**

```bash
rtk npm run build
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
rtk git add src/pages/ProfilePage.tsx
rtk git commit -m "feat: gate MoshSplitSection behind moshsplit_enabled flag"
```

---

## Task 4: Admin toggle in FeatureFlagsSection

**Files:**
- Modify: `src/components/profile/FeatureFlagsSection.tsx`

- [ ] **Step 1: Add `getMoshSplitEnabled` and `setMoshSplitEnabled` to the import**

Current import (line 1–9):
```ts
import {
  getRegistrationEnabled,
  setRegistrationEnabled,
  getDuckEnabled,
  setDuckEnabled,
  getPlaylistTesting,
  setPlaylistTesting,
} from '../../lib/appSettings';
```

Replace with:
```ts
import {
  getRegistrationEnabled,
  setRegistrationEnabled,
  getDuckEnabled,
  setDuckEnabled,
  getPlaylistTesting,
  setPlaylistTesting,
  getMoshSplitEnabled,
  setMoshSplitEnabled,
} from '../../lib/appSettings';
```

- [ ] **Step 2: Add moshsplit state declarations**

After the existing playlist state declarations (after line 28), add:

```ts
const [moshSplitFeatureEnabled, setMoshSplitFeatureEnabledState] = useState(false);
const [moshSplitFeatureLoading, setMoshSplitFeatureLoading] = useState(false);
const [moshSplitFeatureError, setMoshSplitFeatureError] = useState<string | null>(null);
```

- [ ] **Step 3: Add load effect**

After the existing `loadPlaylistTestingStatus` effect (after line 65), add:

```ts
useEffect(() => {
  async function loadMoshSplitFeatureStatus() {
    try {
      const enabled = await getMoshSplitEnabled();
      setMoshSplitFeatureEnabledState(enabled);
    } catch (error) {
      console.error('Failed to load moshsplit_enabled flag:', error);
    }
  }
  loadMoshSplitFeatureStatus();
}, []);
```

- [ ] **Step 4: Add toggle handler**

After the existing `handleTogglePlaylistTesting` handler (after line 115), add:

```ts
const handleToggleMoshSplitFeature = useCallback(async () => {
  setMoshSplitFeatureLoading(true);
  setMoshSplitFeatureError(null);
  try {
    const newValue = !moshSplitFeatureEnabled;
    await setMoshSplitEnabled(newValue);
    setMoshSplitFeatureEnabledState(newValue);
  } catch (error) {
    console.error('Failed to toggle moshsplit_enabled flag:', error);
    setMoshSplitFeatureError(t('moshsplitToggleError'));
    setTimeout(() => setMoshSplitFeatureError(null), 3000);
  } finally {
    setMoshSplitFeatureLoading(false);
  }
}, [moshSplitFeatureEnabled, t]);
```

- [ ] **Step 5: Add JSX block**

In the return statement, after the closing `</div>` of the playlist section (after line 185), add:

```tsx
<div className={styles.registrationSection}>
  <h4 className={styles.registrationSectionTitle}>{t('moshsplitToggle')}</h4>
  <p className={styles.registrationSectionDescription}>{t('moshsplitToggleDescription')}</p>
  {moshSplitFeatureError && <p className={styles.registrationError}>{moshSplitFeatureError}</p>}
  <div className={styles.registrationControlRow}>
    <button
      className={`${styles.registrationToggleButton} ${moshSplitFeatureEnabled ? styles.enabled : styles.disabled}`}
      onClick={handleToggleMoshSplitFeature}
      disabled={moshSplitFeatureLoading}
      type="button"
    >
      {moshSplitFeatureLoading
        ? t('moshsplitLoading')
        : moshSplitFeatureEnabled
          ? t('moshsplitEnabled')
          : t('moshsplitDisabled')}
    </button>
    <span className={styles.registrationStatus}>
      {moshSplitFeatureEnabled ? '🟢' : '🔴'}
    </span>
  </div>
</div>
```

- [ ] **Step 6: Build check**

```bash
rtk npm run build
```

Expected: no errors.

- [ ] **Step 7: Commit**

```bash
rtk git add src/components/profile/FeatureFlagsSection.tsx
rtk git commit -m "feat: add MoshSplit toggle to FeatureFlagsSection"
```

---

## Task 5: i18n keys — all four locales

**Files:**
- Modify: `src/i18n/GodlikeAdmin_en.json`
- Modify: `src/i18n/GodlikeAdmin_br.json`
- Modify: `src/i18n/GodlikeAdmin_es.json`
- Modify: `src/i18n/GodlikeAdmin_de.json`

Add the 6 keys to each file. Place them after the `playlistToggleError` key in each file.

- [ ] **Step 1: Add to `GodlikeAdmin_en.json`**

After `"playlistToggleError": "Failed to update. Try again.",` add:

```json
"moshsplitToggle": "MoshSplit 💸",
"moshsplitToggleDescription": "Show or hide the MoshSplit expense section on the Profile page. Turn off while the feature is under development.",
"moshsplitEnabled": "Visible",
"moshsplitDisabled": "Hidden",
"moshsplitLoading": "Updating...",
"moshsplitToggleError": "Update failed. Try again.",
```

- [ ] **Step 2: Add to `GodlikeAdmin_br.json`**

After `"playlistToggleError"` key add:

```json
"moshsplitToggle": "MoshSplit 💸",
"moshsplitToggleDescription": "Mostra ou esconde a seção de gastos do MoshSplit na página de Perfil. Desative enquanto o recurso está em desenvolvimento.",
"moshsplitEnabled": "Visível",
"moshsplitDisabled": "Oculto",
"moshsplitLoading": "Atualizando...",
"moshsplitToggleError": "Falha ao atualizar. Tente novamente.",
```

- [ ] **Step 3: Add to `GodlikeAdmin_es.json`**

After `"playlistToggleError"` key add:

```json
"moshsplitToggle": "MoshSplit 💸",
"moshsplitToggleDescription": "Muestra u oculta la sección de gastos de MoshSplit en la página de Perfil. Desactívalo mientras la funcionalidad está en desarrollo.",
"moshsplitEnabled": "Visible",
"moshsplitDisabled": "Oculto",
"moshsplitLoading": "Actualizando...",
"moshsplitToggleError": "Error al actualizar. Inténtalo de nuevo.",
```

- [ ] **Step 4: Add to `GodlikeAdmin_de.json`**

After `"playlistToggleError"` key add:

```json
"moshsplitToggle": "MoshSplit 💸",
"moshsplitToggleDescription": "Zeigt oder versteckt den MoshSplit-Ausgabenbereich auf der Profilseite. Deaktivieren, solange das Feature noch in Entwicklung ist.",
"moshsplitEnabled": "Sichtbar",
"moshsplitDisabled": "Versteckt",
"moshsplitLoading": "Aktualisierung...",
"moshsplitToggleError": "Aktualisierung fehlgeschlagen. Erneut versuchen.",
```

- [ ] **Step 5: Build check**

```bash
rtk npm run build
```

Expected: no errors.

- [ ] **Step 6: Run tests**

```bash
rtk npm test
```

Expected: all tests pass (no i18n or ProfilePage tests are affected by this change).

- [ ] **Step 7: Commit**

```bash
rtk git add src/i18n/GodlikeAdmin_en.json src/i18n/GodlikeAdmin_br.json src/i18n/GodlikeAdmin_es.json src/i18n/GodlikeAdmin_de.json
rtk git commit -m "feat: add moshsplit feature flag i18n keys (all 4 locales)"
```

---

## Task 6: Apply migration to production + enable flag when ready

> This task is intentionally last. Complete Tasks 1–5 first and verify the feature locally.

- [ ] **Step 1: Apply migration to production Supabase**

```bash
supabase db push
```

Expected: migration `20260608000000_moshsplit_enabled.sql` applied cleanly.

- [ ] **Step 2: Verify column in production**

In Supabase Dashboard → Table Editor → `app_settings` → confirm `moshsplit_enabled` column exists with value `false`.

- [ ] **Step 3: Enable when ready**

Log in as `sfilizzola@gmail.com` → Profile → Godlike Powers → Feature Flags → "MoshSplit 💸" → toggle to Visible.

Verify `MoshSplitSection` appears on Profile for a regular user.

---

## Self-Review

**Spec coverage:**
- ✅ `app_settings.moshsplit_enabled` column — Task 1
- ✅ `getMoshSplitEnabled` / `setMoshSplitEnabled` — Task 2
- ✅ Gate in `ProfilePage` — Task 3
- ✅ Admin toggle in `FeatureFlagsSection` — Task 4
- ✅ All 4 locales — Task 5
- ✅ Default `false` — in migration and service fail-open
- ✅ Full killswitch for all users — confirmed by gate in `ProfileForm` (no role check)
- ✅ Production apply procedure — Task 6

**Placeholder scan:** No TBDs. All code blocks are complete.

**Type consistency:** `getMoshSplitEnabled` returns `Promise<boolean>`, consumed as `boolean` via `.then(setMoshSplitEnabledState)` where state is `useState(false)`. `setMoshSplitEnabled` takes `boolean`, called with `!moshSplitFeatureEnabled`. Consistent throughout.
