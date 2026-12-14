# StageScheduleSheet Entry Points Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the existing `StageScheduleSheet` component into the `/now` and `/map` headers via compact Option-A icon buttons; tapping a stage tile navigates to `/schedule`.

**Architecture:** Add a `showStageSheet: boolean` state to each page. The header button sets it to `true`; `onClose` and `onBandSelect` both reset it. `/now` reads bands from `useNowData()`; `/map` adds a `useBands()` call and passes `effectiveTime` (scrubber-aware) as `now`. `onBandSelect` calls `navigate('/schedule')` — no new hooks required.

**Tech Stack:** React, TypeScript, CSS Modules, react-router-dom `useNavigate`, existing `StageScheduleSheet`, `useBands`, `useNowData`, `useNavigate`.

---

## File map

| File | Action | What changes |
|------|--------|-------------|
| `src/i18n/RightNowPage_en.json` | Modify | Add `stagesButton` key |
| `src/i18n/RightNowPage_br.json` | Modify | Add `stagesButton` key |
| `src/i18n/RightNowPage_de.json` | Modify | Add `stagesButton` key |
| `src/i18n/RightNowPage_es.json` | Modify | Add `stagesButton` key |
| `src/i18n/MapPage_en.json` | Modify | Add `stagesButton` key |
| `src/i18n/MapPage_br.json` | Modify | Add `stagesButton` key |
| `src/i18n/MapPage_de.json` | Modify | Add `stagesButton` key |
| `src/i18n/MapPage_es.json` | Modify | Add `stagesButton` key |
| `src/pages/RightNowPage.tsx` | Modify | Add state + button + sheet render |
| `src/pages/RightNowPage.module.css` | Modify | Add `.stagesBtn` |
| `src/pages/MapPage.tsx` | Modify | Add state + `useBands` + button + sheet render |
| `src/pages/MapPage.module.css` | Modify | Add `.stagesBtn`, `.stageDots`, `.stageDot` |

---

## Task 1: Add i18n keys for `stagesButton` to all 8 locale files

**Files:**
- Modify: `src/i18n/RightNowPage_en.json`
- Modify: `src/i18n/RightNowPage_br.json`
- Modify: `src/i18n/RightNowPage_de.json`
- Modify: `src/i18n/RightNowPage_es.json`
- Modify: `src/i18n/MapPage_en.json`
- Modify: `src/i18n/MapPage_br.json`
- Modify: `src/i18n/MapPage_de.json`
- Modify: `src/i18n/MapPage_es.json`

- [ ] **Step 1: Add key to RightNowPage_en.json**

  Append after the existing `"mapButton": "Map"` line:
  ```json
  "stagesButton": "Stages"
  ```
  Result — final two lines of the object:
  ```json
  "mapButton": "Map",
  "stagesButton": "Stages"
  ```

- [ ] **Step 2: Add key to RightNowPage_br.json**

  Append after `"mapButton": "Mapa"`:
  ```json
  "stagesButton": "Palcos"
  ```

- [ ] **Step 3: Add key to RightNowPage_de.json**

  Append after `"mapButton": "Karte"`:
  ```json
  "stagesButton": "Bühnen"
  ```

- [ ] **Step 4: Add key to RightNowPage_es.json**

  Append after `"mapButton": "Mapa"`:
  ```json
  "stagesButton": "Escenarios"
  ```

- [ ] **Step 5: Add key to MapPage_en.json**

  Append after the existing `"mapAlt"` line:
  ```json
  "stagesButton": "Stages"
  ```

- [ ] **Step 6: Add key to MapPage_br.json**

  Append after `"mapAlt"`:
  ```json
  "stagesButton": "Palcos"
  ```

- [ ] **Step 7: Add key to MapPage_de.json**

  Append after `"mapAlt"`:
  ```json
  "stagesButton": "Bühnen"
  ```

