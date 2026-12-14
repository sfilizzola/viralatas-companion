# Duck Button Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 64×64 duck tile with two focused components — `QuackStrip` (below the `/now` group card) and `QuackGhostRow` (inside the body of `/schedule` and `/my-picks` band cards) — and delete `DuckButton` entirely.

**Architecture:** Two new presentational components sharing the same prop contract `{ onDuck, cooldownUntil }`. Cooldown derivation stays in the existing `useCooldown` hook. A new `useCountdownProgress(cooldownUntil, cooldownMs)` hook encapsulates the shared RAF loop, returning `{ fillFraction, countdown }` — both components call it instead of duplicating the animation logic. All three consumer locations (`CrewGroupsSection`, `BandCard` schedule variant, `BandCard` timeline variant) are rewired.

**Tech Stack:** React + TypeScript, CSS Modules, `useCooldown` hook, `useI18n` hook, Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-05-31-duck-button-redesign-design.md`
**Prototype:** `_temp/duck-button-redesign.html`

---

## File map

| Action | File |
|---|---|
| Create | `src/components/QuackStrip.tsx` |
| Create | `src/components/QuackStrip.module.css` |
| Create | `src/components/QuackGhostRow.tsx` |
| Create | `src/components/QuackGhostRow.module.css` |
| Create | `src/i18n/QuackStrip_{br,en,es,de}.json` (4 files) |
| Create | `src/i18n/QuackGhostRow_{br,en,es,de}.json` (4 files) |
| Create | `src/services/duck/constants.ts` |
| Create | `src/hooks/useCountdownProgress.ts` |
| Create | `src/__tests__/useCountdownProgress.test.ts` |
| Modify | `src/hooks/useDuckQuack.ts` |
| Create | `src/__tests__/QuackStrip.test.tsx` |
| Create | `src/__tests__/QuackGhostRow.test.tsx` |
| Modify | `src/lib/i18n.ts` |
| Modify | `src/components/now/CrewGroupsSection.tsx` |
| Modify | `src/pages/RightNowPage.module.css` |
| Modify | `src/components/BandCard.tsx` |
| Modify | `src/components/BandCard.module.css` |
| Modify | `public/vira-lata-ds.html` |
| Delete | `src/components/DuckButton.tsx` |
| Delete | `src/components/DuckButton.module.css` |
| Delete | `src/i18n/DuckButton_{br,en,es,de}.json` (4 files) |

---

## Task 1: i18n — create locale files and register in i18n.ts

**Files:**
- Create: `src/i18n/QuackStrip_en.json`
- Create: `src/i18n/QuackStrip_br.json`
- Create: `src/i18n/QuackStrip_es.json`
- Create: `src/i18n/QuackStrip_de.json`
- Create: `src/i18n/QuackGhostRow_en.json`
- Create: `src/i18n/QuackGhostRow_br.json`
- Create: `src/i18n/QuackGhostRow_es.json`
- Create: `src/i18n/QuackGhostRow_de.json`
- Modify: `src/lib/i18n.ts`

- [ ] **Step 1: Create the 8 locale JSON files**

`src/i18n/QuackStrip_en.json`:
```json
{
  "quack": "Quack",
  "cooldown": "Cooldown",
  "quackLabel": "Quack! 🦆",
  "cooldownLabel": "Recharging..."
}
```

`src/i18n/QuackStrip_br.json`:
```json
{
  "quack": "Quack",
  "cooldown": "Recarga",
  "quackLabel": "Quack! 🦆",
  "cooldownLabel": "Recarregando..."
}
```

`src/i18n/QuackStrip_es.json`:
```json
{
  "quack": "Cuac",
  "cooldown": "Recarga",
  "quackLabel": "¡Cuac! 🦆",
  "cooldownLabel": "Recargando..."
}
```

`src/i18n/QuackStrip_de.json`:
```json
{
  "quack": "Quak",
  "cooldown": "Abkühlung",
  "quackLabel": "Quak! 🦆",
  "cooldownLabel": "Lädt..."
}
```

`src/i18n/QuackGhostRow_en.json`:
```json
{
  "quack": "Quack",
  "cooldown": "Cooldown",
  "quackLabel": "Quack! 🦆",
  "cooldownLabel": "Recharging..."
}
```

`src/i18n/QuackGhostRow_br.json`:
```json
{
  "quack": "Quack",
  "cooldown": "Recarga",
  "quackLabel": "Quack! 🦆",
  "cooldownLabel": "Recarregando..."
}
```

`src/i18n/QuackGhostRow_es.json`:
```json
{
  "quack": "Cuac",
  "cooldown": "Recarga",
  "quackLabel": "¡Cuac! 🦆",
  "cooldownLabel": "Recargando..."
}
```

`src/i18n/QuackGhostRow_de.json`:
```json
{
  "quack": "Quak",
  "cooldown": "Abkühlung",
  "quackLabel": "Quak! 🦆",
  "cooldownLabel": "Lädt..."
}
```

- [ ] **Step 2: Update `src/lib/i18n.ts` — swap imports**

Replace lines 50–53 (the four `duckButton*` imports):
```ts
// REMOVE these four lines:
import duckButtonBr from '../i18n/DuckButton_br.json';
import duckButtonDe from '../i18n/DuckButton_de.json';
import duckButtonEn from '../i18n/DuckButton_en.json';
import duckButtonEs from '../i18n/DuckButton_es.json';

