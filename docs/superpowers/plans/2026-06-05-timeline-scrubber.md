# Timeline Scrubber — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Pure Function" styled time scrubber to the Map screen that lets users preview where crew members will be at any future point in the current festival day.

**Architecture:** Local `previewTime: Date | null` state in `MapPage` feeds `useSocialSnapshot(effectiveTime)` where `effectiveTime = previewTime ?? now`. A new `useTimelineGate` hook computes the 4 explicit festival day windows (10:00–03:00 CEST each). The `TimelineScrubber` component handles drag, renders the two-tone war-patch bar, and owns the viking skull handle SVG. All state is ephemeral — unmounts reset to `null`, no `localStorage` or global side effects.

**Tech Stack:** React 18, TypeScript, CSS Modules, Pointer Events API, Vitest

---

## File Map

| Action | File | Responsibility |
|--------|------|---------------|
| Create | `src/hooks/useTimelineGate.ts` | Computes `isActive`, `windowStart`, `windowEnd` from 4 hardcoded CEST windows |
| Create | `src/components/map/TimelineScrubber.tsx` | War-patch bar UI, drag handler, skull handle, locked state |
| Create | `src/components/map/TimelineScrubber.module.css` | All styles for the component — patch border, fills, handle, locked |
| Create | `src/i18n/TimelineScrubber_en.json` | English strings |
| Create | `src/i18n/TimelineScrubber_br.json` | Portuguese strings |
| Create | `src/i18n/TimelineScrubber_es.json` | Spanish strings |
| Create | `src/i18n/TimelineScrubber_de.json` | German strings |
| Create | `src/__tests__/useTimelineGate.test.ts` | Unit tests for gate logic |
| Modify | `src/pages/MapPage.tsx` | Add `previewTime` state, `effectiveTime`, render `<TimelineScrubber>` |
| Modify | `src/components/map/MinimapOverlay.module.css` | Add CSS transition on `.dot` position |

---

## Task 1 — `useTimelineGate` hook + tests (TDD)

**Files:**
- Create: `src/__tests__/useTimelineGate.test.ts`
- Create: `src/hooks/useTimelineGate.ts`

- [ ] **Step 1.1: Write the failing tests**

```typescript
// src/__tests__/useTimelineGate.test.ts
import { describe, it, expect } from 'vitest';
import { getActiveWindow } from '../hooks/useTimelineGate';

describe('getActiveWindow', () => {
  it('returns null before the festival', () => {
    expect(getActiveWindow(new Date('2026-07-28T14:00:00+02:00'))).toBeNull();
  });

  it('returns null on D1 before 10:00', () => {
    expect(getActiveWindow(new Date('2026-07-29T09:59:00+02:00'))).toBeNull();
  });

  it('returns the D1 window at 10:00 exactly', () => {
    const result = getActiveWindow(new Date('2026-07-29T10:00:00+02:00'));
    expect(result).not.toBeNull();
    expect(result!.start.toISOString()).toBe(new Date('2026-07-29T10:00:00+02:00').toISOString());
    expect(result!.end.toISOString()).toBe(new Date('2026-07-30T03:00:00+02:00').toISOString());
  });

  it('returns the D1 window in the middle of D1 night (01:00 next cal day)', () => {
    // HAR3 ends at 00:00, some bands go to 02:15 — 01:30 on Jul 30 is still D1 window
    const result = getActiveWindow(new Date('2026-07-30T01:30:00+02:00'));
    expect(result).not.toBeNull();
    expect(result!.start.toISOString()).toBe(new Date('2026-07-29T10:00:00+02:00').toISOString());
  });

  it('returns null between D1 and D2 (03:01 to 09:59)', () => {
    expect(getActiveWindow(new Date('2026-07-30T03:01:00+02:00'))).toBeNull();
    expect(getActiveWindow(new Date('2026-07-30T09:59:00+02:00'))).toBeNull();
  });

  it('returns the D2 window at D2 14:00', () => {
    const result = getActiveWindow(new Date('2026-07-30T14:00:00+02:00'));
    expect(result).not.toBeNull();
    expect(result!.start.toISOString()).toBe(new Date('2026-07-30T10:00:00+02:00').toISOString());
  });

  it('returns the D4 window at the last minute (Aug 2 02:59)', () => {
    const result = getActiveWindow(new Date('2026-08-02T02:59:00+02:00'));
    expect(result).not.toBeNull();
    expect(result!.end.toISOString()).toBe(new Date('2026-08-02T03:00:00+02:00').toISOString());
  });

  it('returns null after the festival ends (Aug 2 03:01)', () => {
    expect(getActiveWindow(new Date('2026-08-02T03:01:00+02:00'))).toBeNull();
  });
});
```