- [ ] **Step 8: Add key to MapPage_es.json**

  Append after `"mapAlt"`:
  ```json
  "stagesButton": "Escenarios"
  ```

- [ ] **Step 9: Commit**

  ```bash
  rtk git add src/i18n/RightNowPage_en.json src/i18n/RightNowPage_br.json src/i18n/RightNowPage_de.json src/i18n/RightNowPage_es.json src/i18n/MapPage_en.json src/i18n/MapPage_br.json src/i18n/MapPage_de.json src/i18n/MapPage_es.json
  rtk git commit -m "i18n: add stagesButton key to /now and /map locales (all 4 languages)"
  ```

---

## Task 2: Add CSS for the Stages button on `/now`

**Files:**
- Modify: `src/pages/RightNowPage.module.css`

- [ ] **Step 1: Append `.stagesBtn` styles to the end of `RightNowPage.module.css`**

  Add these styles (before the final `@media (prefers-reduced-motion)` block, or at the very end of the file):

  ```css
  .stagesBtn {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    background: rgba(192, 57, 43, 0.12);
    border: 1px solid rgba(192, 57, 43, 0.35);
    border-radius: 5px;
    padding: 3px 5px;
    color: var(--accent);
    font-family: var(--font-mono);
    font-size: 10px;
    line-height: 1.25;
    text-transform: uppercase;
    cursor: pointer;
    transition: background 0.14s ease, border-color 0.14s ease;
  }

  .stagesBtn:hover {
    background: rgba(192, 57, 43, 0.2);
    border-color: rgba(192, 57, 43, 0.55);
  }

  .stagesBtn svg {
    width: 16px;
    height: 16px;
  }
  ```

- [ ] **Step 2: Commit**

  ```bash
  rtk git add src/pages/RightNowPage.module.css
  rtk git commit -m "style: add stagesBtn to RightNowPage"
  ```

---

## Task 3: Wire StageScheduleSheet into `/now`

**Files:**
- Modify: `src/pages/RightNowPage.tsx`

- [ ] **Step 1: Add the missing imports**

  The file currently imports from `react`, `react-router-dom` (only `Link`), and various components. Add `useNavigate` to the react-router-dom import and add the `StageScheduleSheet` import.

  **Before:**
  ```tsx
  import { useState } from 'react';
  import { Link } from 'react-router-dom';
  ```

  **After:**
  ```tsx
  import { useState } from 'react';
  import { Link, useNavigate } from 'react-router-dom';
  ```

  Then add after the existing component imports (e.g. after the `LiveCardSheet` import):
  ```tsx
  import StageScheduleSheet from '../components/StageScheduleSheet';
  ```

- [ ] **Step 2: Add `showStageSheet` state and `navigate` inside the component**

  Inside `export default function RightNowPage()`, after the existing `const [activeGroup, ...]` line, add:

  ```tsx
  const navigate = useNavigate();
  const [showStageSheet, setShowStageSheet] = useState(false);
  ```

- [ ] **Step 3: Destructure `bands` from `useNowData()`**

  The destructuring of `useNowData()` currently does not include `bands`. Add it:

  **Before (partial):**
  ```tsx
  const {
    user,
    userId,
    isFriend,
    crewUsers,
  ```

  **After:**
  ```tsx
  const {
    user,
    userId,
    isFriend,
    bands,
    crewUsers,
  ```

- [ ] **Step 4: Add the Stages button to the header**

  Find the `<div className={styles.headerRight}>` section. The map button (`<Link to="/map" ...>`) is first inside it, followed by the timestamp. Insert the Stages button **before** the map button:

  **Before:**
  ```tsx
  <div className={styles.headerRight}>
    <Link to="/map" className={styles.mapButton} aria-label={t('mapButton')}>
  ```

  **After:**
  ```tsx
  <div className={styles.headerRight}>
    <button
      className={styles.stagesBtn}
      type="button"
      aria-label={t('stagesButton')}
      onClick={() => setShowStageSheet(true)}
    >
      <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <rect x="1" y="1" width="7" height="7" rx="1" />
        <rect x="10" y="1" width="7" height="7" rx="1" />
        <rect x="1" y="10" width="7" height="7" rx="1" />
        <rect x="10" y="10" width="7" height="7" rx="1" />
      </svg>
      <span>{t('stagesButton')}</span>
    </button>
    <Link to="/map" className={styles.mapButton} aria-label={t('mapButton')}>
  ```