// ADD these eight lines in their place:
import quackStripBr from '../i18n/QuackStrip_br.json';
import quackStripDe from '../i18n/QuackStrip_de.json';
import quackStripEn from '../i18n/QuackStrip_en.json';
import quackStripEs from '../i18n/QuackStrip_es.json';
import quackGhostRowBr from '../i18n/QuackGhostRow_br.json';
import quackGhostRowDe from '../i18n/QuackGhostRow_de.json';
import quackGhostRowEn from '../i18n/QuackGhostRow_en.json';
import quackGhostRowEs from '../i18n/QuackGhostRow_es.json';
```

- [ ] **Step 3: Update `src/lib/i18n.ts` — update `TranslationFile` union type**

Replace line 78:
```ts
// REMOVE:
  | 'DuckButton'
// ADD:
  | 'QuackStrip'
  | 'QuackGhostRow'
```

- [ ] **Step 4: Update `src/lib/i18n.ts` — update `translations` object for all 4 locales**

In the `br`, `en`, `es`, and `de` objects inside `translations`, replace `DuckButton: duckButton*` with the two new entries. Example for `br` (lines ~102):
```ts
// REMOVE:
    DuckButton: duckButtonBr,
// ADD:
    QuackStrip: quackStripBr,
    QuackGhostRow: quackGhostRowBr,
```
Repeat the same swap for `en` (~line 120), `es` (~line 138), and `de` (~line 156), using the matching locale suffixes.

- [ ] **Step 5: Delete the 4 old DuckButton locale files**

```bash
rm src/i18n/DuckButton_br.json src/i18n/DuckButton_en.json src/i18n/DuckButton_es.json src/i18n/DuckButton_de.json
```

- [ ] **Step 6: Verify build compiles cleanly (no missing imports)**

```bash
rtk npm run build 2>&1 | grep -E "error|Error" | head -20
```
Expected: no TypeScript errors related to i18n.

- [ ] **Step 7: Commit**

```bash
rtk git add src/i18n/QuackStrip_en.json src/i18n/QuackStrip_br.json src/i18n/QuackStrip_es.json src/i18n/QuackStrip_de.json src/i18n/QuackGhostRow_en.json src/i18n/QuackGhostRow_br.json src/i18n/QuackGhostRow_es.json src/i18n/QuackGhostRow_de.json src/lib/i18n.ts
rtk git commit -m "i18n: add QuackStrip and QuackGhostRow locale files, remove DuckButton"
```

---

## Task 2: Create useCountdownProgress hook and shared duck constants

**Files:**
- Create: `src/services/duck/constants.ts`
- Modify: `src/hooks/useDuckQuack.ts`
- Create: `src/__tests__/useCountdownProgress.test.ts`
- Create: `src/hooks/useCountdownProgress.ts`

- [ ] **Step 1: Create `src/services/duck/constants.ts`**

```ts
export const DUCK_COOLDOWN_MS = 90_000;
```

- [ ] **Step 2: Update `src/hooks/useDuckQuack.ts` — import shared constant**

Replace the local declaration:
```ts
// REMOVE:
const COOLDOWN_MS = 90_000;

// ADD at top of file (with other imports):
import { DUCK_COOLDOWN_MS } from '../services/duck/constants';
```

Replace the usage on the `until` line:
```ts
// CHANGE:
const until = Date.now() + COOLDOWN_MS;
// TO:
const until = Date.now() + DUCK_COOLDOWN_MS;
```

- [ ] **Step 3: Write the failing test**

Create `src/__tests__/useCountdownProgress.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCountdownProgress } from '../hooks/useCountdownProgress';