- [ ] **Step 1.2: Run tests — expect ALL to fail (function not defined)**

```bash
rtk npm test -- --reporter=verbose src/__tests__/useTimelineGate.test.ts
```

Expected: `Error: getActiveWindow is not a function` or similar.

- [ ] **Step 1.3: Implement `useTimelineGate.ts`**

```typescript
// src/hooks/useTimelineGate.ts
import { useMemo } from 'react';

export type ActiveWindow = {
  start: Date;
  end: Date;
};

export type TimelineGate = {
  isActive: boolean;
  windowStart: Date | null;
  windowEnd: Date | null;
};

/**
 * The four daily active windows for the timeline scrubber.
 * Each window runs from 10:00 to 03:00 CEST the following calendar day.
 * No bands start before 10:00 or end after 03:00 on any festival day.
 */
const ACTIVE_WINDOWS: [Date, Date][] = [
  [new Date('2026-07-29T10:00:00+02:00'), new Date('2026-07-30T03:00:00+02:00')], // D1
  [new Date('2026-07-30T10:00:00+02:00'), new Date('2026-07-31T03:00:00+02:00')], // D2
  [new Date('2026-07-31T10:00:00+02:00'), new Date('2026-08-01T03:00:00+02:00')], // D3
  [new Date('2026-08-01T10:00:00+02:00'), new Date('2026-08-02T03:00:00+02:00')], // D4
];

/** Pure helper — exported for tests. Returns the matching window or null. */
export function getActiveWindow(at: Date): ActiveWindow | null {
  const found = ACTIVE_WINDOWS.find(([start, end]) => at >= start && at <= end);
  if (!found) return null;
  return { start: found[0], end: found[1] };
}

/** React hook. Memoised by `now` reference. */
export function useTimelineGate(now: Date): TimelineGate {
  return useMemo(() => {
    const win = getActiveWindow(now);
    return {
      isActive: win !== null,
      windowStart: win?.start ?? null,
      windowEnd: win?.end ?? null,
    };
  }, [now]);
}
```

- [ ] **Step 1.4: Run tests — expect ALL to pass**

```bash
rtk npm test -- --reporter=verbose src/__tests__/useTimelineGate.test.ts
```

Expected: 8 tests pass.

- [ ] **Step 1.5: Commit**

```bash
rtk git add src/hooks/useTimelineGate.ts src/__tests__/useTimelineGate.test.ts
rtk git commit -m "feat(timeline): useTimelineGate hook — 4 CEST daily windows"
```

---

## Task 2 — i18n strings (all 4 locales)

**Files:**
- Create: `src/i18n/TimelineScrubber_en.json`
- Create: `src/i18n/TimelineScrubber_br.json`
- Create: `src/i18n/TimelineScrubber_es.json`
- Create: `src/i18n/TimelineScrubber_de.json`

- [ ] **Step 2.1: Create all 4 locale files**

```json
// src/i18n/TimelineScrubber_en.json
{
  "label": "Future Vision",
  "backToNow": "Back to Now",
  "locked": "Available Jul 29 - Aug 1 · 10:00-03:00",
  "handleAriaLabel": "Scrub to preview time",
  "nowLabel": "Now",
  "live": "Live",
  "previewing": "Previewing"
}
```

