# Camp HQ Geolocation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Godlike sets campground GPS on arrival (stable for the festival). Vira-latas open **Campground** in native Maps from the Mural **C+** strip or **map D1 dock** — never from `/now`, never overlaid on crew dots. Domain terms → `CONTEXT.md`.

**Architecture:** `app_settings.camping_latitude/longitude` in Supabase; mirrored to IndexedDB store `camp_location` (offline reads). Pure helpers in `campLocation.ts`; repository sync on boot + admin save; `useCampLocation` hook feeds UI. Tap opens universal Google Maps URL; long-press opens `CampLocationSheet`.

**Tech Stack:** React 19 + Vite PWA, Supabase PostgreSQL, IndexedDB (`idb`), Vitest + Testing Library.

**Design spec:** `docs/superpowers/specs/2026-06-26-camp-location-design.md`  
**Grill decisions:** `docs/superpowers/plans/2026-06-26-camp-location.md` § Grill session decisions (2026-06-26) · `CONTEXT.md`  
**Visual variants (huashu):** `docs/superpowers/prototypes/camp-location/variants.html` — open in browser to compare.

---

## Design — variants for approval

> **Gate:** Do not implement `CampHqCard` / map camp UI until choices below are locked.

### Mural `CampHqCard — **LOCKED: C+** (nav strip + green gaffer tape)**

Hybrid of **C** (compact useful-link row: icon + mono title + arrow) and **B** tape (small green gaffer strip, top-left — signals ops info, not a user post).

**Spec:**
- `position: relative`; min-height ~48px; flex row like variant C
- Green gaffer tape: ~36×14px, `rgba(95,208,187,0.28)` fill, rotated −4°, offset top-left (not centered like flyer posts)
- No avatar, reactions, or moderation chrome
- Same tap / long-press behavior as plan
- Prototype: `docs/superpowers/prototypes/camp-location/variants-v2.html` (mural section)

**Shared component:** Reuse `CampHqCard` (or shared `CampNavStrip` styles) on Mural; map external placement uses same strip grammar for consistency.

### Map page — **no overlay on minimap** (pick one)

Crew avatar dots and a camp pin on the same image caused confusion. Camp GPS must live **outside** `MinimapOverlay`.

| ID | Name | Placement | Notes |
|----|------|-----------|-------|
| **D1** | **Dock under map** | Full-width strip directly below map image (same max-width), 8px gap | **Recommended** — reads as map legend; reuses C+ strip |
| **D2** | **Above map** | «Real world» mono kicker + C+ strip, then cartoon map | Clear separation cartoon vs GPS |
| **D3** | **Header HQ chip** | Green chip beside Stages button in `MapPage` header | Always visible; map stays clean |
| **D4** | **Above timeline** | C+ strip in footer dock between map and `TimelineScrubber` | Thumb-reachable |
| **D5** | **Minimal link** | Underlined mono link under map | Lowest visual weight |
| **D6** | **Connector card** | Dashed card below map + subtle line toward camping zone | Explicit «not on this map» copy |

Prototype (full phone mocks): `docs/superpowers/prototypes/camp-location/variants-v2.html`

**Removed:** M1/M2 in-map markers — do not implement.

### Long-press sheet (fixed)

Single `CampLocationSheet` for all surfaces. See `variants.html` sheet section.

### Shared icon

Tent + pin SVG, `--signal-ok-bright`. One `CampPinIcon` for strip + sheet.

### Locked choices

```
Mural:     C+ (nav strip + green gaffer tape) — LOCKED
Map page:  D1 (dock under minimap, same width) — LOCKED
```

---

## Grill session decisions (2026-06-26)

Domain glossary → `CONTEXT.md` (**Campground** vs **Camping presence group** / “Vira-Latas HQ” on `/now`).

| Topic | Decision |
|-------|----------|
| **Strip / sheet title** | **Campground** — not “Vira-Latas HQ” (`/now` keeps HQ for the live camping presence group only) |
| **Title i18n** | en Campground · br Acampamento · es Campamento · de Campingplatz |
| **Lifecycle** | Godlike sets on arrival; stable until festival end; no mid-festival edits expected |
| **Cross-device sync** | v1 OK without Realtime on `app_settings`; other devices pick up on page load / `useCampLocation` mount sync |
| **Pre-festival QA** | Godlike **one-tap clear** (no confirm dialog) to hide/show surfaces while testing |
| **`festival:reset`** | **Preserve** `camping_latitude` / `camping_longitude` in `app_settings` (ops metadata, like Metal Place) |
| **Desktop** | Tap → Maps only; no `⋯` affordance; long-press sheet is mobile-only |
| **Admin input** | **Decimal pair only** (`lat, lng`); no Google Maps URL / Plus Code parsing |
| **Hints** | Mural: tap/long-press hint · `/map` dock: **map-specific** hint (real world vs cartoon minimap) |
| **Blocked posters** | Still see and use Campground strip on Mural (ops navigation, not social) |
| **Sheet heading** | **Campground** (same 4 locale strings as strip title) |