describe('useCountdownProgress', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns zero fill and empty countdown when cooldownUntil is null', () => {
    const { result } = renderHook(() => useCountdownProgress(null, 90_000));
    expect(result.current.fillFraction).toBe(0);
    expect(result.current.countdown).toBe('');
  });

  it('returns zero fill and empty countdown when cooldownUntil is in the past', () => {
    const { result } = renderHook(() => useCountdownProgress(Date.now() - 1000, 90_000));
    expect(result.current.fillFraction).toBe(0);
    expect(result.current.countdown).toBe('');
  });

  it('returns positive fill and MM:SS countdown during active cooldown', () => {
    const cooldownUntil = Date.now() + 60_000;
    let result: ReturnType<typeof renderHook<ReturnType<typeof useCountdownProgress>, unknown>>['result'];
    act(() => {
      ({ result } = renderHook(() => useCountdownProgress(cooldownUntil, 90_000)));
    });
    expect(result!.current.fillFraction).toBeGreaterThan(0);
    expect(result!.current.fillFraction).toBeLessThan(1);
    expect(result!.current.countdown).toMatch(/^\d:\d{2}$/);
  });
});
```

- [ ] **Step 4: Run test to confirm it fails**

```bash
rtk npm test -- useCountdownProgress --run 2>&1 | tail -15
```
Expected: FAIL — `Cannot find module '../hooks/useCountdownProgress'`

- [ ] **Step 5: Create `src/hooks/useCountdownProgress.ts`**

```ts
import { useEffect, useRef, useState } from 'react';

export function useCountdownProgress(
  cooldownUntil: number | null,
  cooldownMs: number,
): { fillFraction: number; countdown: string } {
  const [fillFraction, setFillFraction] = useState(0);
  const [countdown, setCountdown] = useState('');
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const isActive = cooldownUntil !== null && cooldownUntil > Date.now();
    if (!isActive) {
      setFillFraction(0);
      setCountdown('');
      return;
    }

    const tick = () => {
      const remaining = Math.max(0, cooldownUntil! - Date.now());
      const elapsed = cooldownMs - remaining;
      setFillFraction(Math.min(1, elapsed / cooldownMs));
      const s = Math.ceil(remaining / 1000);
      setCountdown(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
      if (remaining > 0) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [cooldownUntil, cooldownMs]);

  return { fillFraction, countdown };
}
```

- [ ] **Step 6: Run test to confirm it passes**

```bash
rtk npm test -- useCountdownProgress --run 2>&1 | tail -15
```
Expected: 3 tests PASS

- [ ] **Step 7: Commit**

```bash
rtk git add src/services/duck/constants.ts src/hooks/useDuckQuack.ts src/hooks/useCountdownProgress.ts src/__tests__/useCountdownProgress.test.ts
rtk git commit -m "feat: extract DUCK_COOLDOWN_MS constant; add useCountdownProgress hook"
```

---

## Task 3: Create QuackStrip component

**Depends on:** Task 2 (`useCountdownProgress`)

**Files:**
- Create: `src/__tests__/QuackStrip.test.tsx`
- Create: `src/components/QuackStrip.tsx`
- Create: `src/components/QuackStrip.module.css`

- [ ] **Step 1: Write the failing test**

Create `src/__tests__/QuackStrip.test.tsx`:
```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import QuackStrip from '../components/QuackStrip';

vi.mock('../lib/i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock('../hooks/useCooldown', () => ({
  useCooldown: vi.fn(),
}));

import { useCooldown } from '../hooks/useCooldown';