```json
// src/i18n/TimelineScrubber_br.json
{
  "label": "Visao do Futuro",
  "backToNow": "Voltar ao Presente",
  "locked": "Disponivel 29 Jul - 1 Ago · 10:00-03:00",
  "handleAriaLabel": "Arraste para ver o futuro",
  "nowLabel": "Agora",
  "live": "Ao vivo",
  "previewing": "Visualizando"
}
```

```json
// src/i18n/TimelineScrubber_es.json
{
  "label": "Vision del Futuro",
  "backToNow": "Volver al Presente",
  "locked": "Disponible 29 Jul - 1 Ago · 10:00-03:00",
  "handleAriaLabel": "Desliza para ver el futuro",
  "nowLabel": "Ahora",
  "live": "En vivo",
  "previewing": "Viendo"
}
```

```json
// src/i18n/TimelineScrubber_de.json
{
  "label": "Zukunftsblick",
  "backToNow": "Zuruck zur Gegenwart",
  "locked": "Verfugbar 29. Jul - 1. Aug · 10:00-03:00",
  "handleAriaLabel": "Ziehen fur Vorschau",
  "nowLabel": "Jetzt",
  "live": "Live",
  "previewing": "Vorschau"
}
```

- [ ] **Step 2.2: Commit**

```bash
rtk git add src/i18n/TimelineScrubber_*.json
rtk git commit -m "feat(timeline): i18n strings for TimelineScrubber (4 locales)"
```

---

## Task 3 — `TimelineScrubber` component

**Files:**
- Create: `src/components/map/TimelineScrubber.tsx`
- Create: `src/components/map/TimelineScrubber.module.css`

- [ ] **Step 3.1: Create `TimelineScrubber.module.css`**

Pure Function visual: flat strip with `border-top` separator, no patch container. Large mono time display is the visual anchor. Grip disc handle. No glow — `text-shadow: 2px 2px 0 #000` on large time only.