**Mural hint i18n (`campHqHint`):**

| Locale | Copy |
|--------|------|
| en | Tap for Maps · hold to copy |
| br | Toque para Maps · segure para copiar |
| es | Toca para Maps · mantén para copiar |
| de | Tippen für Maps · halten zum Kopieren |

**Map dock hint i18n (`campMapHint`):**

| Locale | Copy |
|--------|------|
| en | Real campground · tap for Maps |
| br | Acampamento real · toque para Maps |
| es | Campamento real · toca para Maps |
| de | Echter Campingplatz · tippen für Maps |

---

## File map

| File | Responsibility |
|------|----------------|
| `supabase/migrations/20260626000000_app_settings_camp_location.sql` | DDL |
| `src/types/index.ts` | `CampLocation` type |
| `src/lib/supabase.types.ts` | Generated-style Row/Update extension |
| `src/services/campLocation.ts` | Parse, validate, format, URL, `openCampInMaps` |
| `src/lib/db/events.ts` | `CAMP_LOCATION_CHANGED_EVENT` |
| `src/lib/db/types.ts` | `camp_location` store typing |
| `src/lib/db/connection.ts` | DB_VERSION 13 + store creation |
| `src/lib/db/campLocation.ts` | IDB load/save/clear + event emit |
| `src/lib/db/index.ts` | Re-export camp location helpers |
| `src/repositories/campLocation.ts` | Supabase sync + admin save/clear |
| `src/hooks/useCampLocation.ts` | IDB read + background sync |
| `src/hooks/useLongPress.ts` | Tap vs long-press discrimination |
| `src/components/icons/CampPinIcon.tsx` | Shared tent + pin SVG |
| `src/components/camp/CampLocationSheet.tsx` | Long-press bottom sheet |
| `src/components/camp/CampHqCard.tsx` | Mural info card (variant **C+**) |
| `src/components/camp/CampMapDock.tsx` | Map page D1 dock — reuses `CampNavStrip` below minimap |
| `src/components/camp/useCampLocationActions.ts` | Shared tap/long-press + sheet state |
| `src/components/profile/CampingLocationAdminSection.tsx` | Godlike admin |
| `src/components/profile/GodlikeAdminPanel.tsx` | Wire admin section |
| `src/pages/AnnouncementsPage.tsx` | Mount `CampHqCard` |
| `src/pages/AnnouncementsPage.module.css` | Card styles |
| `src/pages/MapPage.tsx` | Mount external camp dock (not on minimap) |
| `src/pages/MapPage.module.css` | Dock / header chip styles |
| `src/i18n/CampLocation_{br,en,es,de}.json` | User-facing strings |
| `src/i18n/GodlikeAdmin_{br,en,es,de}.json` | Admin strings |
| `src/__tests__/campLocation.test.ts` | Service unit tests |
| `src/__tests__/campLocationDb.test.ts` | IDB round-trip |
| `src/__tests__/CampHqCard.test.tsx` | Card behavior |
| `src/__tests__/CampingLocationAdminSection.test.tsx` | Admin validation |
| `public/vira-lata-ds.html` | DS section + manifest |
| `docs/ai-wiki/flows/camp-location.md` | Flow doc |
| `docs/ai-wiki/supabase-schema.md` | Column docs |
| `docs/ai-wiki/routes.md` | Surface notes |

---

### Task 1: Database migration

**Files:**
- Create: `supabase/migrations/20260626000000_app_settings_camp_location.sql`
- Modify: `src/lib/supabase.types.ts`

- [ ] **Step 1: Write migration**

```sql
-- Phase 45: Camp HQ geolocation on app_settings singleton.
-- Inherits existing RLS: app_settings_select (anyone reads),
-- app_settings_update (godlike only).

alter table public.app_settings
  add column if not exists camping_latitude double precision null,
  add column if not exists camping_longitude double precision null;
```

- [ ] **Step 2: Extend `app_settings` types in `src/lib/supabase.types.ts`**