describe('QuackStrip', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls onDuck when clicked and not on cooldown', () => {
    vi.mocked(useCooldown).mockReturnValue(false);
    const onDuck = vi.fn();
    render(<QuackStrip onDuck={onDuck} cooldownUntil={null} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onDuck).toHaveBeenCalledTimes(1);
  });

  it('is disabled and does not call onDuck when on cooldown', () => {
    vi.mocked(useCooldown).mockReturnValue(true);
    const onDuck = vi.fn();
    render(<QuackStrip onDuck={onDuck} cooldownUntil={Date.now() + 90_000} />);
    const btn = screen.getByRole('button');
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onDuck).not.toHaveBeenCalled();
  });

  it('shows "quack" label when idle', () => {
    vi.mocked(useCooldown).mockReturnValue(false);
    render(<QuackStrip onDuck={() => {}} cooldownUntil={null} />);
    expect(screen.getByText('quack')).toBeInTheDocument();
  });

  it('shows "cooldown" label when on cooldown', () => {
    vi.mocked(useCooldown).mockReturnValue(true);
    render(<QuackStrip onDuck={() => {}} cooldownUntil={Date.now() + 90_000} />);
    expect(screen.getByText('cooldown')).toBeInTheDocument();
  });

  it('renders the duck image', () => {
    vi.mocked(useCooldown).mockReturnValue(false);
    render(<QuackStrip onDuck={() => {}} cooldownUntil={null} />);
    const img = screen.getByRole('img', { hidden: true });
    expect(img).toHaveAttribute('src', '/rubber-duck.png');
  });

  it('has aria-label "quackLabel" when idle', () => {
    vi.mocked(useCooldown).mockReturnValue(false);
    render(<QuackStrip onDuck={() => {}} cooldownUntil={null} />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'quackLabel');
  });

  it('has aria-label "cooldownLabel" when on cooldown', () => {
    vi.mocked(useCooldown).mockReturnValue(true);
    render(<QuackStrip onDuck={() => {}} cooldownUntil={Date.now() + 90_000} />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'cooldownLabel');
  });
});
```

- [ ] **Step 2: Run test to confirm it fails (component does not exist yet)**

```bash
rtk npm test -- QuackStrip --run 2>&1 | tail -15
```
Expected: FAIL — `Cannot find module '../components/QuackStrip'`

- [ ] **Step 3: Create `src/components/QuackStrip.module.css`**

```css
/* ============================================================
   QUACK STRIP — design system § 11 (replaces DuckButton tile on /now)
   Attaches below the live band group card. Card above must have
   border-radius 0 0 on its bottom corners (.groupCardAboveStrip).
   ============================================================ */

.strip {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 34px;
  width: 100%;
  padding: 0 14px 0 22px; /* 22 = 6px loc-strip + 16px body padding — aligns with card content */
  border: 1px solid var(--border);
  border-top: none;
  border-radius: 0 0 var(--r-2) var(--r-2);
  background: var(--bg-sunken);
  cursor: pointer;
  position: relative;
  overflow: hidden;
  text-align: left;
  transition: background 0.15s;
}

.strip:hover:not(:disabled) {
  background: #0f0f0f;
}

.strip:disabled {
  cursor: default;
}

.strip:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

/* Progress fill — sweeps left→right, represents elapsed cooldown */
.fill {
  position: absolute;
  inset: 0;
  background: rgba(255, 215, 0, 0.055);
  transform-origin: left;
  pointer-events: none;
}

.duck {
  width: 16px;
  height: 16px;
  object-fit: contain;
  flex-shrink: 0;
  position: relative;
  transition: filter 0.3s ease;
  user-select: none;
  pointer-events: none;
}

.duckCooldown {
  filter: grayscale(0.7);
}

.label {
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-faint);
  flex: 1;
  position: relative;
  transition: color 0.15s;
}

.strip:hover:not(:disabled) .label {
  color: var(--text-muted);
}

.countdown {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--text-faint);
  position: relative;
  min-width: 32px;
  text-align: right;
}

@media (prefers-reduced-motion: reduce) {
  .strip {
    transition: none;
  }
}
```

- [ ] **Step 4: Create `src/components/QuackStrip.tsx`**

```tsx
import { type MouseEvent } from 'react';
import { useI18n } from '../lib/i18n';
import { useCooldown } from '../hooks/useCooldown';
import { useCountdownProgress } from '../hooks/useCountdownProgress';
import { DUCK_COOLDOWN_MS } from '../services/duck/constants';
import styles from './QuackStrip.module.css';

type QuackStripProps = {
  onDuck: () => void;
  /** Expiry timestamp (ms since epoch) of the current cooldown, or null when idle. */
  cooldownUntil: number | null;
};

export default function QuackStrip({ onDuck, cooldownUntil }: QuackStripProps) {
  const { t } = useI18n('QuackStrip');
  const isOnCooldown = useCooldown(cooldownUntil);
  const { fillFraction, countdown } = useCountdownProgress(cooldownUntil, DUCK_COOLDOWN_MS);

  function handleClick(e: MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    if (isOnCooldown) return;
    onDuck();
  }

  return (
    <button
      type="button"
      className={styles.strip}
      onClick={handleClick}
      disabled={isOnCooldown}
      aria-label={isOnCooldown ? t('cooldownLabel') : t('quackLabel')}
    >
      <div
        className={styles.fill}
        style={{ transform: `scaleX(${fillFraction})` }}
        aria-hidden
      />
      <img
        src="/rubber-duck.png"
        alt=""
        className={`${styles.duck} ${isOnCooldown ? styles.duckCooldown : ''}`}
      />
      <span className={styles.label}>
        {isOnCooldown ? t('cooldown') : t('quack')}
      </span>
      {isOnCooldown && (
        <span className={styles.countdown} aria-hidden>
          {countdown}
        </span>
      )}
    </button>
  );
}
```

- [ ] **Step 5: Run test to confirm it passes**

```bash
rtk npm test -- QuackStrip --run 2>&1 | tail -15
```
Expected: 5 tests PASS

- [ ] **Step 6: Commit**

```bash
rtk git add src/components/QuackStrip.tsx src/components/QuackStrip.module.css src/__tests__/QuackStrip.test.tsx
rtk git commit -m "feat: add QuackStrip component (replaces duck tile on /now)"
```

---

## Task 4: Create QuackGhostRow component

**Depends on:** Task 2 (`useCountdownProgress`)

**Files:**
- Create: `src/__tests__/QuackGhostRow.test.tsx`
- Create: `src/components/QuackGhostRow.tsx`
- Create: `src/components/QuackGhostRow.module.css`

- [ ] **Step 1: Write the failing test**

Create `src/__tests__/QuackGhostRow.test.tsx`:
```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import QuackGhostRow from '../components/QuackGhostRow';