- [ ] **Step 5: Render StageScheduleSheet conditionally**

  At the bottom of the component's return, after the `{activeGroup && <LiveCardSheet ... />}` block and before the closing `</div>`, add:

  ```tsx
  {showStageSheet && (
    <StageScheduleSheet
      bands={bands}
      now={now}
      onClose={() => setShowStageSheet(false)}
      onBandSelect={() => navigate('/schedule')}
    />
  )}
  ```

- [ ] **Step 6: Verify the page renders without errors**

  Run:
  ```bash
  rtk npm run build 2>&1 | tail -10
  ```
  Expected: build succeeds with no TypeScript errors.

- [ ] **Step 7: Commit**

  ```bash
  rtk git add src/pages/RightNowPage.tsx
  rtk git commit -m "feat: add Stages header button to /now — opens StageScheduleSheet"
  ```

---

## Task 4: Add CSS for the Stages button on `/map`

**Files:**
- Modify: `src/pages/MapPage.module.css`

- [ ] **Step 1: Append styles to the end of `MapPage.module.css`**

  ```css
  .stagesBtn {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-left: auto;
    background: var(--bg-elevated);
    border: 1px solid var(--border-strong);
    border-radius: 6px;
    padding: 4px 8px 4px 6px;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 10px;
    line-height: 1.25;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    cursor: pointer;
    transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  }

  .stagesBtn:hover {
    background: var(--bg-surface);
    border-color: var(--text-faint);
    color: var(--text);
  }

  .stageDots {
    display: flex;
    gap: 3px;
    align-items: center;
    flex-shrink: 0;
  }

  .stageDot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  ```

- [ ] **Step 2: Commit**

  ```bash
  rtk git add src/pages/MapPage.module.css
  rtk git commit -m "style: add stagesBtn to MapPage"
  ```

---

## Task 5: Wire StageScheduleSheet into `/map`

**Files:**
- Modify: `src/pages/MapPage.tsx`

Context: `MapPage.tsx` already uses `useNow`, `useSocialSnapshot`, `useTimelineGate`, and maintains `previewTime` / `effectiveTime`. The sheet should receive `effectiveTime` as its `now` prop so it reflects the scrubber position.