Add to `Row`, `Insert`, and `Update`:

```typescript
camping_latitude: number | null;
camping_longitude: number | null;
```

(All three blocks — nullable on Insert/Update with `?`.)

- [ ] **Step 3: Verify migration file exists**

Run: `rtk ls supabase/migrations/20260626000000_app_settings_camp_location.sql`  
Expected: file listed.

---

### Task 2: Pure camp location service (TDD)

**Files:**
- Create: `src/__tests__/campLocation.test.ts`
- Create: `src/services/campLocation.ts`
- Modify: `src/types/index.ts`

- [ ] **Step 1: Add type**

In `src/types/index.ts`:

```typescript
export type CampLocation = {
  lat: number;
  lng: number;
};
```

- [ ] **Step 2: Write failing tests**

Create `src/__tests__/campLocation.test.ts`:

```typescript
import { describe, expect, it, vi } from 'vitest';
import {
  buildCampMapsUrl,
  formatCampCoordinates,
  openCampInMaps,
  parseCampCoordinateInput,
} from '../services/campLocation';

describe('parseCampCoordinateInput', () => {
  it('parses comma-separated coords with spaces', () => {
    expect(parseCampCoordinateInput('54.037809, 9.368845')).toEqual({
      ok: true,
      value: { lat: 54.037809, lng: 9.368845 },
    });
  });

  it('normalizes decimal commas', () => {
    expect(parseCampCoordinateInput('54,037809, 9,368845')).toEqual({
      ok: true,
      value: { lat: 54.037809, lng: 9.368845 },
    });
  });

  it('rejects out-of-range latitude', () => {
    expect(parseCampCoordinateInput('91, 9')).toEqual({ ok: false, error: 'invalid_latitude' });
  });

  it('rejects out-of-range longitude', () => {
    expect(parseCampCoordinateInput('54, 181')).toEqual({ ok: false, error: 'invalid_longitude' });
  });

  it('rejects single value', () => {
    expect(parseCampCoordinateInput('54.03')).toEqual({ ok: false, error: 'invalid_format' });
  });

  it('rejects empty', () => {
    expect(parseCampCoordinateInput('  ')).toEqual({ ok: false, error: 'invalid_format' });
  });
});

describe('buildCampMapsUrl', () => {
  it('builds universal Google Maps search URL', () => {
    expect(buildCampMapsUrl({ lat: 54.037809, lng: 9.368845 })).toBe(
      'https://www.google.com/maps/search/?api=1&query=54.037809,9.368845',
    );
  });
});

describe('formatCampCoordinates', () => {
  it('formats to 6 decimal places', () => {
    expect(formatCampCoordinates({ lat: 54.037809, lng: 9.368845 })).toBe('54.037809, 9.368845');
  });
});

describe('openCampInMaps', () => {
  it('opens URL in new tab', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    openCampInMaps({ lat: 54, lng: 9 });
    expect(open).toHaveBeenCalledWith(
      'https://www.google.com/maps/search/?api=1&query=54,9',
      '_blank',
      'noopener,noreferrer',
    );
    open.mockRestore();
  });
});
```

- [ ] **Step 3: Run tests — expect FAIL**

Run: `rtk npm test -- src/__tests__/campLocation.test.ts`  
Expected: FAIL — module not found.

- [ ] **Step 4: Implement service**

Create `src/services/campLocation.ts`:

```typescript
import type { CampLocation } from '../types';

export type CampCoordinateParseError =
  | 'invalid_format'
  | 'invalid_latitude'
  | 'invalid_longitude';

export type CampCoordinateParseResult =
  | { ok: true; value: CampLocation }
  | { ok: false; error: CampCoordinateParseError };

function normalizeInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.includes(',')) return trimmed;
  const [latPart, lngPart] = trimmed.split(',').map((s) => s.trim());
  const normalizeNumber = (part: string) => part.replace(/,/g, '.');
  return `${normalizeNumber(latPart)},${normalizeNumber(lngPart)}`;
}

export function parseCampCoordinateInput(raw: string): CampCoordinateParseResult {
  const normalized = normalizeInput(raw);
  const parts = normalized.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length !== 2) return { ok: false, error: 'invalid_format' };

  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { ok: false, error: 'invalid_format' };
  }
  if (lat < -90 || lat > 90) return { ok: false, error: 'invalid_latitude' };
  if (lng < -180 || lng > 180) return { ok: false, error: 'invalid_longitude' };

  return { ok: true, value: { lat, lng } };
}

export function buildCampMapsUrl(location: CampLocation): string {
  return `https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}`;
}

export function formatCampCoordinates(location: CampLocation): string {
  return `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`;
}

export function openCampInMaps(location: CampLocation): void {
  window.open(buildCampMapsUrl(location), '_blank', 'noopener,noreferrer');
}

export function isCampLocation(
  value: { lat: number | null; lng: number | null } | null | undefined,
): value is CampLocation {
  return value != null && value.lat != null && value.lng != null;
}
```