vi.mock('../lib/i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock('../hooks/useCooldown', () => ({
  useCooldown: vi.fn(),
}));

import { useCooldown } from '../hooks/useCooldown';

describe('QuackGhostRow', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls onDuck when clicked and not on cooldown', () => {
    vi.mocked(useCooldown).mockReturnValue(false);
    const onDuck = vi.fn();
    render(<QuackGhostRow onDuck={onDuck} cooldownUntil={null} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onDuck).toHaveBeenCalledTimes(1);
  });

  it('is disabled and does not call onDuck when on cooldown', () => {
    vi.mocked(useCooldown).mockReturnValue(true);
    const onDuck = vi.fn();
    render(<QuackGhostRow onDuck={onDuck} cooldownUntil={Date.now() + 90_000} />);
    const btn = screen.getByRole('button');
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onDuck).not.toHaveBeenCalled();
  });

  it('shows "quack" label when idle', () => {
    vi.mocked(useCooldown).mockReturnValue(false);
    render(<QuackGhostRow onDuck={() => {}} cooldownUntil={null} />);
    expect(screen.getByText('quack')).toBeInTheDocument();
  });

  it('shows "cooldown" label when on cooldown', () => {
    vi.mocked(useCooldown).mockReturnValue(true);
    render(<QuackGhostRow onDuck={() => {}} cooldownUntil={Date.now() + 90_000} />);
    expect(screen.getByText('cooldown')).toBeInTheDocument();
  });

  it('renders the duck image', () => {
    vi.mocked(useCooldown).mockReturnValue(false);
    render(<QuackGhostRow onDuck={() => {}} cooldownUntil={null} />);
    const img = screen.getByRole('img', { hidden: true });
    expect(img).toHaveAttribute('src', '/rubber-duck.png');
  });

  it('has aria-label "quackLabel" when idle', () => {
    vi.mocked(useCooldown).mockReturnValue(false);
    render(<QuackGhostRow onDuck={() => {}} cooldownUntil={null} />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'quackLabel');
  });

  it('has aria-label "cooldownLabel" when on cooldown', () => {
    vi.mocked(useCooldown).mockReturnValue(true);
    render(<QuackGhostRow onDuck={() => {}} cooldownUntil={Date.now() + 90_000} />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'cooldownLabel');
  });
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
rtk npm test -- QuackGhostRow --run 2>&1 | tail -15
```
Expected: FAIL — `Cannot find module '../components/QuackGhostRow'`

- [ ] **Step 3: Create `src/components/QuackGhostRow.module.css`**

```css
/* ============================================================
   QUACK GHOST ROW — design system § 11 (replaces DuckButton tile on /schedule + /my-picks)
   Renders inside BandCard body below the meta row.
   No background, no border box — reads as a tertiary text action.
   ============================================================ */

.row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding-top: 8px;
  margin-top: 8px;
  border-top: 1px solid var(--border);
  border-left: none;
  border-right: none;
  border-bottom: none;
  background: none;
  cursor: pointer;
  position: relative;
  text-align: left;
}

.row:disabled {
  cursor: default;
}

.row:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

/* Progress underline grows left→right, represents elapsed cooldown */
.progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 1px;
  background: rgba(255, 215, 0, 0.35);
  pointer-events: none;
}

.duck {
  width: 13px;
  height: 13px;
  object-fit: contain;
  flex-shrink: 0;
  transition: filter 0.3s ease;
  user-select: none;
  pointer-events: none;
}

.duckCooldown {
  filter: grayscale(0.75);
}

.label {
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-faint);
  flex: 1;
  transition: color 0.15s;
}

