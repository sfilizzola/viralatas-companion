# Map Stages Preview Awareness — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Stages button and StageScheduleSheet visibly react to the timeline scrubber's preview time, so users know the sheet is showing a future lineup rather than the current one.

**Design variant locked:** B3 (stacked time readout button) + S4 (left-border accent header).

**Architecture:** `MapPage` already holds `previewTime` state and passes `effectiveTime` to `StageScheduleSheet`. This plan threads `previewTime` one step further — into the button's visual state and into the sheet as an optional prop — without touching any data layer or sync logic.

**No DB writes.** `previewTime` is ephemeral `useState` — it is never persisted to IndexedDB, never written to Supabase, and never touches any admin-owned table (`live_band_test_config`, `metal_place_config`, etc.). The admin app remains the sole authority over those tables.

**RightNow callsite is unaffected.** `RightNowPage.tsx` renders `StageScheduleSheet` without `previewTime`. Because the prop is typed `previewTime?: Date | null`, TypeScript accepts the omission and the component defaults to live mode (`undefined != null` → `false`). No change to `RightNowPage.tsx` is required or permitted by this plan.

**Tech Stack:** React + TypeScript, CSS Modules, per-component JSON i18n files, Vitest

---

## Visual behaviour summary

### B3 — Stages button in preview mode
The icon disappears. Two stacked text lines replace it:
- **Top:** preview time in larger amber mono (`HH:MM`) — the hero
- **Bottom:** localized "Stages" label in smaller faded amber mono — context

In live mode the button is completely unchanged (grid icon + "Stages").

### S4 — StageScheduleSheet header in preview mode
The header div grows a 3px amber left border and a faint amber background tint. The subtitle line changes from a neutral grey string to an amber mono uppercase label: `⏱ Preview · 21:30`. No separate pill element. In live mode the header is completely unchanged.

---

## File map

| File | What changes |
|---|---|
| `src/i18n/MapPage_en.json` | Add `stagesButtonPreview` key (aria-label) |
| `src/i18n/MapPage_br.json` | Same |
| `src/i18n/MapPage_de.json` | Same |
| `src/i18n/MapPage_es.json` | Same |
| `src/i18n/StageScheduleSheet_en.json` | Add `sheetSubtitlePreview` key |
| `src/i18n/StageScheduleSheet_br.json` | Same |
| `src/i18n/StageScheduleSheet_de.json` | Same |
| `src/i18n/StageScheduleSheet_es.json` | Same |
| `src/components/StageScheduleSheet.tsx` | Accept `previewTime?: Date \| null`; conditional header class + subtitle class |
| `src/components/StageScheduleSheet.module.css` | Add `.headerPreview` and `.subtitlePreview` |
| `src/pages/MapPage.tsx` | B3 stacked button rendering + pass `previewTime` to sheet |
| `src/pages/MapPage.module.css` | Add `.stagesBtnPreview`, `.stagesBtnPreviewTime`, `.stagesBtnPreviewLabel` |

---

## Task 1 — i18n keys for MapPage (all 4 locales)

**Files:**
- Modify: `src/i18n/MapPage_en.json`
- Modify: `src/i18n/MapPage_br.json`
- Modify: `src/i18n/MapPage_de.json`
- Modify: `src/i18n/MapPage_es.json`

`stagesButtonPreview` is used only as the button's `aria-label` in preview mode (screen readers). The visible button renders the time directly from `formatTime()` — no i18n interpolation needed for the visible text.

- [ ] **Step 1: Add key to EN**

Replace full file contents:

```json
{
  "title": "Vira-latas map",
  "subtitle": "Who's roughly where right now",
  "back": "Back",
  "offlineNote": "offline — positions may be stale",
  "empty": "No vira-latas to place on the map yet.",
  "loading": "Reading the grounds…",
  "mapAlt": "Cartoon map of the Wacken festival grounds",
  "stagesButton": "Stages",
  "stagesButtonPreview": "Stages preview at {time}"
}
```