- [ ] **Step 5: Run tests — expect PASS**

Run: `rtk npm test -- src/__tests__/campLocation.test.ts`  
Expected: all green.

---

### Task 3: IndexedDB camp_location store

**Files:**
- Modify: `src/lib/db/connection.ts` (DB_VERSION 12 → 13)
- Modify: `src/lib/db/types.ts`
- Modify: `src/lib/db/events.ts`
- Create: `src/lib/db/campLocation.ts`
- Modify: `src/lib/db/index.ts`
- Create: `src/__tests__/campLocationDb.test.ts`
- Modify: `src/__tests__/db.test.ts` (add store to wipe expectations if needed)

- [ ] **Step 1: Add event constant**

In `src/lib/db/events.ts`:

```typescript
export const CAMP_LOCATION_CHANGED_EVENT = 'viralatas:camp-location-changed';
```

- [ ] **Step 2: Add store to `ViralatasDB` in `src/lib/db/types.ts`**

```typescript
camp_location: {
  key: string;
  value: import('../../types').CampLocation;
};
```

- [ ] **Step 3: Bump IDB version in `connection.ts`**

- Set `DB_VERSION = 13`
- Add `'camp_location'` to `VIRALATAS_OBJECT_STORES`
- In `upgrade()`:

```typescript
if (!db.objectStoreNames.contains('camp_location')) {
  db.createObjectStore('camp_location');
}
```

- [ ] **Step 4: Create `src/lib/db/campLocation.ts`**

```typescript
import type { CampLocation } from '../../types';
import { getDB } from './connection';
import { CAMP_LOCATION_CHANGED_EVENT } from './events';

const CAMP_LOCATION_KEY = 'current';

function emitCampLocationChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CAMP_LOCATION_CHANGED_EVENT));
  }
}

export async function loadCampLocation(): Promise<CampLocation | null> {
  const db = await getDB();
  const value = await db.get('camp_location', CAMP_LOCATION_KEY);
  return value ?? null;
}

export async function saveCampLocation(location: CampLocation): Promise<void> {
  const db = await getDB();
  await db.put('camp_location', location, CAMP_LOCATION_KEY);
  emitCampLocationChanged();
}

export async function clearCampLocationCache(): Promise<void> {
  const db = await getDB();
  await db.delete('camp_location', CAMP_LOCATION_KEY);
  emitCampLocationChanged();
}
```

- [ ] **Step 5: Re-export from `src/lib/db/index.ts`**

```typescript
export {
  loadCampLocation,
  saveCampLocation,
  clearCampLocationCache,
} from './campLocation';
export { CAMP_LOCATION_CHANGED_EVENT } from './events';
```

- [ ] **Step 6: Write IDB test**

`src/__tests__/campLocationDb.test.ts` — round-trip save/load/clear using existing fake-indexeddb setup (mirror `db.test.ts` metal_place pattern).

- [ ] **Step 7: Run tests**

Run: `rtk npm test -- src/__tests__/campLocationDb.test.ts`  
Expected: PASS.

---

### Task 4: Repository + sync

**Files:**
- Create: `src/repositories/campLocation.ts`
- Modify: `src/repositories/index.ts` (barrel export)

- [ ] **Step 1: Implement repository**