.row:hover:not(:disabled) .label {
  color: var(--text-muted);
}

.countdown {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--text-faint);
  min-width: 28px;
  text-align: right;
}

@media (prefers-reduced-motion: reduce) {
  .row {
    transition: none;
  }
}
```

- [ ] **Step 4: Create `src/components/QuackGhostRow.tsx`**

```tsx
import { type MouseEvent } from 'react';
import { useI18n } from '../lib/i18n';
import { useCooldown } from '../hooks/useCooldown';
import { useCountdownProgress } from '../hooks/useCountdownProgress';
import { DUCK_COOLDOWN_MS } from '../services/duck/constants';
import styles from './QuackGhostRow.module.css';

type QuackGhostRowProps = {
  onDuck: () => void;
  /** Expiry timestamp (ms since epoch) of the current cooldown, or null when idle. */
  cooldownUntil: number | null;
};

export default function QuackGhostRow({ onDuck, cooldownUntil }: QuackGhostRowProps) {
  const { t } = useI18n('QuackGhostRow');
  const isOnCooldown = useCooldown(cooldownUntil);
  const { fillFraction, countdown } = useCountdownProgress(cooldownUntil, DUCK_COOLDOWN_MS);

  function handleClick(e: MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    if (isOnCooldown) return;
    onDuck();
  }

  return (
    <button
      type="button"
      className={styles.row}
      onClick={handleClick}
      disabled={isOnCooldown}
      aria-label={isOnCooldown ? t('cooldownLabel') : t('quackLabel')}
    >
      <div
        className={styles.progress}
        style={{ width: `${fillFraction * 100}%` }}
        aria-hidden
      />
      <img
        src="/rubber-duck.png"
        alt=""
        className={`${styles.duck} ${isOnCooldown ? styles.duckCooldown : ''}`}
      />
      <span className={styles.label}>
        {isOnCooldown ? t('cooldown') : t('quack')}
      </span>
      {isOnCooldown && (
        <span className={styles.countdown} aria-hidden>
          {countdown}
        </span>
      )}
    </button>
  );
}
```

- [ ] **Step 5: Run test to confirm it passes**

```bash
rtk npm test -- QuackGhostRow --run 2>&1 | tail -15
```
Expected: 5 tests PASS

- [ ] **Step 6: Commit**

```bash
rtk git add src/components/QuackGhostRow.tsx src/components/QuackGhostRow.module.css src/__tests__/QuackGhostRow.test.tsx
rtk git commit -m "feat: add QuackGhostRow component (replaces duck tile on /schedule + /my-picks)"
```

---

## Task 5: Wire QuackStrip into CrewGroupsSection (`/now`)

**Files:**
- Modify: `src/components/now/CrewGroupsSection.tsx`
- Modify: `src/pages/RightNowPage.module.css`

- [ ] **Step 1: Update `CrewGroupsSection.tsx`**

Replace the `DuckButton` import with `QuackStrip`:
```tsx
// REMOVE:
import DuckButton from '../DuckButton';
// ADD:
import QuackStrip from '../QuackStrip';
```

Replace the `map` body so that when `showStrip` is true, the card and strip are wrapped in a `<div>` that becomes the grid item. The full updated `return` inside the map:

```tsx
return (
  <section className={styles.crewGroups} aria-label={t('crewGridLabel')}>
    {crewGroups.map((group) => {
      const isUserHere = !!userId && group.members.some((crew) => crew.id === userId);
      const showWeakButton =
        isUserHere &&
        group.kind === 'band' &&
        myPlan.status === 'current' &&
        myPlan.band?.id === group.band.id;
      const showStrip = showWeakButton && !!onDuck;
      const key = group.kind === 'band' ? group.band.id : group.kind;

      const card = (
        <article
          className={`${styles.groupCard} ${styles[group.kind]} ${
            isUserHere ? styles.youAreHere : ''
          } ${showStrip ? styles.groupCardAboveStrip : ''}`}
          onClick={() => onGroupSelect(group)}
          style={{ cursor: 'pointer' }}
        >
          <div
            className={styles.locStrip}
            style={group.kind === 'band' ? { background: stageColor(group.band.stage) } : undefined}
          />
          <div className={styles.groupBody}>
            <div className={styles.groupMain}>
              <div className={styles.groupLeft}>
                <span className={styles.groupKicker}>
                  {isUserHere && <span className={styles.liveDot} aria-hidden />}
                  {groupKicker(group, t, isUserHere)}
                </span>
                <h3 className={styles.groupTitle}>{groupTitle(group, t)}</h3>
                <p className={styles.groupSubtitle}>{groupSubtitle(group, t, metalPlaceConfig)}</p>
                {isUserHere && group.kind === 'band' && myPlan.nextBand && (
                  <p className={styles.groupNextUp}>
                    {t('nextUp')} → {myPlan.nextBand.name}
                  </p>
                )}
                {group.members.length > 0 ? (
                  <ClusterRow members={group.members} kind={group.kind} t={t} />
                ) : (
                  <p className={styles.groupEmpty}>{emptyGroupMessage(group, t)}</p>
                )}
              </div>
              <div className={styles.groupCountCol}>
                <div className={styles.groupCount}>
                  {group.members.length}
                  <small className={styles.locCountLabel}>{t('crewCountLabel')}</small>
                </div>
              </div>
            </div>
            {showWeakButton && (
              <div className={styles.groupActions}>
                <button className={styles.skipButton} onClick={(e) => { e.stopPropagation(); void onSkip(); }}>
                  {t('souFraco')}
                </button>
              </div>
            )}
          </div>
        </article>
      );

      // Always wrap in a div — the div is the grid item; strip conditionally follows card
      return (
        <div key={key}>
          {card}
          {showStrip && (
            <QuackStrip onDuck={onDuck!} cooldownUntil={duckCooldownUntil ?? null} />
          )}
        </div>
      );
    })}
  </section>
);
```

No extra React import needed — the div wrapper makes `React.Fragment` unnecessary.

- [ ] **Step 2: Update `src/pages/RightNowPage.module.css`**

Add `.groupCardAboveStrip` after the `.groupCard` rule (around line 396):
```css
/* Card that sits above a QuackStrip — remove bottom radius so strip closes the shape */
.groupCardAboveStrip {
  border-radius: var(--r-2) var(--r-2) 0 0;
  border-bottom-color: transparent;
}
```

Remove the two `:has(button)` rules that were sizing the count column to accommodate the old duck tile (lines ~487–508). Delete these two blocks entirely:
```css
/* REMOVE this block: */
.groupCountCol:has(button) {
  width: 64px;
}