- [ ] **Step 2: Add key to BR**

```json
{
  "title": "Mapa dos vira-latas",
  "subtitle": "Quem está mais ou menos onde agora",
  "back": "Voltar",
  "offlineNote": "offline — as posições podem estar desatualizadas",
  "empty": "Nenhum vira-lata pra botar no mapa ainda.",
  "loading": "Lendo o terreno…",
  "mapAlt": "Mapa cartoon do terreno do festival Wacken",
  "stagesButton": "Palcos",
  "stagesButtonPreview": "Prévia dos palcos às {time}"
}
```

- [ ] **Step 3: Add key to DE**

```json
{
  "title": "Vira-latas-Karte",
  "subtitle": "Wer gerade ungefähr wo ist",
  "back": "Zurück",
  "offlineNote": "offline — Positionen könnten veraltet sein",
  "empty": "Noch keine Vira-latas für die Karte.",
  "loading": "Gelände wird gelesen…",
  "mapAlt": "Cartoon-Karte des Wacken-Festivalgeländes",
  "stagesButton": "Bühnen",
  "stagesButtonPreview": "Bühnenvorschau um {time}"
}
```

- [ ] **Step 4: Add key to ES**

```json
{
  "title": "Mapa de los vira-latas",
  "subtitle": "Quién está más o menos dónde ahora",
  "back": "Volver",
  "offlineNote": "sin conexión — las posiciones pueden estar desactualizadas",
  "empty": "Aún no hay vira-latas para ubicar en el mapa.",
  "loading": "Leyendo el terreno…",
  "mapAlt": "Mapa caricaturesco del recinto del festival Wacken",
  "stagesButton": "Escenarios",
  "stagesButtonPreview": "Vista previa de escenarios a las {time}"
}
```

- [ ] **Step 5: Commit**

```bash
rtk git add src/i18n/MapPage_en.json src/i18n/MapPage_br.json src/i18n/MapPage_de.json src/i18n/MapPage_es.json
rtk git commit -m "i18n: add stagesButtonPreview aria-label key to MapPage (4 locales)"
```

---

## Task 2 — i18n keys for StageScheduleSheet (all 4 locales)

**Files:**
- Modify: `src/i18n/StageScheduleSheet_en.json`
- Modify: `src/i18n/StageScheduleSheet_br.json`
- Modify: `src/i18n/StageScheduleSheet_de.json`
- Modify: `src/i18n/StageScheduleSheet_es.json`

`sheetSubtitlePreview` replaces the subtitle text when `previewTime` is set. It becomes the amber mono label visible directly below the "ALL STAGES" title — the ⏱ emoji prefix is intentional and locale-neutral.

- [ ] **Step 1: Add key to EN**

Replace full file contents:

```json
{
  "sheetTitle": "All Stages",
  "sheetSubtitle": "Now & up next",
  "sheetSubtitlePreview": "⏱ Preview · {time}",
  "close": "Close",
  "live": "LIVE",
  "next": "Next ·",
  "triggerButton": "Stages",
  "tileAriaLive": "Live at {stage}: {band}, {start}–{end}",
  "tileAriaNext": "Up next at {stage}: {band} at {start}"
}
```

- [ ] **Step 2: Add key to BR**

```json
{
  "sheetTitle": "Todos os Palcos",
  "sheetSubtitle": "Agora & próximo",
  "sheetSubtitlePreview": "⏱ Prévia · {time}",
  "close": "Fechar",
  "live": "AO VIVO",
  "next": "Próx. ·",
  "triggerButton": "Palcos",
  "tileAriaLive": "Ao vivo em {stage}: {band}, {start}–{end}",
  "tileAriaNext": "Próximo em {stage}: {band} às {start}"
}
```

- [ ] **Step 3: Add key to DE**