```typescript
import { supabase } from '../lib/supabase';
import {
  clearCampLocationCache,
  loadCampLocation,
  saveCampLocation,
} from '../lib/db';
import { isCampLocation, type CampLocation } from '../services/campLocation';
import type { CampLocation as CampLocationType } from '../types';

function rowToLocation(
  row: { camping_latitude: number | null; camping_longitude: number | null } | null,
): CampLocationType | null {
  if (!row) return null;
  return isCampLocation({ lat: row.camping_latitude, lng: row.camping_longitude })
    ? { lat: row.camping_latitude!, lng: row.camping_longitude! }
    : null;
}

async function syncCampLocation(): Promise<CampLocationType | null> {
  const { data, error } = await supabase
    .from('app_settings')
    .select('camping_latitude, camping_longitude')
    .limit(1)
    .single();

  if (error) {
    return loadCampLocation();
  }

  const location = rowToLocation(data);
  if (location) {
    await saveCampLocation(location);
  } else {
    await clearCampLocationCache();
  }
  return location;
}

async function saveCampLocationRemote(location: CampLocationType): Promise<void> {
  const { data: settings, error: fetchError } = await supabase
    .from('app_settings')
    .select('id')
    .limit(1)
    .single();

  if (fetchError || !settings) {
    throw fetchError ?? new Error('App settings row not found');
  }

  const { error } = await supabase
    .from('app_settings')
    .update({
      camping_latitude: location.lat,
      camping_longitude: location.lng,
      updated_at: new Date().toISOString(),
    })
    .eq('id', settings.id);

  if (error) throw error;
  await saveCampLocation(location);
}

async function clearCampLocationRemote(): Promise<void> {
  const { data: settings, error: fetchError } = await supabase
    .from('app_settings')
    .select('id')
    .limit(1)
    .single();

  if (fetchError || !settings) {
    throw fetchError ?? new Error('App settings row not found');
  }

  const { error } = await supabase
    .from('app_settings')
    .update({
      camping_latitude: null,
      camping_longitude: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', settings.id);

  if (error) throw error;
  await clearCampLocationCache();
}

export const campLocationRepository = {
  loadCampLocation,
  syncCampLocation,
  saveCampLocationRemote,
  clearCampLocationRemote,
};
```

Fix import: `isCampLocation` should live in `campLocation.ts` service — use `CampLocation` type from `../types` only.

- [ ] **Step 2: Export from `src/repositories/index.ts`**

- [ ] **Step 3: Create `src/hooks/useCampLocation.ts`**

Mirror `useMetalPlaceConfig.ts`:

```typescript
import { useEffect, useState } from 'react';
import type { CampLocation } from '../types';
import { CAMP_LOCATION_CHANGED_EVENT, loadCampLocation } from '../lib/db';
import { campLocationRepository } from '../repositories';

export function useCampLocation(): CampLocation | null {
  const [location, setLocation] = useState<CampLocation | null>(null);

  useEffect(() => {
    async function refresh() {
      setLocation(await loadCampLocation());
    }
    refresh();
    campLocationRepository.syncCampLocation().then(setLocation).catch(() => {});
    window.addEventListener(CAMP_LOCATION_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(CAMP_LOCATION_CHANGED_EVENT, refresh);
  }, []);

  return location;
}
```

---

### Task 5: `useLongPress` + shared actions hook

**Files:**
- Create: `src/hooks/useLongPress.ts`
- Create: `src/components/camp/useCampLocationActions.ts`

- [ ] **Step 1: Implement `useLongPress`**

```typescript
import { useCallback, useRef } from 'react';

type Options = {
  delayMs?: number;
};

export function useLongPress(
  onLongPress: () => void,
  onPress: () => void,
  { delayMs = 500 }: Options = {},
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);

  const clear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const onPointerDown = useCallback(() => {
    longPressTriggeredRef.current = false;
    clear();
    timerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      onLongPress();
    }, delayMs);
  }, [clear, delayMs, onLongPress]);

  const onPointerUp = useCallback(() => {
    clear();
    if (!longPressTriggeredRef.current) onPress();
  }, [clear, onPress]);

  const onPointerCancel = useCallback(() => {
    clear();
    longPressTriggeredRef.current = false;
  }, [clear]);

  const onContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);

  return { onPointerDown, onPointerUp, onPointerCancel, onContextMenu };
}
```

- [ ] **Step 2: Shared actions hook**

```typescript
import { useState, useCallback } from 'react';
import type { CampLocation } from '../../types';
import { openCampInMaps } from '../../services/campLocation';
import { useLongPress } from '../../hooks/useLongPress';

export function useCampLocationActions(location: CampLocation) {
  const [sheetOpen, setSheetOpen] = useState(false);

  const openSheet = useCallback(() => setSheetOpen(true), []);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const openMaps = useCallback(() => openCampInMaps(location), [location]);

  const pressHandlers = useLongPress(openSheet, openMaps);

  return { sheetOpen, closeSheet, openMaps, pressHandlers, location };
}
```

---

### Task 6: Camp pin icon + location sheet

