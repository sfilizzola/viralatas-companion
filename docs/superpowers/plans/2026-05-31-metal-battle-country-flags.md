# Metal Battle Country Flags Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a country/region flag emoji prepended to the "Metal Battle" genre label on band cards in the schedule view.

**Architecture:** A new `src/services/metalBattle.ts` file holds a static `slot_id → country` map and a helper that converts ISO 3166-1 alpha-2 codes to flag emoji via Regional Indicator Symbols. Two regional entries ("Sub Saharan Africa", "Balkan Regions") store a pre-built 🌍 emoji directly. `BandCard.tsx` calls the helper in its genre span render — a 2-line change with no new props, no CSS, no DB migration.

**Tech Stack:** React + TypeScript, Vitest + React Testing Library, CSS Modules

---

## File Map

| Action | Path | Responsibility |
|--------|------|----------------|
| Create | `src/services/metalBattle.ts` | Static slot→country map + `getMetalBattleCountryFlag()` helper |
| Create | `src/__tests__/metalBattle.test.ts` | Unit tests for the helper |
| Modify | `src/components/BandCard.tsx` | Import helper, conditionally prepend flag to genre span |
| Modify | `src/__tests__/BandCard.test.tsx` | Two new tests: flag shown / plain fallback |

---

## Task 1: Create `metalBattle.ts` service with full country map

**Files:**
- Create: `src/services/metalBattle.ts`

- [ ] **Step 1: Create the file**

```ts
// src/services/metalBattle.ts

// Maps slot_id → ISO 3166-1 alpha-2 code (for single-country entries)
// or a pre-built emoji string (for regional entries with no single-country flag).
// Slots whose representative band has not yet been confirmed are omitted — the
// caller receives null and renders plain "Metal Battle".
const METAL_BATTLE_COUNTRIES: Record<string, string> = {
  // ── Day 1 (Wednesday) — W.E.T. Stage ──────────────────────────
  WET1:  'HU',  // Hungary
  WET2:  'CY',  // Cyprus          — Speak in Whispers
  WET3:  'GR',  // Greece          — I See Red
  WET4:  'SE',  // Sweden          — Goodnight Greatness
  WET5:  'AT',  // Austria         — The Crescent's Call
  WET6:  'FR',  // France          — Ashed Winter
  WET7:  'LU',  // Luxembourg      — Blanket Hill
  WET8:  'BE',  // Belgium
  WET9:  'MX',  // Mexico          — Elchivo
  WET10: 'LV',  // Latvia          — Morphide

  // ── Day 1 (Wednesday) — Headbangers Stage ─────────────────────
  HBA1:  'US',  // USA
  HBA2:  'CA',  // Canada          — BornBroken
  HBA3:  '🌍', // Sub Saharan Africa (regional — no single-country flag)
  HBA4:  'IE',  // Ireland
  HBA6:  'LT',  // Lithuania       — Sinamort
  HBA7:  'IT',  // Italy           — Deflag
  HBA8:  'FI',  // Finland
  HBA9:  'NO',  // Norway
  HBA10: 'IS',  // Iceland         — Sót

  // ── Day 2 (Thursday) — W.E.T. Stage ───────────────────────────
  WET13: '🌍', // Balkan Regions  — E.N.D. (regional — no single-country flag)
  WET14: 'MT',  // Malta           — Haine
  WET15: 'BG',  // Bulgaria
  WET16: 'PH',  // Philippines
  WET17: 'JP',  // Japan           — Given By The Flames
  WET18: 'ES',  // Spain

  // ── Day 2 (Thursday) — Headbangers Stage ──────────────────────
  HBA13: 'NL',  // Netherlands     — Novelization
  HBA14: 'CZ',  // Czech Republic  — Gágor
  HBA15: 'CL',  // Chile           — Force
  HBA16: 'IN',  // India           — Midhaven
  HBA17: 'SV',  // El Salvador     — Gidora
  HBA18: 'CH',  // Switzerland
};

function isoToFlag(code: string): string {
  return [...code.toUpperCase()]
    .map(c => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65))
    .join('');
}

/**
 * Returns the country/region flag emoji for a Metal Battle band by slot_id.
 * Returns null if the slot has no confirmed representative yet.
 */
export function getMetalBattleCountryFlag(slotId: string): string | null {
  const val = METAL_BATTLE_COUNTRIES[slotId];
  if (!val) return null;
  // Regional entries store a pre-built emoji (more than 2 Unicode code points).
  if ([...val].length > 2) return val;
  return isoToFlag(val);
}
```

- [ ] **Step 2: Commit**

```bash
rtk git add src/services/metalBattle.ts
rtk git commit -m "feat: add Metal Battle country map service"
```

---

## Task 2: Unit-test `getMetalBattleCountryFlag`

**Files:**
- Create: `src/__tests__/metalBattle.test.ts`

- [ ] **Step 1: Write the tests**