/* REMOVE this block: */
.groupCountCol:has(button) .groupCount {
  padding: 8px 4px;
}
```

Restore `.groupCount` padding if it was only set via `:has(button)` — the base `.groupCount` rule already has `padding: 6px 10px` so no change needed there.

- [ ] **Step 3: Run build to verify no TypeScript errors**

```bash
rtk npm run build 2>&1 | grep -E "error TS" | head -20
```
Expected: no errors.

- [ ] **Step 4: Run full test suite**

```bash
rtk npm test --run 2>&1 | tail -20
```
Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
rtk git add src/components/now/CrewGroupsSection.tsx src/pages/RightNowPage.module.css
rtk git commit -m "feat: wire QuackStrip into /now CrewGroupsSection"
```

---

## Task 6: Wire QuackGhostRow into BandCard (`/schedule` + `/my-picks`)

**Files:**
- Modify: `src/components/BandCard.tsx`
- Modify: `src/components/BandCard.module.css`

- [ ] **Step 1: Update `BandCard.tsx` — swap import**

```tsx
// REMOVE:
import DuckButton from './DuckButton';
// ADD:
import QuackGhostRow from './QuackGhostRow';
```

- [ ] **Step 2: Update `BandCard.tsx` — simplify `getVariantClass`**

```tsx
// REMOVE:
function getVariantClass(variant: BandCardVariant, hasDuck: boolean): string {
  if (variant === 'timeline') return styles.variantTimeline;
  if (variant === 'ranked') return styles.variantRanked;
  if (hasDuck) return styles.variantScheduleWithDuck;
  return styles.variantSchedule;
}

// ADD:
function getVariantClass(variant: BandCardVariant): string {
  if (variant === 'timeline') return styles.variantTimeline;
  if (variant === 'ranked') return styles.variantRanked;
  return styles.variantSchedule;
}
```

- [ ] **Step 3: Update `BandCard.tsx` — remove `hasDuckSlot`, update `cardClasses`, remove both duck render paths, add unified `QuackGhostRow`**

Find and remove the `hasDuckSlot` variable:
```tsx
// REMOVE this line:
const hasDuckSlot = showDuck && Boolean(onDuck);
```

Update the `cardClasses` array — remove the `getVariantClass` call's second argument:
```tsx
// CHANGE:
getVariantClass(variant, hasDuckSlot),
// TO:
getVariantClass(variant),
```