**Files:**
- Create: `src/components/icons/CampPinIcon.tsx`
- Create: `src/components/camp/CampLocationSheet.tsx`
- Create: `src/components/camp/CampLocationSheet.module.css`
- Create: `src/i18n/CampLocation_en.json` (+ br, es, de)
- Modify: `src/lib/i18n.ts` — register `CampLocation` namespace if required by loader pattern

- [ ] **Step 1: `CampPinIcon.tsx`**

SVG viewBox `0 0 24 24`, stroke `currentColor`, tent body + pin point; default `size={24}`, `className` prop. Color applied by parent (`color: var(--signal-ok)`).

- [ ] **Step 2: i18n keys (all 4 locales)**

Use key names below (legacy `campHq*` prefix is fine — **values** must say Campground, not Vira-Latas HQ):

```json
{
  "campHqTitle": "Campground",
  "campHqHint": "Tap for Maps · hold to copy",
  "campMapHint": "Real campground · tap for Maps",
  "campHqOpenMaps": "Open in Maps",
  "campHqCopy": "Copy coordinates",
  "campHqCopied": "Copied!",
  "campHqSheetLabel": "Campground",
  "campMapDockLabel": "Open campground in Maps"
}
```

| Key | en | br | es | de |
|-----|----|----|----|-----|
| `campHqTitle` | Campground | Acampamento | Campamento | Campingplatz |
| `campHqHint` | Tap for Maps · hold to copy | Toque para Maps · segure para copiar | Toca para Maps · mantén para copiar | Tippen für Maps · halten zum Kopieren |
| `campMapHint` | Real campground · tap for Maps | Acampamento real · toque para Maps | Campamento real · toca para Maps | Echter Campingplatz · tippen für Maps |
| `campHqSheetLabel` | Campground | Acampamento | Campamento | Campingplatz |
| `campHqOpenMaps` | Open in Maps | Abrir no Maps | Abrir en Maps | In Maps öffnen |
| `campHqCopy` | Copy coordinates | Copiar coordenadas | Copiar coordenadas | Koordinaten kopieren |
| `campHqCopied` | Copied! | Copiado! | ¡Copiado! | Kopiert! |
| `campMapDockLabel` | Open campground in Maps | Abrir acampamento no Maps | Abrir campamento en Maps | Campingplatz in Maps öffnen |

- [ ] **Step 3: `CampLocationSheet`**

Bottom sheet modeled on `LiveCardSheet.module.css` grammar:
- Backdrop click closes
- Heading: `t('campHqSheetLabel')` (**Campground** — grill 2026-06-26)
- Shows `CampPinIcon`, `formatCampCoordinates(location)`, Copy button (`navigator.clipboard.writeText`), primary CTA `openCampInMaps`
- Camping green `--signal-ok` accent border
- Mobile-only entry via long-press; desktop users tap strip → Maps directly (no sheet)

Use `useI18n('CampLocation')`.

---

### Task 7: Mural `CampHqCard` — variant **C+**

**Locked:** Nav strip + small green gaffer tape (see `variants-v2.html`).

**Files:**
- Create: `src/components/camp/CampHqCard.tsx`
- Create: `src/components/camp/CampHqCard.module.css`
- Create: `src/components/camp/CampNavStrip.tsx` (shared strip — reused on Map page)
- Create: `src/components/camp/CampNavStrip.module.css`
- Modify: `src/pages/AnnouncementsPage.tsx`

**C+ CSS notes:**
- Flex row: icon | text (title mono uppercase `--signal-ok-bright` + hint) | `→`
- `.tape`: absolute, top −7px, left 18px, 36×14px, green gaffer, rotate −4deg
- `border: 1px solid var(--border-strong)`; hover: green left gradient wash
- Extract interactive strip into `CampNavStrip` with props `{ showTape?: boolean; hintKey?: 'campHqHint' | 'campMapHint' }` — mural passes `showTape={true}` + `hintKey="campHqHint"`
- Visible to **all** logged-in vira-latas on Mural, including **blocked posters** (grill 2026-06-26)

- [ ] **Step 1: `CampNavStrip` + `CampHqCard` wrapper**

```typescript
export default function CampHqCard() {
  const location = useCampLocation();
  const { t } = useI18n('CampLocation');
  if (!location) return null;

  const { sheetOpen, closeSheet, openMaps, pressHandlers } = useCampLocationActions(location);

  return (
    <>
      <button
        type="button"
        className={styles.campHqCard}
        aria-label={t('campHqTitle')}
        {...pressHandlers}
      >
        <CampPinIcon className={styles.campHqIcon} />
        <div className={styles.campHqText}>
          <span className={styles.campHqTitle}>{t('campHqTitle')}</span>
          <span className={styles.campHqHint}>{t('campHqHint')}</span>
        </div>
      </button>
      {sheetOpen && (
        <CampLocationSheet location={location} onClose={closeSheet} onOpenMaps={openMaps} />
      )}
    </>
  );
}
```