```ts
// src/__tests__/metalBattle.test.ts
import { describe, it, expect } from 'vitest';
import { getMetalBattleCountryFlag } from '../services/metalBattle';

describe('getMetalBattleCountryFlag', () => {
  it('converts an ISO-2 slot to the correct flag emoji', () => {
    // WET2 → CY (Cyprus) → 🇨🇾
    expect(getMetalBattleCountryFlag('WET2')).toBe('🇨🇾');
  });

  it('returns 🌍 for a regional entry (Sub Saharan Africa)', () => {
    expect(getMetalBattleCountryFlag('HBA3')).toBe('🌍');
  });

  it('returns 🌍 for a regional entry (Balkan Regions)', () => {
    expect(getMetalBattleCountryFlag('WET13')).toBe('🌍');
  });

  it('returns null for a slot with no confirmed representative', () => {
    // WET23 is Day 3 TBA — not in the map
    expect(getMetalBattleCountryFlag('WET23')).toBeNull();
  });

  it('returns null for a non-Metal-Battle slot', () => {
    expect(getMetalBattleCountryFlag('FAS1')).toBeNull();
  });

  it('returns correct flag for a TBA slot whose country is known (HBA1 USA)', () => {
    expect(getMetalBattleCountryFlag('HBA1')).toBe('🇺🇸');
  });

  it('returns correct flag for HBA18 (Switzerland)', () => {
    expect(getMetalBattleCountryFlag('HBA18')).toBe('🇨🇭');
  });
});
```

- [ ] **Step 2: Run tests — expect them to pass**

```bash
rtk npm test -- metalBattle
```

Expected output: `7 passed`

- [ ] **Step 3: Commit**

```bash
rtk git add src/__tests__/metalBattle.test.ts
rtk git commit -m "test: unit tests for getMetalBattleCountryFlag"
```

---

## Task 3: Update `BandCard.tsx` to display the flag

**Files:**
- Modify: `src/components/BandCard.tsx`

The relevant block is currently around line 213 in the component body (inside the `BandCard` function return). It reads:

```tsx
{band.genre && variant === 'schedule' && (
  <span className={styles.genre}>{band.genre}</span>
)}
```

- [ ] **Step 1: Add the import**

At the top of `src/components/BandCard.tsx`, after the existing imports, add:

```ts
import { getMetalBattleCountryFlag } from '../services/metalBattle';
```

- [ ] **Step 2: Update the genre span**

Replace the genre span block:

```tsx
// Before
{band.genre && variant === 'schedule' && (
  <span className={styles.genre}>{band.genre}</span>
)}

// After
{band.genre && variant === 'schedule' && (
  <span className={styles.genre}>
    {band.genre === 'Metal Battle'
      ? `${getMetalBattleCountryFlag(band.slot_id) ?? ''} Metal Battle`.trim()
      : band.genre}
  </span>
)}
```

- [ ] **Step 3: Run the build to confirm no TypeScript errors**

```bash
rtk npm run build
```

Expected: build completes with no errors.

- [ ] **Step 4: Commit**

```bash
rtk git add src/components/BandCard.tsx
rtk git commit -m "feat: show country flag in Metal Battle genre label on band cards"
```

---

## Task 4: Add BandCard tests for the flag behaviour

**Files:**
- Modify: `src/__tests__/BandCard.test.tsx`

The existing test file uses a `renderWithI18n` helper and a `sampleBand` fixture. Add two new tests inside the existing `describe('BandCard', ...)` block.

- [ ] **Step 1: Add the two tests**

Append inside the existing `describe('BandCard', () => { ... })` block in `src/__tests__/BandCard.test.tsx`:

```tsx
it('shows country flag prepended to "Metal Battle" in schedule variant', () => {
  const metalBattleBand: Band = {
    id: 'mb1',
    slot_id: 'WET2',       // Cyprus → 🇨🇾
    name: 'Speak in Whispers',
    stage: 'WET',
    start_time: '2026-07-30T11:50:00Z',
    end_time: '2026-07-30T12:10:00Z',
    image_url: null,
    genre: 'Metal Battle',
    category: 'band',
  };

  const { getByText } = renderWithI18n(
    <BandCard band={metalBattleBand} isPicked={false} count={0} onToggle={() => {}} />,
  );

  expect(getByText('🇨🇾 Metal Battle')).toBeInTheDocument();
});

it('shows plain "Metal Battle" when the slot has no confirmed country (WET23)', () => {
  const unknownBand: Band = {
    id: 'mb2',
    slot_id: 'WET23',      // Day 3 TBA — not in the map
    name: 'TDB MTB',
    stage: 'WET',
    start_time: '2026-08-01T11:00:00Z',
    end_time: '2026-08-01T11:45:00Z',
    image_url: null,
    genre: 'Metal Battle',
    category: 'band',
  };

  const { getByText } = renderWithI18n(
    <BandCard band={unknownBand} isPicked={false} count={0} onToggle={() => {}} />,
  );

  expect(getByText('Metal Battle')).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the full test suite**

```bash
rtk npm test
```

Expected: all tests pass, including the two new BandCard tests.

- [ ] **Step 3: Commit**

```bash
rtk git add src/__tests__/BandCard.test.tsx
rtk git commit -m "test: BandCard renders country flag for Metal Battle bands"
```

---

## Done

All four tasks complete. The feature is live in the schedule view:
- Metal Battle bands with a known country show `🇨🇾 Metal Battle`, `🇺🇸 Metal Battle`, `🌍 Metal Battle`, etc.
- Bands with no confirmed representative (WET23) show plain `Metal Battle`.
- No DB migration, no type changes, no CSS changes.