```css
/* src/components/map/TimelineScrubber.module.css */

/* ── Outer wrapper — flat strip docked at map bottom ── */
.wrap {
  padding: 14px 16px 18px;
  background: #09080a;
  border-top: 1px solid #1a1620;
}

/* ── Row 1: component label left, back button right ── */
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  min-height: 20px;
}

.label {
  font-family: var(--font-display);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 4px;
  color: #6a5840;
  text-transform: uppercase;
}

.backBtn {
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 1px;
  color: #7a1a1a;
  background: transparent;
  border: 1px solid #2a0a0a;
  border-radius: 2px;
  padding: 2px 7px;
  cursor: pointer;
  text-transform: uppercase;
  white-space: nowrap;
}

.backBtn:active {
  transform: translateY(1px);
}

/* ── Row 2: now-time left, large preview time right ── */
.times {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 10px;
}

.timeNow {
  font-family: var(--font-mono);
  font-size: 10px;
  color: #6a5840;
  letter-spacing: 1px;
  line-height: 1;
}

.previewBlock {
  text-align: right;
  line-height: 1;
}

/* THE visual anchor — 26px mono, right-aligned */
.previewTime {
  display: block;
  font-family: var(--font-mono);
  font-size: 26px;
  font-weight: 500;
  color: #d8c88a;
  letter-spacing: 1px;
  text-shadow: 2px 2px 0 #000;
  line-height: 1;
}

.previewTag {
  display: block;
  font-family: var(--font-display);
  font-size: 8px;
  font-weight: 600;
  letter-spacing: 3px;
  text-transform: uppercase;
  color: #5a4010;
  margin-top: 3px;
}

.previewTagLive {
  color: #2a2018;
}

/* ── Row 3: track ── */
.trackWrap {
  position: relative;
  height: 44px;
  margin-bottom: 5px;
}

.track {
  position: absolute;
  left: 0;
  right: 0;
  top: 7px;
  bottom: 7px;
  background: #080608;
  border: 1.5px solid #160e18;
  border-radius: 2px;
  overflow: hidden;
}

/* crosshatch texture on empty track */
.track::after {
  content: '';
  position: absolute;
  inset: 0;
  background-image: repeating-linear-gradient(
    45deg,
    transparent,
    transparent 5px,
    rgba(255, 255, 255, 0.016) 5px,
    rgba(255, 255, 255, 0.016) 6px
  );
  pointer-events: none;
}

/* Past fill — dark blood red */
.fillPast {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: #3d0a0a;
  background-image: repeating-linear-gradient(
    45deg,
    transparent,
    transparent 3px,
    rgba(255, 255, 255, 0.04) 3px,
    rgba(255, 255, 255, 0.04) 4px
  );
  border-right: 2px solid #7a1a1a;
}

/* Blood drip at past-fill boundary */
.fillPast::after {
  content: '';
  position: absolute;
  right: -5px;
  bottom: -1px;
  width: 5px;
  height: 9px;
  background: #7a1a1a;
  clip-path: polygon(0 0, 100% 0, 75% 100%, 25% 100%);
}

/* Preview fill — dark amber */
.fillPreview {
  position: absolute;
  top: 0;
  bottom: 0;
  background: #302008;
  background-image: repeating-linear-gradient(
    45deg,
    transparent,
    transparent 4px,
    rgba(200, 160, 20, 0.09) 4px,
    rgba(200, 160, 20, 0.09) 5px
  );
  border-right: 2px solid #8a6010;
}

/* ── Handle — grip disc ── */
.handle {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 20;
  cursor: grab;
  user-select: none;
}

.handle:active {
  cursor: grabbing;
  transform: translateY(calc(-50% + 1px));
}

/* ── Row 4: axis labels ── */
.axis {
  display: flex;
  justify-content: space-between;
}

.axisLabel {
  font-family: var(--font-mono);
  font-size: 8px;
  color: #1e1820;
  letter-spacing: 1px;
}

/* ── Locked state ── */
.lockedWrap {
  padding: 14px 16px 16px;
  background: #09080a;
  border-top: 1px solid #120e14;
  opacity: 0.4;
  filter: grayscale(0.9);
}

.lockedHeader {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.lockedLabel {
  font-family: var(--font-display);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 4px;
  color: #1e1620;
  text-transform: uppercase;
}

.lockedInner {
  border: 1.5px solid #160e18;
  border-radius: 3px;
  padding: 12px 14px;
}

.lockedBar {
  height: 20px;
  background: #080608;
  border: 1.5px solid #120a12;
  border-radius: 2px;
  margin-bottom: 10px;
}

.lockedText {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 1.5px;
  color: #1e1620;
  text-align: center;
  text-transform: uppercase;
}
```

- [ ] **Step 3.2: Create `TimelineScrubber.tsx`**