- [ ] **Step 2: CSS** — camping green border/gradient, tape-corner optional (`span.tapeCorner` like announcement cards), mono hint line.

- [ ] **Step 3: Mount in `AnnouncementsPage.tsx`**

After useful links block, before `showArrivalMapTop`:

```tsx
import CampHqCard from '../components/camp/CampHqCard';

// inside <main>, after usefulLinksRow:
<CampHqCard />
```

- [ ] **Step 4: Write `src/__tests__/CampHqCard.test.tsx`**

- Mock `useCampLocation` returning `null` → renders nothing
- Mock location → renders title; `fireEvent.pointerDown` + short `pointerUp` → `openCampInMaps` called (mock service)

- [ ] **Step 5: Run test**

Run: `rtk npm test -- src/__tests__/CampHqCard.test.tsx`  
Expected: PASS.

---

### Task 8: Map page — **D1 dock under minimap** (LOCKED)

**Placement:** Inside `MapPage` `main`, immediately after `MinimapOverlay` — full width matching map max-width (~440px), `margin-top: 8px`. Reuses `CampNavStrip` with `showTape={true}` and `hintKey="campMapHint"` (map-specific copy — grill 2026-06-26).

**Files:**
- Create: `src/components/camp/CampMapDock.tsx` (thin wrapper: `useCampLocation` + `CampNavStrip` + actions)
- Modify: `src/pages/MapPage.tsx`
- Modify: `src/pages/MapPage.module.css` — `.campDockUnder { width: 100%; max-width: 440px; margin-top: var(--s-2); }`

**Do not** modify `MinimapOverlay.tsx` for camp location. **Do not** implement M1/M2 in-map markers.

- [ ] **Step 1: `CampMapDock`**

Thin wrapper below the minimap (not inside overlay):
- Uses `useCampLocation()` — returns `null` if no location
- Renders `CampNavStrip` with `hintKey="campMapHint"`, `showTape={true}`
- `aria-label={t('campMapDockLabel')}`; same `useCampLocationActions` as Mural

- [ ] **Step 2: Wire into `MapPage.tsx`**

Immediately after `<MinimapOverlay />`:

```tsx
<div className={styles.campDockUnder}>
  <CampMapDock />
</div>
```

- [ ] **Step 3: Manual check**

Dev server → set test coords in admin → `/map` → **Campground strip** visible below minimap (not on map image); tap opens maps URL; map hint shows “Real campground…” copy.

---

### Task 9: Godlike admin section

**Files:**
- Create: `src/components/profile/CampingLocationAdminSection.tsx`
- Modify: `src/components/profile/GodlikeAdminPanel.tsx`
- Modify: `src/i18n/GodlikeAdmin_{br,en,es,de}.json`

- [ ] **Step 1: Admin i18n keys**

```json
"campLocationTitle": "🏕 Camp location",
"campLocationDescription": "Paste decimal GPS coordinates for the campground. When set, the Campground strip appears on the Mural and below the festival map.",
"campLocationPlaceholder": "54.037809, 9.368845",
"campLocationSave": "Save coordinates",
"campLocationClear": "Clear coordinates",
"campLocationSaving": "Saving...",
"campLocationSaveSuccess": "Camp location saved.",
"campLocationCleared": "Camp location cleared.",
"campLocationSaveError": "Save failed. Try again.",
"campLocationInvalidFormat": "Enter latitude and longitude separated by a comma.",
"campLocationInvalidLatitude": "Latitude must be between -90 and 90.",
"campLocationInvalidLongitude": "Longitude must be between -180 and 180."
```

Admin accepts **decimal pair only** — no Google Maps share URLs (grill 2026-06-26).

- [ ] **Step 2: `CampingLocationAdminSection`**

- On mount: `loadCampLocation()` → prefill input with `formatCampCoordinates` if set
- Save: `parseCampCoordinateInput` → map errors to i18n → `campLocationRepository.saveCampLocationRemote`
- Clear: **one-tap** → `clearCampLocationRemote` (**no** confirm dialog — pre-festival QA loop; grill 2026-06-26)
- Offline save: show `campLocationSaveError` (match Metal Place — no offline queue)
- Use `ProfilePage.module.css` classes: `metalPlaceSection`, `metalPlaceSectionTitle`, `saveButton`, etc.