```json
{
  "sheetTitle": "Alle Bühnen",
  "sheetSubtitle": "Jetzt & als nächstes",
  "sheetSubtitlePreview": "⏱ Vorschau · {time}",
  "close": "Schließen",
  "live": "LIVE",
  "next": "Nächste ·",
  "triggerButton": "Bühnen",
  "tileAriaLive": "Live auf {stage}: {band}, {start}–{end}",
  "tileAriaNext": "Als nächstes auf {stage}: {band} um {start}"
}
```

- [ ] **Step 4: Add key to ES**

```json
{
  "sheetTitle": "Todos los Escenarios",
  "sheetSubtitle": "Ahora & próximo",
  "sheetSubtitlePreview": "⏱ Vista previa · {time}",
  "close": "Cerrar",
  "live": "EN VIVO",
  "next": "Próx. ·",
  "triggerButton": "Escenarios",
  "tileAriaLive": "En vivo en {stage}: {band}, {start}–{end}",
  "tileAriaNext": "Próximo en {stage}: {band} a las {start}"
}
```

- [ ] **Step 5: Commit**

```bash
rtk git add src/i18n/StageScheduleSheet_en.json src/i18n/StageScheduleSheet_br.json src/i18n/StageScheduleSheet_de.json src/i18n/StageScheduleSheet_es.json
rtk git commit -m "i18n: add sheetSubtitlePreview key to StageScheduleSheet (4 locales)"
```

---

## Task 3 — StageScheduleSheet: S4 left-border accent header

**Files:**
- Modify: `src/components/StageScheduleSheet.tsx`
- Modify: `src/components/StageScheduleSheet.module.css`

No pill element. The header div gains a conditional CSS class (`headerPreview`) that adds the amber left border + faint tint. The subtitle gains a conditional CSS class (`subtitlePreview`) that renders it in amber mono uppercase. Both classes are inert in live mode — nothing is added to the DOM when `previewTime` is null.

The `formatTime` helper in `src/services/bandTime.ts` formats a `Date` to `HH:MM` in CEST. Import and use it for the `{time}` interpolation value.

- [ ] **Step 0: Pre-flight — verify dependencies exist before touching files**

```bash
# Confirm formatTime is exported from bandTime.ts
rtk rg "export.*formatTime" src/services/bandTime.ts

# Confirm CSS tokens used by the new rules are defined globally
rtk rg "signal-warn|font-mono" src/index.css
```

Expected: `formatTime` export found; `--signal-warn`, `--signal-warn-light`, and `--font-mono` all present. If any are missing, stop and resolve before proceeding.

- [ ] **Step 1: Update `StageScheduleSheet.tsx`**

> **Guard — RightNow callsite:** `RightNowPage.tsx` calls this component without `previewTime`. The `?` optional marker and `!= null` check (not `!==`) preserve live-mode behavior when the prop is absent (`undefined != null` → `false`). **Do not add `previewTime` to the RightNow callsite.**

Replace full file contents:

```tsx
import type { Band } from '../types';
import { buildStageScheduleSnapshot } from '../services/stageSchedule';
import { stageColor } from '../services/stageColors';
import { formatTime } from '../services/bandTime';
import { useI18n } from '../lib/i18n';
import styles from './StageScheduleSheet.module.css';

type Props = {
  bands: Band[];
  now: Date;
  previewTime?: Date | null;
  onClose: () => void;
  onBandSelect: (bandId: string) => void;
};

/** Stages where the stage color is bright enough to need dark ribbon text. */
const DARK_RIBBON_TEXT = new Set(['Harder', 'Wackinger', 'Welcome to the Jungle']);

function ribbonTextColor(stage: string): string {
  return DARK_RIBBON_TEXT.has(stage) ? '#111' : '#fff';
}

export default function StageScheduleSheet({ bands, now, previewTime, onClose, onBandSelect }: Props) {
  const { t } = useI18n('StageScheduleSheet');
  const entries = buildStageScheduleSnapshot(bands, now);
  const isPreview = previewTime != null;
  const previewLabel = isPreview ? formatTime(previewTime) : '';

  function handleTileClick(bandId: string) {
    onBandSelect(bandId);
    onClose();
  }

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={t('sheetTitle')}
      >
        <div className={styles.handleRow}>
          <div className={styles.handle} />
        </div>

        <div className={[styles.header, isPreview ? styles.headerPreview : ''].filter(Boolean).join(' ')}>
          <div>
            <div className={styles.title}>{t('sheetTitle')}</div>
            <div className={[styles.subtitle, isPreview ? styles.subtitlePreview : ''].filter(Boolean).join(' ')}>
              {isPreview
                ? t('sheetSubtitlePreview', { time: previewLabel })
                : t('sheetSubtitle')}
            </div>
          </div>
          <button
            className={styles.closeBtn}
            onClick={onClose}
            type="button"
            aria-label={t('close')}
          >
            <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <line x1="1" y1="1" x2="9" y2="9" />
              <line x1="9" y1="1" x2="1" y2="9" />
            </svg>
          </button>
        </div>

        <div className={styles.body}>
          <div className={styles.grid}>
            {entries.map(({ stage, band, status }) => {
              const isLive = status === 'current';
              const color = stageColor(stage);

              return (
                <button
                  key={band.id}
                  className={`${styles.tile} ${isLive ? styles.tileLive : styles.tileNext}`}
                  style={{ '--tile-color': color, '--ribbon-text': ribbonTextColor(stage) } as React.CSSProperties}
                  onClick={() => handleTileClick(band.id)}
                  type="button"
                  aria-label={
                    isLive
                      ? t('tileAriaLive', { stage, band: band.name, start: formatTime(band.start_time), end: formatTime(band.end_time) })
                      : t('tileAriaNext', { stage, band: band.name, start: formatTime(band.start_time) })
                  }
                >
                  <div className={styles.tileBar} />

                  {isLive && (
                    <div className={styles.ribbonWrap} aria-hidden="true">
                      <div className={styles.ribbon}>{t('live')}</div>
                    </div>
                  )}

                  <div className={styles.tileBody}>
                    <div className={styles.stageName}>{stage}</div>
                    <div className={styles.bandName}>{band.name}</div>
                    <div className={styles.footer}>
                      {isLive ? (
                        <>
                          <span className={styles.liveDot} aria-hidden="true" />
                          <span className={styles.tileTime}>
                            {formatTime(band.start_time)} – {formatTime(band.end_time)}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className={styles.nextLabel}>{t('next')}</span>
                          <span className={styles.tileTime}>{formatTime(band.start_time)}</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
```

- [ ] **Step 2: Add `.headerPreview` and `.subtitlePreview` to `StageScheduleSheet.module.css`**

Append to the end of the file:

```css
/* ── S4 preview header ── */

.headerPreview {
  border-left: 3px solid rgba(243, 156, 18, 0.55);
  background: rgba(243, 156, 18, 0.04);
  /* compensate left padding: 16px standard → 13px + 3px border = same visual gap */
  padding-left: 13px;
}

.subtitlePreview {
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--signal-warn);
  margin-top: 4px;
  opacity: 0.9;
}
```

- [ ] **Step 3: Run tests**

```bash
rtk npm test -- --reporter=verbose stageSchedule
```

Expected: all `stageSchedule` tests pass.

- [ ] **Step 4: Commit**

```bash
rtk git add src/components/StageScheduleSheet.tsx src/components/StageScheduleSheet.module.css
rtk git commit -m "feat: StageScheduleSheet S4 preview header — amber left border + mono subtitle when previewTime is set"
```

---

## Task 4 — MapPage: B3 stacked time button

**Files:**
- Modify: `src/pages/MapPage.tsx`
- Modify: `src/pages/MapPage.module.css`

In preview mode the button renders two stacked text lines instead of an icon + label. The grid icon is not shown in preview mode. The button height grows slightly (32px vs 26px) to accommodate the two lines.

- [ ] **Step 1: Add preview button CSS to `MapPage.module.css`**

Append to the end of the file:

```css
/* ── B3 stacked preview button ── */

.stagesBtnPreview {
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 2px;
  height: 32px;
  padding: 0 10px;
  background: rgba(243, 156, 18, 0.08);
  border-color: rgba(243, 156, 18, 0.45);
}

.stagesBtnPreview:hover {
  background: rgba(243, 156, 18, 0.13);
  border-color: rgba(243, 156, 18, 0.7);
}

.stagesBtnPreviewTime {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 500;
  color: var(--signal-warn-light);
  line-height: 1;
  letter-spacing: 0.02em;
}

.stagesBtnPreviewLabel {
  font-family: var(--font-mono);
  font-size: 8px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--signal-warn);
  opacity: 0.6;
  line-height: 1;
}
```

- [ ] **Step 2: Update `MapPage.tsx`**

Replace full file contents. Key changes from today: add `formatTime` import, remove the `ClockIcon` helper (not used in B3), add `stagesBtnPreview*` classes, render stacked text in preview mode, pass `previewTime` to `StageScheduleSheet`.

```tsx
import { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import { useNow } from '../hooks/useNow';
import { useAuth } from '../hooks/useAuth';
import { useSocialSnapshot } from '../hooks/useSocialSnapshot';
import { useTimelineGate } from '../hooks/useTimelineGate';
import { useBands } from '../hooks/useBands';
import { buildPlacements } from '../services/minimapPlacement';
import { formatTime } from '../services/bandTime';
import { MINIMAP_ZONES } from '../components/map/minimapZones';
import MinimapOverlay from '../components/map/MinimapOverlay';
import TimelineScrubber from '../components/map/TimelineScrubber';
import OfflineBanner from '../components/OfflineBanner';
import StageScheduleSheet from '../components/StageScheduleSheet';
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

function GridIcon() {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="1" y="1" width="7" height="7" rx="1" />
      <rect x="10" y="1" width="7" height="7" rx="1" />
      <rect x="1" y="10" width="7" height="7" rx="1" />
      <rect x="10" y="10" width="7" height="7" rx="1" />
    </svg>
  );
}

export default function MapPage() {
  const { t } = useI18n('MapPage');
  const now = useNow(30_000);
  const { user } = useAuth();
  const selfUserId = user?.id ?? null;
  const offline = useOffline();
  const navigate = useNavigate();
  const [showStageSheet, setShowStageSheet] = useState(false);
  const { bands } = useBands();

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

  const isPreview = previewTime !== null;
  const btnClass = [styles.stagesBtn, isPreview ? styles.stagesBtnPreview : ''].filter(Boolean).join(' ');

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
        <button
          className={btnClass}
          type="button"
          aria-label={
            isPreview
              ? t('stagesButtonPreview', { time: formatTime(previewTime) })
              : t('stagesButton')
          }
          onClick={() => setShowStageSheet(true)}
        >
          {isPreview ? (
            <>
              <span className={styles.stagesBtnPreviewTime}>{formatTime(previewTime)}</span>
              <span className={styles.stagesBtnPreviewLabel}>{t('stagesButton')}</span>
            </>
          ) : (
            <>
              <GridIcon />
              <span>{t('stagesButton')}</span>
            </>
          )}
        </button>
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
      </main>

      <TimelineScrubber
        now={now}
        previewTime={previewTime}
        windowStart={gate.windowStart ?? new Date('2026-07-29T10:00:00+02:00')}
        windowEnd={gate.windowEnd ?? new Date('2026-07-30T03:00:00+02:00')}
        isActive={gate.isActive}
        onPreview={setPreviewTime}
        onClear={() => setPreviewTime(null)}
      />

      {showStageSheet && (
        <StageScheduleSheet
          bands={bands}
          now={effectiveTime}
          previewTime={previewTime}
          onClose={() => setShowStageSheet(false)}
          onBandSelect={() => navigate('/schedule')}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 3: Run build**

```bash
rtk npm run build 2>&1 | head -40
```

Expected: zero TypeScript errors. If you see `Property 'previewTime' does not exist on type`, confirm Task 3 Step 1 was committed first.

- [ ] **Step 4: Run full test suite**

```bash
rtk npm test
```

Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
rtk git add src/pages/MapPage.tsx src/pages/MapPage.module.css
rtk git commit -m "feat: Stages button B3 — stacked time/label preview state + pass previewTime to sheet"
```