```tsx
// src/components/map/TimelineScrubber.tsx
import { useRef, useCallback } from 'react';
import { useI18n } from '../../lib/i18n';
import styles from './TimelineScrubber.module.css';

interface Props {
  now: Date;
  previewTime: Date | null;
  windowStart: Date;
  windowEnd: Date;
  isActive: boolean;
  onPreview: (t: Date) => void;
  onClear: () => void;
}

/** Format a Date to HH:MM in CEST. */
function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Berlin',
  });
}

/** Convert a fractional position (0..1) to a Date within the window. */
export function timeFromFraction(
  fraction: number,
  windowStart: Date,
  windowEnd: Date,
): Date {
  const ms =
    windowStart.getTime() +
    Math.max(0, Math.min(1, fraction)) *
      (windowEnd.getTime() - windowStart.getTime());
  return new Date(ms);
}

/** Convert a Date to a fractional position (0..1) within the window. */
function fractionFromTime(date: Date, windowStart: Date, windowEnd: Date): number {
  const span = windowEnd.getTime() - windowStart.getTime();
  return (date.getTime() - windowStart.getTime()) / span;
}

/**
 * GripDisc — 28px circular handle.
 * Three horizontal grooves communicate "drag me".
 * Small skull mark is the aesthetic, not the affordance.
 */
function GripDisc() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      {/* Outer disc */}
      <circle cx="14" cy="14" r="13" fill="#280606" stroke="#080408" strokeWidth="2" />
      <circle cx="14" cy="14" r="11" fill="#200404" stroke="#5a1010" strokeWidth="1.2" />
      {/* Three grip grooves — drag affordance */}
      <line x1="8"  y1="11.5" x2="20" y2="11.5" stroke="#4a0e0e" strokeWidth="0.8" />
      <line x1="6"  y1="14"   x2="22" y2="14"   stroke="#4a0e0e" strokeWidth="1.2" />
      <line x1="8"  y1="16.5" x2="20" y2="16.5" stroke="#4a0e0e" strokeWidth="0.8" />
      {/* Small skull badge — embedded, not dominant */}
      <circle cx="14" cy="12" r="4.5" fill="#c8b880" stroke="#080408" strokeWidth="1.5" />
      <ellipse cx="12" cy="11.5" rx="1.3" ry="1.5" fill="#080408" />
      <ellipse cx="16" cy="11.5" rx="1.3" ry="1.5" fill="#080408" />
      <path d="M11.5 14 L16.5 14 Q16.5 17 14 17 Q11.5 17 11.5 14Z" fill="#b0a070" stroke="#080408" strokeWidth="1" />
      <rect x="12"   y="14" width="1.5" height="2" rx="0.4" fill="#c8b880" stroke="#080408" strokeWidth="1" />
      <rect x="14.5" y="14" width="1.5" height="2" rx="0.4" fill="#c8b880" stroke="#080408" strokeWidth="1" />
    </svg>
  );
}

/** Padlock SVG for locked state. */
function Padlock() {
  return (
    <svg width="14" height="16" viewBox="0 0 14 16" fill="none" aria-hidden="true">
      <rect x="1" y="6" width="12" height="10" rx="2" fill="#1a0f1e" stroke="#120a18" strokeWidth="1.5" />
      <path d="M4 6 Q4 2 7 2 Q10 2 10 6" fill="none" stroke="#1e1220" strokeWidth="2" />
      <circle cx="7" cy="11" r="1.5" fill="#120a16" />
      <rect x="6.5" y="11" width="1" height="2.5" rx="0.5" fill="#120a16" />
    </svg>
  );
}

export default function TimelineScrubber({
  now,
  previewTime,
  windowStart,
  windowEnd,
  isActive,
  onPreview,
  onClear,
}: Props) {
  const { t } = useI18n('TimelineScrubber');
  const trackRef = useRef<HTMLDivElement>(null);

  const nowFraction = fractionFromTime(now, windowStart, windowEnd);
  const handleFraction = previewTime
    ? fractionFromTime(previewTime, windowStart, windowEnd)
    : nowFraction;

  const fractionFromPointer = useCallback(
    (clientX: number): number => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect) return nowFraction;
      const raw = (clientX - rect.left) / rect.width;
      return Math.max(nowFraction, Math.min(1, raw));
    },
    [nowFraction],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isActive) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const f = fractionFromPointer(e.clientX);
      onPreview(timeFromFraction(f, windowStart, windowEnd));
    },
    [isActive, fractionFromPointer, onPreview, windowStart, windowEnd],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const f = fractionFromPointer(e.clientX);
      onPreview(timeFromFraction(f, windowStart, windowEnd));
    },
    [fractionFromPointer, onPreview, windowStart, windowEnd],
  );

  const displayTime = previewTime ?? now;
  const isAtNow = previewTime === null;

  if (!isActive) {
    return (
      <div className={styles.lockedWrap}>
        <div className={styles.lockedHeader}>
          <span className={styles.lockedLabel}>{t('label')}</span>
          <Padlock />
        </div>
        <div className={styles.lockedInner}>
          <div className={styles.lockedBar} />
          <p className={styles.lockedText}>{t('locked')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      {/* Row 1: label + back button */}
      <div className={styles.header}>
        <span className={styles.label}>{t('label')}</span>
        {!isAtNow && (
          <button type="button" className={styles.backBtn} onClick={onClear}>
            {t('backToNow')}
          </button>
        )}
      </div>

      {/* Row 2: now reference left — large preview time right */}
      <div className={styles.times}>
        <span className={styles.timeNow}>
          {t('nowLabel')} · {formatTime(now)}
        </span>
        <div className={styles.previewBlock}>
          <span className={styles.previewTime}>{formatTime(displayTime)}</span>
          <span className={isAtNow ? styles.previewTagLive : styles.previewTag}>
            {isAtNow ? t('live') : t('previewing')}
          </span>
        </div>
      </div>

      {/* Row 3: track */}
      <div className={styles.trackWrap}>
        <div
          ref={trackRef}
          className={styles.track}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
        >
          {/* Past fill — windowStart to now */}
          <div
            className={styles.fillPast}
            style={{ width: `${nowFraction * 100}%` }}
          />
          {/* Preview fill — now to handle */}
          {!isAtNow && (
            <div
              className={styles.fillPreview}
              style={{
                left: `${nowFraction * 100}%`,
                width: `${(handleFraction - nowFraction) * 100}%`,
              }}
            />
          )}
        </div>

        {/* Grip disc handle */}
        <div
          className={styles.handle}
          style={{ left: `calc(${handleFraction * 100}% - 14px)` }}
          role="slider"
          aria-label={t('handleAriaLabel')}
          aria-valuenow={Math.round(handleFraction * 100)}
          aria-valuemin={Math.round(nowFraction * 100)}
          aria-valuemax={100}
        >
          <GripDisc />
        </div>
      </div>

      {/* Row 4: axis labels */}
      <div className={styles.axis}>
        <span className={styles.axisLabel}>{formatTime(windowStart)}</span>
        <span className={styles.axisLabel}>{formatTime(windowEnd)}</span>
      </div>
    </div>
  );
}
```

