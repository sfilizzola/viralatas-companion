# Metal Battle Country Flags — Design Spec

**Date:** 2026-05-31  
**Status:** Approved — country data complete

---

## Problem

Metal Battle bands at Wacken are local winners representing their home countries (e.g., Cyprus, Canada, Japan). The current band card shows no country information, so users have no visual hint about a band's origin — one of the more interesting facts about these slots.

## Goal

Show the representing country/region as a **flag emoji prepended to the "Metal Battle" genre label** in the schedule band card. Discreet, zero layout change, no extra text.

---

## Solution Overview

- **Data:** A static `Record<slot_id, string>` map in a new service file. No DB migration, no changes to `Band` type or sync engine. Values are either ISO 3166-1 alpha-2 codes (converted to flag emoji at runtime) or pre-built emoji strings for regional entries.
- **Display:** In `BandCard.tsx`, when `band.genre === 'Metal Battle'` and a flag is available for `band.slot_id`, render `🇨🇾 Metal Battle` instead of plain `Metal Battle`.
- **Degradation:** Unknown/unannounced country → plain `Metal Battle` (unchanged).
- **Variant scope:** Only `schedule` variant — `genre` is already hidden in `timeline` and `ranked`.
- **Regional entries:** Two Wacken MB regions have no single-country flag ("Sub Saharan Africa", "Balkan Regions") — represented with 🌍.

---

## Files Touched

| File | Change |
|------|--------|
| `src/services/metalBattle.ts` | **New.** Static map + `getMetalBattleCountryFlag()` helper |
| `src/components/BandCard.tsx` | 2-line change in the genre span render (~line 213) |

No other files need changing.

---

## Data Layer — `src/services/metalBattle.ts`

```ts
// Maps slot_id → ISO 3166-1 alpha-2 code (for single-country entries)
// or a pre-built emoji string (for regional entries).
// Slots with no confirmed representative are omitted (returns null = no flag shown).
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

// Converts ISO 3166-1 alpha-2 code to a Regional Indicator Symbol pair (flag emoji).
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
  // Pre-built emoji (regional entries) are longer than 2 chars — return as-is.
  if ([...val].length > 2) return val;
  return isoToFlag(val);
}
```

---

## Display Layer — `BandCard.tsx`

Add import at the top of the file:

```ts
import { getMetalBattleCountryFlag } from '../services/metalBattle';
```

Change the genre span (~line 213):

```tsx
// Before:
{band.genre && variant === 'schedule' && (
  <span className={styles.genre}>{band.genre}</span>
)}

// After:
{band.genre && variant === 'schedule' && (
  <span className={styles.genre}>
    {band.genre === 'Metal Battle'
      ? `${getMetalBattleCountryFlag(band.slot_id) ?? ''} Metal Battle`.trim()
      : band.genre}
  </span>
)}
```

No CSS changes. No new props.

---

## Complete Metal Battle Slot Reference

| slot_id | Band name | Country/Region | Flag |
|---------|-----------|----------------|------|
| WET1  | (TBA)               | Hungary            | 🇭🇺 |
| WET2  | Speak in Whispers   | Cyprus             | 🇨🇾 |
| WET3  | I See Red           | Greece             | 🇬🇷 |
| WET4  | Goodnight Greatness | Sweden             | 🇸🇪 |
| WET5  | The Crescent's Call | Austria            | 🇦🇹 |
| WET6  | Ashed Winter        | France             | 🇫🇷 |
| WET7  | Blanket Hill        | Luxembourg         | 🇱🇺 |
| WET8  | (TBA)               | Belgium            | 🇧🇪 |
| WET9  | Elchivo             | Mexico             | 🇲🇽 |
| WET10 | Morphide            | Latvia             | 🇱🇻 |
| WET13 | E.N.D.              | Balkan Regions     | 🌍 |
| WET14 | Haine               | Malta              | 🇲🇹 |
| WET15 | (TBA)               | Bulgaria           | 🇧🇬 |
| WET16 | (TBA)               | Philippines        | 🇵🇭 |
| WET17 | Given By The Flames | Japan              | 🇯🇵 |
| WET18 | (TBA)               | Spain              | 🇪🇸 |
| WET23 | (TBA)               | unknown — omitted  | — |
| HBA1  | (TBA)               | USA                | 🇺🇸 |
| HBA2  | BornBroken          | Canada             | 🇨🇦 |
| HBA3  | (TBA)               | Sub Saharan Africa | 🌍 |
| HBA4  | (TBA)               | Ireland            | 🇮🇪 |
| HBA6  | Sinamort            | Lithuania          | 🇱🇹 |
| HBA7  | Deflag              | Italy              | 🇮🇹 |
| HBA8  | (TBA)               | Finland            | 🇫🇮 |
| HBA9  | (TBA)               | Norway             | 🇳🇴 |
| HBA10 | Sót                 | Iceland            | 🇮🇸 |
| HBA13 | Novelization        | Netherlands        | 🇳🇱 |
| HBA14 | Gágor               | Czech Republic     | 🇨🇿 |
| HBA15 | Force               | Chile              | 🇨🇱 |
| HBA16 | Midhaven            | India              | 🇮🇳 |
| HBA17 | Gidora              | El Salvador        | 🇸🇻 |
| HBA18 | (TBA)               | Switzerland        | 🇨🇭 |

**WET23** (Day 3 TBA) — country not yet announced; omitted from map, falls back to plain "Metal Battle".

---

## Degradation Rules

| Condition | Rendered genre |
|-----------|---------------|
| `genre === 'Metal Battle'` + known country | `🇨🇾 Metal Battle` |
| `genre === 'Metal Battle'` + regional entry | `🌍 Metal Battle` |
| `genre === 'Metal Battle'` + slot not in map | `Metal Battle` (no change) |
| Any other genre | unchanged |

---

## Out of Scope

- No DB migration
- No changes to `Band` type or seed file
- No i18n changes (flag emoji is language-neutral)
- No changes to `timeline` or `ranked` variants
- No tooltip or expanded country name label