Inside the `.body` div, remove the timeline duck block:
```tsx
// REMOVE entirely:
{showDuck && onDuck && variant === 'timeline' && (
  <div className={styles.duckRow}>
    <DuckButton onDuck={onDuck} cooldownUntil={duckCooldownUntil ?? null} tile />
  </div>
)}
```

After the last element inside `.body` (after `{children}`), add the unified `QuackGhostRow`:
```tsx
{showDuck && onDuck && (
  <QuackGhostRow onDuck={onDuck} cooldownUntil={duckCooldownUntil ?? null} />
)}
```

Remove the schedule duck column block (it sits between `.body` and `PickButton`):
```tsx
// REMOVE entirely:
{showDuck && onDuck && variant === 'schedule' && (
  <div className={styles.duckColumn}>
    <DuckButton onDuck={onDuck} cooldownUntil={duckCooldownUntil ?? null} tile />
  </div>
)}
```

- [ ] **Step 4: Update `src/components/BandCard.module.css` — remove dead CSS**

Remove these three blocks (lines ~39, ~266, ~274):

```css
/* REMOVE: */
.variantScheduleWithDuck {
  grid-template-columns: 4px 56px 1fr 64px 64px;
}

/* REMOVE: */
.duckColumn {
  border-left: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
}

/* REMOVE: */
.duckRow {
  width: 64px;
  height: 64px;
  margin-top: var(--s-2);
  margin-left: auto;
}
```

- [ ] **Step 5: Run build**

```bash
rtk npm run build 2>&1 | grep -E "error TS" | head -20
```
Expected: no errors.

- [ ] **Step 6: Run full test suite**

```bash
rtk npm test --run 2>&1 | tail -20
```
Expected: all tests pass.

- [ ] **Step 7: Commit**

```bash
rtk git add src/components/BandCard.tsx src/components/BandCard.module.css
rtk git commit -m "feat: wire QuackGhostRow into BandCard (/schedule + /my-picks)"
```

---

## Task 7: Delete DuckButton

**Files:**
- Delete: `src/components/DuckButton.tsx`
- Delete: `src/components/DuckButton.module.css`

- [ ] **Step 1: Confirm no remaining imports of DuckButton**

```bash
grep -rn "DuckButton" src/ --include="*.tsx" --include="*.ts"
```
Expected: zero matches (all consumer files were updated in Tasks 4 and 5).

- [ ] **Step 2: Delete the files**

```bash
rm src/components/DuckButton.tsx src/components/DuckButton.module.css
```

- [ ] **Step 3: Run build to confirm nothing broke**

```bash
rtk npm run build 2>&1 | grep -E "error TS" | head -20
```
Expected: no errors.

- [ ] **Step 4: Run full test suite**

```bash
rtk npm test --run 2>&1 | tail -20
```
Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
rtk git add -u src/components/DuckButton.tsx src/components/DuckButton.module.css
rtk git commit -m "chore: delete DuckButton (replaced by QuackStrip + QuackGhostRow)"
```

---

## Task 8: Update design system

**Files:**
- Modify: `public/vira-lata-ds.html`

- [ ] **Step 1: Locate the DuckButton section boundaries**

```bash
grep -n "DuckButton\|duck-button\|duck button\|§ 11" public/vira-lata-ds.html
```

Note the first and last line numbers from the output — they define the full block to replace (typically a `<section>` or comment-delimited block). Then read the block to understand the surrounding structure:

```bash
# Replace START and END with the line numbers from the grep above
sed -n 'START,ENDp' public/vira-lata-ds.html
```

- [ ] **Step 2: Replace the DuckButton DS section**

Find the section describing `DuckButton` (§ 11) and replace its content to describe the two new components. The updated section should cover:

- **QuackStrip** — 34px height strip attached below `/now` group card; uses `.groupCardAboveStrip` on the card above; idle: duck image 16px + `QUACK` mono label; cooldown: fill sweeps left→right + countdown MM:SS right-aligned
- **QuackGhostRow** — ghost row inside BandCard body; idle: duck image 13px + `QUACK` mono label; cooldown: 1px underline progress + countdown MM:SS right-aligned
- Both accept `{ onDuck, cooldownUntil }` — `isOnCooldown` derived via `useCooldown`
- Asset: `/rubber-duck.png` — user to supply a compact variant

- [ ] **Step 3: Run build + tests one final time**

```bash
rtk npm run build 2>&1 | grep -E "error TS" | head -5 && rtk npm test --run 2>&1 | tail -10
```
Expected: build clean, all tests pass.

- [ ] **Step 4: Final commit**

```bash
rtk git add public/vira-lata-ds.html
rtk git commit -m "docs: update design system for QuackStrip + QuackGhostRow (replaces DuckButton § 11)"
```