- [ ] **Step 3.3: Run the full test suite to confirm nothing broke**

```bash
rtk npm test
```

Expected: all existing tests pass (0 new failures).

- [ ] **Step 3.4: Commit**

```bash
rtk git add src/components/map/TimelineScrubber.tsx src/components/map/TimelineScrubber.module.css
rtk git commit -m "feat(timeline): TimelineScrubber component — Pure Function style"
```

---

## Task 4 — Dot transition in `MinimapOverlay.module.css`

**Files:**
- Modify: `src/components/map/MinimapOverlay.module.css`

- [ ] **Step 4.1: Add position transition to `.dot`**

In `MinimapOverlay.module.css`, the `.dot` rule currently is:

```css
.dot {
  position: absolute;
  transform: translate(-50%, -50%);
  padding: 0;
  margin: 0;
  border: none;
  background: none;
  cursor: pointer;
  z-index: 15;
  line-height: 0;
}
```

Add `transition` for `left` and `top`:

```css
.dot {
  position: absolute;
  transform: translate(-50%, -50%);
  padding: 0;
  margin: 0;
  border: none;
  background: none;
  cursor: pointer;
  z-index: 15;
  line-height: 0;
  transition: left 200ms ease, top 200ms ease;
}
```

This gives a smooth "people walking to stages" animation as `effectiveTime` changes during the scrub. 200ms is short enough to feel responsive but long enough to be visible.

- [ ] **Step 4.2: Commit**

```bash
rtk git add src/components/map/MinimapOverlay.module.css
rtk git commit -m "feat(timeline): add position transition to minimap dots for scrubber animation"
```

---

## Task 5 — Wire everything into `MapPage`