- [ ] **Step 1: Add imports**

  Add `useState` to the React import (it's currently `useMemo, useState, useEffect`  — `useState` is already there). Add the new imports:

  ```tsx
  import { useBands } from '../hooks/useBands';
  import StageScheduleSheet from '../components/StageScheduleSheet';
  ```

  Also add `useNavigate` to the react-router-dom import:

  **Before:**
  ```tsx
  import { Link } from 'react-router-dom';
  ```

  **After:**
  ```tsx
  import { Link, useNavigate } from 'react-router-dom';
  ```

- [ ] **Step 2: Add state and hooks inside `MapPage()`**

  After the existing `const offline = useOffline();` line, add:

  ```tsx
  const navigate = useNavigate();
  const [showStageSheet, setShowStageSheet] = useState(false);
  const { bands } = useBands();
  ```

- [ ] **Step 3: Add the Stages button to the map header**

  The current header is:
  ```tsx
  <header className={styles.header}>
    <Link to="/now" className={styles.back} aria-label={t('back')}>
      <BackArrow />
    </Link>
    <div className={styles.titleBlock}>
      <h1 className={styles.title}>{t('title')}</h1>
      <span className={styles.subtitle}>{t('subtitle')}</span>
    </div>
  </header>
  ```

  Add the Stages button after the `titleBlock` div:

  ```tsx
  <header className={styles.header}>
    <Link to="/now" className={styles.back} aria-label={t('back')}>
      <BackArrow />
    </Link>
    <div className={styles.titleBlock}>
      <h1 className={styles.title}>{t('title')}</h1>
      <span className={styles.subtitle}>{t('subtitle')}</span>
    </div>
    <button
      className={styles.stagesBtn}
      type="button"
      aria-label={t('stagesButton')}
      onClick={() => setShowStageSheet(true)}
    >
      <span className={styles.stageDots} aria-hidden="true">
        <span className={styles.stageDot} style={{ background: '#e74c3c' }} />
        <span className={styles.stageDot} style={{ background: '#6366f1' }} />
        <span className={styles.stageDot} style={{ background: '#f59e0b' }} />
      </span>
      <span>{t('stagesButton')}</span>
    </button>
  </header>
  ```

  The three dot colors are the first three stage colors (`Wacken Stage` red, `Metal Stage` indigo, `Harder Stage` amber) — hardcoded decorative hint, not data-driven.

- [ ] **Step 4: Render StageScheduleSheet conditionally**

  At the end of the return, after `<TimelineScrubber ... />` and before the closing `</div>`, add:

  ```tsx
  {showStageSheet && (
    <StageScheduleSheet
      bands={bands}
      now={effectiveTime}
      onClose={() => setShowStageSheet(false)}
      onBandSelect={() => navigate('/schedule')}
    />
  )}
  ```

  Note: `effectiveTime` is already computed as `previewTime ?? now` earlier in the component. Passing it here means the sheet shows what's playing at the scrubbed time — a natural extension of the timeline UX.

- [ ] **Step 5: Verify the page compiles**

  ```bash
  rtk npm run build 2>&1 | tail -10
  ```
  Expected: build succeeds with no TypeScript errors.

- [ ] **Step 6: Commit**

  ```bash
  rtk git add src/pages/MapPage.tsx
  rtk git commit -m "feat: add Stages header button to /map — opens StageScheduleSheet with effectiveTime"
  ```

---

## Task 6: Final verification

- [ ] **Step 1: Run the full test suite**

  ```bash
  rtk npm test 2>&1 | tail -20
  ```
  Expected: all tests pass. The `stageSchedule.test.ts` suite should still be green (we didn't change the service).

- [ ] **Step 2: Run the build**

  ```bash
  rtk npm run build 2>&1 | tail -10
  ```
  Expected: build succeeds with no errors.

- [ ] **Step 3: Manual smoke check (dev server)**

  Open the app and verify:
  - On `/now`: Stages button appears in the header right section, red-tinted, between map button and timestamp
  - Tap Stages: sheet slides up showing stage tiles
  - Tap a tile: sheet closes, app navigates to `/schedule`
  - Tap backdrop: sheet closes, stay on `/now`
  - On `/map`: Stages button appears right-aligned in the header
  - Tap Stages: sheet slides up
  - Scrub the timeline, then tap Stages: sheet reflects the scrubbed time (bands for that hour)
  - Tap a tile: navigates to `/schedule`

- [ ] **Step 4: Commit wiki + changelog**

  Update `docs/ai-wiki/changelog.md` with a dated entry:

  ```markdown
  ## 2026-06-06

  ### Added
  - StageScheduleSheet entry points on `/now` (header icon button, red-tinted) and `/map` (header pill button with stage dots)
  - `/map` sheet receives `effectiveTime` so it reflects the scrubber position
  - i18n keys: `stagesButton` in all 4 locales for both pages

  ### Architectural Notes
  - `onBandSelect` navigates to `/schedule` rather than opening BandDetailModal — keeps zero new hook dependencies on both pages
  ```

  ```bash
  rtk git add docs/ai-wiki/changelog.md
  rtk git commit -m "docs: changelog for StageScheduleSheet entry points"
  ```