---

## Task 5 — Unit tests: `StageScheduleSheet` `previewTime` prop

**Files:**
- Create or modify: `src/__tests__/StageScheduleSheet.previewTime.test.tsx`

Two test cases covering the new conditional paths. Use `@testing-library/react` + `vitest`.

- [ ] **Step 1: Write test file**

```tsx
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import StageScheduleSheet from '../components/StageScheduleSheet';
import type { Band } from '../types';

vi.mock('../lib/i18n', () => ({
  useI18n: () => ({
    t: (key: string, vars?: Record<string, string>) => {
      if (key === 'sheetSubtitlePreview' && vars?.time) return `⏱ Preview · ${vars.time}`;
      const map: Record<string, string> = {
        sheetTitle: 'All Stages',
        sheetSubtitle: 'Now & up next',
        close: 'Close',
        live: 'LIVE',
        next: 'Next ·',
        tileAriaLive: 'live',
        tileAriaNext: 'next',
      };
      return map[key] ?? key;
    },
  }),
}));

const BANDS: Band[] = [];
const NOW = new Date('2026-07-30T20:00:00+02:00');

describe('StageScheduleSheet previewTime prop', () => {
  it('live mode — no previewTime: subtitle shows "Now & up next", no headerPreview class', () => {
    const { container } = render(
      <StageScheduleSheet
        bands={BANDS}
        now={NOW}
        onClose={vi.fn()}
        onBandSelect={vi.fn()}
      />,
    );
    expect(screen.getByText('Now & up next')).toBeInTheDocument();
    const header = container.querySelector('[class*="header"]');
    expect(header?.className).not.toMatch(/headerPreview/);
  });

  it('preview mode — previewTime set: subtitle shows ⏱ label, headerPreview class applied', () => {
    const previewTime = new Date('2026-07-30T21:30:00+02:00');
    const { container } = render(
      <StageScheduleSheet
        bands={BANDS}
        now={NOW}
        previewTime={previewTime}
        onClose={vi.fn()}
        onBandSelect={vi.fn()}
      />,
    );
    expect(screen.getByText(/⏱ Preview · 21:30/)).toBeInTheDocument();
    const header = container.querySelector('[class*="headerPreview"]');
    expect(header).not.toBeNull();
  });
});
```

- [ ] **Step 2: Run new tests**

```bash
rtk npm test -- --reporter=verbose StageScheduleSheet.previewTime
```

Expected: both cases pass.

- [ ] **Step 3: Commit**

```bash
rtk git add src/__tests__/StageScheduleSheet.previewTime.test.tsx
rtk git commit -m "test: StageScheduleSheet previewTime — live mode no-op + preview mode header/subtitle"
```

---

## Manual verification checklist

After all tasks are committed, open the app in the browser and verify:

1. **Live mode:** Stages button shows grid icon + "Stages" in default muted color. Open sheet — header has no border, subtitle reads "Now & up next".
2. **Drag scrubber to 21:30:** Button immediately becomes 2-line stacked: `21:30` (amber, larger) over `STAGES` (amber, faded, tiny). Open sheet — header gains amber left border + faint tint; subtitle shows "⏱ Preview · 21:30" in amber mono.
3. **Tap "Back to Now":** Button reverts to grid icon + "Stages". If sheet is open it live-updates: border disappears, subtitle reverts to "Now & up next".
4. **Check all 4 locales** (Profile → Language): subtitle preview label updates to the correct locale string.
5. **RightNow regression:** Open `/now` → tap the Stages button → sheet opens with no amber border and subtitle "Now & up next". Confirms the RightNow callsite is unaffected.