**Files:**
- Modify: `src/pages/MapPage.tsx`

- [ ] **Step 5.1: Update `MapPage.tsx`**

Current `MapPage.tsx` (relevant section):
```tsx
export default function MapPage() {
  const { t } = useI18n('MapPage');
  const now = useNow(30_000);
  const { snapshot, loading } = useSocialSnapshot(now);
  // ...
```

Replace with:

```tsx
import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { useNow } from '../hooks/useNow';
import { useAuth } from '../hooks/useAuth';
import { useSocialSnapshot } from '../hooks/useSocialSnapshot';
import { useTimelineGate } from '../hooks/useTimelineGate';
import { buildPlacements } from '../services/minimapPlacement';
import { MINIMAP_ZONES } from '../components/map/minimapZones';
import MinimapOverlay from '../components/map/MinimapOverlay';
import TimelineScrubber from '../components/map/TimelineScrubber';
import OfflineBanner from '../components/OfflineBanner';
import styles from './MapPage.module.css';

function useOffline(): boolean {
  const [offline, setOffline] = useState(
    () => typeof navigator !== 'undefined' && !navigator.onLine,
  );
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return offline;
}

function BackArrow() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M15 18l-6-6 6-6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function MapPage() {
  const { t } = useI18n('MapPage');
  const now = useNow(30_000);
  const { user } = useAuth();
  const selfUserId = user?.id ?? null;
  const offline = useOffline();

  // Timeline preview state — ephemeral, never persisted
  const [previewTime, setPreviewTime] = useState<Date | null>(null);
  const gate = useTimelineGate(now);

  // effectiveTime: use previewTime when scrubbing, otherwise live now
  const effectiveTime = previewTime ?? now;
  const { snapshot, loading } = useSocialSnapshot(effectiveTime);

  const placements = useMemo(
    () => (snapshot ? buildPlacements(snapshot.crewGroups, MINIMAP_ZONES, selfUserId) : []),
    [snapshot, selfUserId],
  );

  return (
    <div className={styles.page}>
      <OfflineBanner />

      <header className={styles.header}>
        <Link to="/now" className={styles.back} aria-label={t('back')}>
          <BackArrow />
        </Link>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>{t('title')}</h1>
          <span className={styles.subtitle}>{t('subtitle')}</span>
        </div>
      </header>

      {offline && (
        <p className={styles.offlineNote} role="status">
          {t('offlineNote')}
        </p>
      )}

      <main className={styles.main}>
        {loading ? (
          <p className={styles.empty}>{t('loading')}</p>
        ) : (
          <>
            <MinimapOverlay placements={placements} mapAlt={t('mapAlt')} />
            {placements.length === 0 && <p className={styles.empty}>{t('empty')}</p>}
          </>
        )}
        <TimelineScrubber
          now={now}
          previewTime={previewTime}
          windowStart={gate.windowStart ?? new Date('2026-07-29T10:00:00+02:00')}
          windowEnd={gate.windowEnd ?? new Date('2026-07-30T03:00:00+02:00')}
          isActive={gate.isActive}
          onPreview={setPreviewTime}
          onClear={() => setPreviewTime(null)}
        />
      </main>
    </div>
  );
}
```

Note: when `gate.isActive` is false, `windowStart`/`windowEnd` fallback values are only used by the locked-state render (which shows no track interaction), so the exact fallback values don't matter.

- [ ] **Step 5.2: Run the build to check for TypeScript errors**

```bash
rtk npm run build
```

Expected: clean build, 0 type errors.

- [ ] **Step 5.3: Run the full test suite**

```bash
rtk npm test
```

Expected: all tests pass.

- [ ] **Step 5.4: Commit**

```bash
rtk git add src/pages/MapPage.tsx
rtk git commit -m "feat(timeline): wire TimelineScrubber into MapPage with ephemeral previewTime"
```

---

## Task 6 — Manual smoke test checklist

No automated tests for the full UI flow — verify manually in the browser.