- [ ] **Step 3: Wire in `GodlikeAdminPanel.tsx`**

After `<MetalPlaceAdminSection t={t} />`:

```tsx
<CampingLocationAdminSection t={t} />
```

- [ ] **Step 4: Admin tests**

`src/__tests__/CampingLocationAdminSection.test.tsx` — invalid input shows error; valid save calls repository mock.

---

### Task 10: Regression guard — no `/now` imports

- [ ] **Step 1: Grep check**

Run: `rtk grep campLocation src/pages/RightNowPage.tsx src/components/now/`  
Expected: no matches.

- [ ] **Step 2: Optional explicit test**

In `campLocation.test.ts` or new `campLocationSurfaces.test.ts`:

```typescript
import { readFileSync } from 'node:fs';

it('does not wire camp location into /now', () => {
  const src = readFileSync('src/pages/RightNowPage.tsx', 'utf8');
  expect(src).not.toMatch(/CampHqCard|useCampLocation|campLocation/);
});
```

---

### Task 11: Design system + wiki

**Files:**
- Modify: `public/vira-lata-ds.html`
- Create: `docs/ai-wiki/flows/camp-location.md`
- Modify: `docs/ai-wiki/supabase-schema.md`
- Modify: `docs/ai-wiki/routes.md`
- Modify: `docs/ai-wiki/changelog.md`
- Modify: `supabase/seed/festival-reset.ts` (comment only — `app_settings` already preserved)

- [ ] **Step 1: DS** — add `#camp-location` section documenting `CampNavStrip` / `CampHqCard` (Mural C+) + `CampMapDock` (D1); update `#ds-manifest`.

- [ ] **Step 2: Flow doc** — 8-section wiki template: trigger, happy path, offline, admin, source files.

- [ ] **Step 3: Schema doc** — document `camping_latitude`, `camping_longitude` on `app_settings`.

- [ ] **Step 4: Routes doc** — Mural info zone + `/map` external dock notes.

- [ ] **Step 5: Changelog** — dated entry under Added.

- [ ] **Step 6: festival-reset comment**

Under Preserved list, add: `public.app_settings` (includes camp coordinates). Coordinates are **not** cleared on reset (grill 2026-06-26 — godlike overwrites on next arrival).

---

### Task 12: Phase verification

- [ ] **Step 1: Build**

Run: `rtk npm run build`  
Expected: success.

- [ ] **Step 2: Full test suite**

Run: `rtk npm test`  
Expected: all green.

- [ ] **Step 3: Manual QA checklist**

1. Godlike saves valid coords → Mural Campground strip + map dock appear
2. Tap strip → Maps opens
3. Long-press (mobile) → sheet titled **Campground** + copy works
4. Desktop: tap opens Maps; no sheet / no `⋯` required
5. **One-tap clear** (no confirm) → surfaces disappear — repeat set/clear for pre-festival QA
6. Blocked poster account → Campground strip still visible and tappable on Mural
7. Offline after sync → tap still works
8. `/now` has no camp-location UI; minimap has no camp overlay

- [ ] **Step 4: Close phase** (when user requests)

- Append Phase 45 to `docs/ai-wiki/phases-history.md`
- Reset `PHASES.md` to `Next phase: 46`
- Single commit per phase-close rules

---

## Spec coverage checklist

| Spec requirement | Task |
|------------------|------|
| Godlike paste/save/clear | Task 9 |
| Invalid paste errors | Task 2, 9 |
| CampHqCard on Mural | Task 7 |
| Map Campground dock (D1) | Task 8 |
| Tap → Maps | Task 2, 5 |
| Long-press sheet | Task 5, 6 |
| No `/now` UI | Task 10 |
| IDB offline cache | Task 3, 4 |
| festival:reset preserves | Task 11 |
| 4 locales | Task 6, 9 |
| DS + wiki | Task 11 |

---

## Out of scope (do not implement)

- `/now` header or HQ card icon ( `/now` “Vira-Latas HQ” = camping **presence group** only)
- Custom Maps pin label
- Metal Place geolocation
- Embedded map SDK
- Auto mural announcement
- Multiple camp pins
- Realtime on `app_settings` for camp coords (v1)
- Google Maps share URL / Plus Code parsing in admin
- Desktop `⋯` affordance for long-press sheet
- Confirm dialog on godlike clear
- In-map minimap camp marker (M1/M2 removed)