- [ ] **Step 6.1: Start dev server**

```bash
npm run dev
```

- [ ] **Step 6.2: Verify locked state (outside festival window)**

Navigate to `/map`. The timeline component should show the greyed-out locked patch with padlock and "Available Jul 29 – Aug 1" text. No drag interaction possible.

To confirm: current date is 2026-06-05, well before the festival. Locked state should be visible.

- [ ] **Step 6.3: Activate via godlike time travel**

Open the Profile page (`/profile`) → use the godlike time travel control to set time to `2026-07-29T14:00:00` (D1, 14:00 CEST). Navigate to `/map`. The scrubber should now be live (active state, "Future Vision" label visible, viking skull at current time position, "← Back to Now" button hidden).

- [ ] **Step 6.4: Scrub forward — verify avatar movement**

Drag the skull handle to the right (toward 20:00). Verify:
- The handle moves with your finger/mouse
- The past fill (dark red) stays fixed at the 14:00 mark
- A preview fill (amber) appears between 14:00 and the handle position
- The time label above the handle updates (e.g. "20:00")
- The "← Back to Now" button appears
- Crew avatars animate on the map to their predicted stage positions

- [ ] **Step 6.5: Clear preview**

Tap "← Back to Now". Verify:
- Handle snaps back to the 14:00 position
- Preview fill disappears
- Button disappears
- Crew avatars animate back to their current positions

- [ ] **Step 6.6: Navigate away and back**

While in preview mode (handle at 20:00), navigate to `/now` then back to `/map`. Verify the handle is back at current time (previewTime reset to null on unmount).

- [ ] **Step 6.7: Final build + test**

```bash
rtk npm run build && rtk npm test
```

Expected: clean build, all tests green.

- [ ] **Step 6.8: Final commit**

```bash
rtk git add -A
rtk git commit -m "feat(timeline): map timeline scrubber — Pure Function style, complete

- useTimelineGate: 4 explicit CEST daily windows (D1-D4, 10:00-03:00)
- TimelineScrubber: flat strip, large mono time display, grip disc handle
- MapPage: ephemeral previewTime -> effectiveTime -> useSocialSnapshot
- MinimapOverlay: 200ms position transition for avatar movement during scrub
- i18n: 4 locales (en, br, es, de)"
```

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Task |
|-----------------|------|
| Bar range 10:00–03:00 CEST per festival day | Task 1 (`ACTIVE_WINDOWS`), Task 3 (`windowStart`/`windowEnd`) |
| Two-tone fill (past color A, preview color B) | Task 3 (`.fillPast`, `.fillPreview`) |
| Single draggable handle, clamped to `[now, 03:00]` | Task 3 (`fractionFromPointer` clamps to `nowFraction`) |
| Real-time update while dragging | Task 3 (`onPointerMove` fires continuously) |
| Clear/reset button appears only in preview mode | Task 3 (`{previewTime && <button>}`) |
| Preview time resets on navigation away | Task 5 (local `useState` — unmounts naturally) |
| Does NOT use global time override | All tasks — only reads `now` from `useNow()` |
| Godlike time travel compatible | Task 5 (`now` comes from `useNow()` which reads override) |
| Locked/teaser when outside festival window | Task 1 (`getActiveWindow` returns null), Task 3 (locked render) |
| Avatar position animation | Task 4 (CSS transition on `.dot`) |
| i18n 4 locales | Task 2 |
| Pure Function visual style (flat strip, grip disc handle, large mono time display) | Task 3 (CSS module) |

All spec requirements have corresponding tasks. ✓

**Placeholder scan:** None found. All code blocks are complete. ✓

**Type consistency:**
- `timeFromFraction` is defined in `TimelineScrubber.tsx` and used in the same file ✓
- `useTimelineGate` returns `{ isActive, windowStart, windowEnd }` and `MapPage` destructures exactly those ✓
- `getActiveWindow` is exported from `useTimelineGate.ts` and imported in the test ✓
