# Stage Radar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When festival `features.camp` is off, fill the empty camping/lost slot on `/now` with a Stage Radar. When `camp` is on: camping + lost cards.

**Architecture:** Pure `buildStageRadarSnapshot` in `src/services/` (bands + picks + crewUsers + now; applies `applyLiveBandTestOverride`). Presentational `StageRadarSection` + `StageRadarSheet` under crew band groups on `RightNowPage`, gated by `!canShowPresence(festival)`. No new backend, no `CrewLiveGroup` overload.

**Tech Stack:** React + Vite PWA, TypeScript, Vitest + Testing Library, existing i18n (`useI18n`), CSS modules, IndexedDB data already via `useNowData`.

**Spec:** `docs/superpowers/specs/2026-08-12-stage-radar-design.md` (gitignored local scratch)

**Visual prototypes:** `docs/superpowers/prototypes/stage-radar/index.html` — **LOCKED Variant B**

---

## Visual design — LOCKED: Variant B (Schedule tiles)

**Locked 2026-08-12** by user. Source: `docs/superpowers/prototypes/stage-radar/index.html` column B. Implementers: do **not** use Monument rail (A) or gaffer strips (C).

| Rule | Spec |
|------|------|
| Layout | CSS Grid `1fr 1fr` — 2 columns; N rows (4 SB stages → 2×2) |
| Tile chrome | `--tile-color` from `stageColor(stage)`; top bar 4px stage color |
| LIVE | Full-opacity top bar; corner ribbon Variant D (“LIVE”); optional pulse on a small stage-colored dot in footer or ribbon area; tile opacity 1 |
| NEXT | Top bar at 30% opacity; **no** ribbon; tile opacity `0.72`; foot label `Next · HH:MM` |
| DONE | Top bar dim; no ribbon; opacity `~0.45`; **not a `<button>`**; short done copy (no “N going”) |
| Count | Mono “N going” in tile footer (with time) — no avatars on tiles |
| Section title | Mono 10px uppercase “Stages · now” |
| Sheet | Unchanged shared grammar (LiveCardSheet / prototype sheet) |
| Type / tokens | Oswald · IBM Plex · JetBrains Mono; SB `--stage-*` tokens |

Reference production cousin: `StageScheduleSheet` (§14) — reuse ribbon / `livePulse` / tile border patterns where practical; radar adds done state + going counts and stays **inline** on `/now` (not a sheet).

**DS close-out (Task 6):** document locked Variant B only under new § `stage-radar`.

---

## File map

| File | Responsibility |
|------|----------------|
| Create: `src/services/stageRadar.ts` | Types + `buildStageRadarSnapshot` |
| Create: `src/__tests__/stageRadar.test.ts` | Unit tests for snapshot |
| Create: `src/components/now/StageRadarSection.tsx` | Section title + **2-col tile grid** (Variant B) |
| Create: `src/components/now/StageRadarSection.module.css` | §14-style tiles, LIVE ribbon, NEXT/DONE opacity |
| Create: `src/components/now/StageRadarSheet.tsx` | Detail bottom sheet |
| Create: `src/components/now/StageRadarSheet.module.css` | Sheet layout (mirror LiveCardSheet patterns lightly) |
| Create: `src/__tests__/StageRadarSection.test.tsx` | Row + interaction tests |
| Create: `src/__tests__/StageRadarSheet.test.tsx` | Sheet list tests |
| Create: `src/i18n/StageRadar_en.json` (+ `_br`, `_es`, `_de`) | Copy |
| Modify: `src/lib/i18n.ts` | Register `StageRadar` namespace |
| Modify: `src/pages/RightNowPage.tsx` | Gate, mount section + sheet state |
| Modify: `public/vira-lata-ds.html` | New DS section + `#ds-manifest` |
| Modify: `docs/ai-wiki/flows/live-now.md` | Document Stage Radar |
| Modify: `docs/ai-wiki/changelog.md` | Dated entry |
| Modify: `PHASES.md` | Phase 48 acceptance (optional stub while implementing) |

**Do not modify:** `buildStageScheduleSnapshot` omit-finished behavior; `CrewLiveGroup` / camping cards; Supabase schema.

---

### Task 0: Lock visual variant (huashu gate) — DONE

**Locked:** Variant **B · Schedule tiles** (2026-08-12).

- [x] **Step 1: User reviews prototypes**
- [x] **Step 2: Record the lock in this plan** — see “Visual design — LOCKED” above
- [x] **Step 3: CSS acceptance checklist** — table under Visual design; Tasks 3–4 must match
- [x] **Step 4:** Proceed to Task 1

Optional for agents: skim `docs/superpowers/prototypes/stage-radar/index.html` column B before writing CSS.

---

### Task 1: `buildStageRadarSnapshot` (TDD)

**Files:**
- Create: `src/services/stageRadar.ts`
- Create: `src/__tests__/stageRadar.test.ts`
- Reuse: `src/services/livePreview.ts` → `applyLiveBandTestOverride`

- [ ] **Step 1: Write the failing tests**

Create `src/__tests__/stageRadar.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildStageRadarSnapshot } from '../services/stageRadar';
import type { Band, CrewUser, UserPick } from '../types';

function band(
  id: string,
  name: string,
  stage: string,
  start: string,
  end: string,
): Band {
  return {
    id,
    festival_id: 'summer-breeze-2026',
    slot_id: id,
    name,
    stage,
    start_time: start,
    end_time: end,
    image_url: null,
    genre: null,
    category: null,
  };
}

function crew(id: string, display_name: string | null): CrewUser {
  return { id, display_name, avatar_url: null, wacken_arrival_day: null, is_friend: false };
}

function pick(user_id: string, band_id: string): UserPick {
  return {
    user_id,
    band_id,
    festival_id: 'summer-breeze-2026',
    created_at: '2026-01-01T00:00:00Z',
  };
}

const NOW = new Date('2026-07-30T20:00:00Z');

describe('buildStageRadarSnapshot', () => {
  it('marks playing band as live and includes pickers from crew roster', () => {
    const live = band('1', 'Iron Maiden', 'Main Stage', '2026-07-30T19:00:00Z', '2026-07-30T21:00:00Z');
    const users = [crew('u1', 'Ana'), crew('u2', 'Bruno')];
    const picks = [pick('u1', '1'), pick('u2', '1')];
    const result = buildStageRadarSnapshot([live], picks, users, NOW);
    expect(result).toHaveLength(1);
    expect(result[0].status).toBe('live');
    expect(result[0].band?.id).toBe('1');
    expect(result[0].pickerCount).toBe(2);
    expect(result[0].pickers.map((p) => p.label).sort()).toEqual(['Ana', 'Bruno']);
  });

  it('marks upcoming band as next', () => {
    const upcoming = band('2', 'Slayer', 'T-Stage', '2026-07-30T21:00:00Z', '2026-07-30T23:00:00Z');
    const result = buildStageRadarSnapshot([upcoming], [], [], NOW);
    expect(result[0].status).toBe('next');
    expect(result[0].pickerCount).toBe(0);
  });

  it('emits done when all bands on a stage have ended', () => {
    const ended = band('3', 'Metallica', 'Campsite Circus Stage', '2026-07-30T17:00:00Z', '2026-07-30T19:00:00Z');
    const result = buildStageRadarSnapshot([ended], [pick('u1', '3')], [crew('u1', 'Ana')], NOW);
    expect(result).toEqual([
      expect.objectContaining({
        stage: 'Campsite Circus Stage',
        status: 'done',
        band: null,
        pickerCount: 0,
        pickers: [],
      }),
    ]);
  });

  it('always returns one row per distinct stage (live + next + done together)', () => {
    const bands = [
      band('1', 'Iron Maiden', 'Main Stage', '2026-07-30T19:00:00Z', '2026-07-30T21:00:00Z'),
      band('2', 'Slayer', 'T-Stage', '2026-07-30T21:00:00Z', '2026-07-30T23:00:00Z'),
      band('3', 'Old Act', 'Wera Tool Rebel Stage', '2026-07-30T17:00:00Z', '2026-07-30T19:00:00Z'),
    ];
    const result = buildStageRadarSnapshot(bands, [], [], NOW);
    expect(result.map((e) => e.status)).toEqual(['live', 'next', 'done']);
  });

  it('sorts live first, then next by start_time, then done by stage name', () => {
    const bands = [
      band('d2', 'Done B', 'Z Stage', '2026-07-30T10:00:00Z', '2026-07-30T11:00:00Z'),
      band('d1', 'Done A', 'A Stage', '2026-07-30T10:00:00Z', '2026-07-30T11:00:00Z'),
      band('n2', 'Later', 'M Stage', '2026-07-30T23:00:00Z', '2026-07-31T00:00:00Z'),
      band('n1', 'Sooner', 'B Stage', '2026-07-30T21:00:00Z', '2026-07-30T22:00:00Z'),
      band('l1', 'Live', 'C Stage', '2026-07-30T19:00:00Z', '2026-07-30T21:00:00Z'),
    ];
    const result = buildStageRadarSnapshot(bands, [], [], NOW);
    expect(result.map((e) => e.stage)).toEqual([
      'C Stage',
      'B Stage',
      'M Stage',
      'A Stage',
      'Z Stage',
    ]);
  });

  it('counts only crew roster members who picked the live/next band', () => {
    const live = band('1', 'Iron Maiden', 'Main Stage', '2026-07-30T19:00:00Z', '2026-07-30T21:00:00Z');
    const users = [crew('u1', 'Ana')];
    const picks = [pick('u1', '1'), pick('stranger', '1')];
    const result = buildStageRadarSnapshot([live], picks, users, NOW);
    expect(result[0].pickerCount).toBe(1);
    expect(result[0].pickers[0].userId).toBe('u1');
  });

  it('returns empty array when bands is empty', () => {
    expect(buildStageRadarSnapshot([], [], [], NOW)).toEqual([]);
  });

  it('applies live-band test override so that stage becomes live', () => {
    const target = band('t1', 'Test Band', 'Main Stage', '2026-08-01T12:00:00Z', '2026-08-01T13:00:00Z');
    const result = buildStageRadarSnapshot([target], [], [], NOW, { liveTestBandId: 't1' });
    expect(result[0].status).toBe('live');
    expect(result[0].band?.id).toBe('t1');
  });
});
```

- [ ] **Step 2: Run tests — expect FAIL**

Run: `rtk npm test -- src/__tests__/stageRadar.test.ts`

Expected: FAIL (module / export not found)

- [ ] **Step 3: Implement `src/services/stageRadar.ts`**

```ts
import type { Band, CrewUser, UserPick } from '../types';
import { applyLiveBandTestOverride } from './livePreview';

export type StageRadarStatus = 'live' | 'next' | 'done';

export type StageRadarPicker = {
  userId: string;
  label: string;
  avatar_url: string | null;
};

export type StageRadarEntry = {
  stage: string;
  status: StageRadarStatus;
  band: Band | null;
  pickers: StageRadarPicker[];
  pickerCount: number;
};

function pickerLabel(user: CrewUser): string {
  return user.display_name?.trim() || `Vira-lata ${user.id.slice(0, 4).toUpperCase()}`;
}

function resolveBandForStage(stageBands: Band[], nowMs: number): { status: StageRadarStatus; band: Band | null } {
  const sorted = stageBands.slice().sort((a, b) => a.start_time.localeCompare(b.start_time));
  const currentCandidates = sorted.filter(
    (b) =>
      new Date(b.start_time).getTime() <= nowMs &&
      nowMs < new Date(b.end_time).getTime(),
  );
  const current = currentCandidates.sort((a, b) => b.start_time.localeCompare(a.start_time))[0];
  if (current) return { status: 'live', band: current };

  const next = sorted.find((b) => new Date(b.start_time).getTime() > nowMs);
  if (next) return { status: 'next', band: next };

  return { status: 'done', band: null };
}

function pickersForBand(band: Band | null, picks: UserPick[], crewUsers: CrewUser[]): StageRadarPicker[] {
  if (!band) return [];
  const ids = new Set(picks.filter((p) => p.band_id === band.id).map((p) => p.user_id));
  return crewUsers
    .filter((u) => ids.has(u.id))
    .map((u) => ({
      userId: u.id,
      label: pickerLabel(u),
      avatar_url: u.avatar_url,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

const STATUS_RANK: Record<StageRadarStatus, number> = { live: 0, next: 1, done: 2 };

export function buildStageRadarSnapshot(
  bands: Band[],
  picks: UserPick[],
  crewUsers: CrewUser[],
  now: Date,
  options?: { liveTestBandId?: string | null },
): StageRadarEntry[] {
  if (bands.length === 0) return [];

  const effective = applyLiveBandTestOverride(bands, options?.liveTestBandId, now);
  const nowMs = now.getTime();
  const stages = [...new Set(effective.map((b) => b.stage))];

  const entries: StageRadarEntry[] = stages.map((stage) => {
    const stageBands = effective.filter((b) => b.stage === stage);
    const { status, band } = resolveBandForStage(stageBands, nowMs);
    const pickers = pickersForBand(band, picks, crewUsers);
    return {
      stage,
      status,
      band,
      pickers,
      pickerCount: pickers.length,
    };
  });

  return entries.sort((a, b) => {
    const rank = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (rank !== 0) return rank;
    if (a.status === 'next' && b.status === 'next') {
      const aStart = a.band?.start_time ?? '';
      const bStart = b.band?.start_time ?? '';
      if (aStart !== bStart) return aStart.localeCompare(bStart);
    }
    return a.stage.localeCompare(b.stage);
  });
}
```

- [ ] **Step 4: Run tests — expect PASS**

Run: `rtk npm test -- src/__tests__/stageRadar.test.ts`

Expected: PASS (all tests green)

- [ ] **Step 5: Commit**

```bash
rtk git add src/services/stageRadar.ts src/__tests__/stageRadar.test.ts
rtk git commit -m "$(cat <<'EOF'
feat(now): add stage radar snapshot helper

EOF
)"
```

---

### Task 2: i18n namespace `StageRadar`

**Files:**
- Create: `src/i18n/StageRadar_en.json`, `StageRadar_br.json`, `StageRadar_es.json`, `StageRadar_de.json`
- Modify: `src/lib/i18n.ts`

- [ ] **Step 1: Add locale files**

`src/i18n/StageRadar_en.json`:

```json
{
  "sectionTitle": "Stages · now",
  "live": "LIVE",
  "next": "NEXT",
  "done": "DONE",
  "going": "{count} going",
  "doneEmpty": "No more sets today",
  "startsAt": "starts {time}",
  "nextFoot": "Next · {time}",
  "timeRange": "{start} – {end}",
  "sheetGoing": "Going ({count})",
  "you": "you",
  "close": "Close",
  "rowAriaLive": "Live at {stage}: {band}, {count} going",
  "rowAriaNext": "Next at {stage}: {band} at {time}, {count} going",
  "rowAriaDone": "{stage}: no more sets today"
}
```

`src/i18n/StageRadar_br.json`:

```json
{
  "sectionTitle": "Palcos · agora",
  "live": "AO VIVO",
  "next": "PRÓXIMO",
  "done": "FIM",
  "going": "{count} indo",
  "doneEmpty": "Sem mais sets hoje",
  "startsAt": "começa às {time}",
  "nextFoot": "Próx. · {time}",
  "timeRange": "{start} – {end}",
  "sheetGoing": "Indo ({count})",
  "you": "você",
  "close": "Fechar",
  "rowAriaLive": "Ao vivo em {stage}: {band}, {count} indo",
  "rowAriaNext": "Próximo em {stage}: {band} às {time}, {count} indo",
  "rowAriaDone": "{stage}: sem mais sets hoje"
}
```

`src/i18n/StageRadar_es.json`:

```json
{
  "sectionTitle": "Escenarios · ahora",
  "live": "EN VIVO",
  "next": "PRÓXIMO",
  "done": "FIN",
  "going": "{count} van",
  "doneEmpty": "No hay más sets hoy",
  "startsAt": "empieza a las {time}",
  "nextFoot": "Próx. · {time}",
  "timeRange": "{start} – {end}",
  "sheetGoing": "Van ({count})",
  "you": "tú",
  "close": "Cerrar",
  "rowAriaLive": "En vivo en {stage}: {band}, {count} van",
  "rowAriaNext": "Próximo en {stage}: {band} a las {time}, {count} van",
  "rowAriaDone": "{stage}: no hay más sets hoy"
}
```

`src/i18n/StageRadar_de.json`:

```json
{
  "sectionTitle": "Bühnen · jetzt",
  "live": "LIVE",
  "next": "ALS NÄCHSTES",
  "done": "ENDE",
  "going": "{count} gehen",
  "doneEmpty": "Keine weiteren Sets heute",
  "startsAt": "startet {time}",
  "nextFoot": "Als Nächstes · {time}",
  "timeRange": "{start} – {end}",
  "sheetGoing": "Gehen ({count})",
  "you": "du",
  "close": "Schließen",
  "rowAriaLive": "Live auf {stage}: {band}, {count} gehen",
  "rowAriaNext": "Als Nächstes auf {stage}: {band} um {time}, {count} gehen",
  "rowAriaDone": "{stage}: keine weiteren Sets heute"
}
```

- [ ] **Step 2: Register in `src/lib/i18n.ts`**

Add imports next to the other StageScheduleSheet imports:

```ts
import stageRadarBr from '../i18n/StageRadar_br.json';
import stageRadarDe from '../i18n/StageRadar_de.json';
import stageRadarEn from '../i18n/StageRadar_en.json';
import stageRadarEs from '../i18n/StageRadar_es.json';
```

Add `'StageRadar'` to the `TranslationFile` union.

In each language map object, add:

```ts
StageRadar: stageRadarBr, // or En / Es / De matching the language block
```

- [ ] **Step 3: Typecheck / smoke**

Run: `rtk npx tsc --noEmit`

Expected: no errors from new JSON imports / union

- [ ] **Step 4: Commit**

```bash
rtk git add src/i18n/StageRadar_*.json src/lib/i18n.ts
rtk git commit -m "$(cat <<'EOF'
feat(i18n): add StageRadar locale strings

EOF
)"
```

---

### Task 3: `StageRadarSection` UI (TDD)

**Files:**
- Create: `src/components/now/StageRadarSection.tsx`
- Create: `src/components/now/StageRadarSection.module.css`
- Create: `src/__tests__/StageRadarSection.test.tsx`

- [ ] **Step 1: Write failing component tests**

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import StageRadarSection from '../components/now/StageRadarSection';
import type { StageRadarEntry } from '../services/stageRadar';
import type { Band } from '../types';

vi.mock('../lib/i18n', () => ({
  useI18n: () => ({
    t: (key: string, vars?: Record<string, string | number>) => {
      if (key === 'going') return `${vars?.count} going`;
      if (key === 'startsAt') return `starts ${vars?.time}`;
      if (key === 'timeRange') return `${vars?.start} – ${vars?.end}`;
      const map: Record<string, string> = {
        sectionTitle: 'Stages · now',
        live: 'LIVE',
        next: 'NEXT',
        done: 'DONE',
        doneEmpty: 'No more sets today',
        rowAriaLive: 'live-aria',
        rowAriaNext: 'next-aria',
        rowAriaDone: 'done-aria',
      };
      return map[key] ?? key;
    },
  }),
}));

vi.mock('../services/stageColors', () => ({
  stageColor: () => '#9b2c2c',
}));

vi.mock('../services/bandTime', () => ({
  formatTime: (iso: string) => iso.slice(11, 16),
}));

const liveBand: Band = {
  id: '1',
  festival_id: 'sb',
  slot_id: '1',
  name: 'Powerwolf',
  stage: 'Main Stage',
  start_time: '2026-07-30T14:00:00Z',
  end_time: '2026-07-30T15:10:00Z',
  image_url: null,
  genre: null,
  category: null,
};

const entries: StageRadarEntry[] = [
  {
    stage: 'Main Stage',
    status: 'live',
    band: liveBand,
    pickers: [{ userId: 'u1', label: 'Ana', avatar_url: null }],
    pickerCount: 1,
  },
  {
    stage: 'Campsite Circus Stage',
    status: 'done',
    band: null,
    pickers: [],
    pickerCount: 0,
  },
];

describe('StageRadarSection', () => {
  it('renders section title, going count, and done empty copy', () => {
    render(<StageRadarSection entries={entries} onSelect={vi.fn()} />);
    expect(screen.getByText('Stages · now')).toBeInTheDocument();
    expect(screen.getByText('Powerwolf')).toBeInTheDocument();
    expect(screen.getByText('1 going')).toBeInTheDocument();
    expect(screen.getByText('No more sets today')).toBeInTheDocument();
  });

  it('calls onSelect for live rows and not for done rows', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<StageRadarSection entries={entries} onSelect={onSelect} />);
    await user.click(screen.getByRole('button', { name: 'live-aria' }));
    expect(onSelect).toHaveBeenCalledWith(entries[0]);
    expect(screen.queryByRole('button', { name: 'done-aria' })).toBeNull();
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

Run: `rtk npm test -- src/__tests__/StageRadarSection.test.tsx`

Expected: FAIL (component missing)

- [ ] **Step 3: Implement section + CSS**

**Visual lock:** Variant **B** only — 2-column tile grid, §14 LIVE ribbon / NEXT opacity. See Visual design checklist above.

`src/components/now/StageRadarSection.tsx`:

```tsx
import { useI18n } from '../../lib/i18n';
import { formatTime } from '../../services/bandTime';
import { stageColor } from '../../services/stageColors';
import type { StageRadarEntry } from '../../services/stageRadar';
import styles from './StageRadarSection.module.css';

type Props = {
  entries: StageRadarEntry[];
  onSelect: (entry: StageRadarEntry) => void;
};

/** Stages where ribbon text should be dark (reuse StageScheduleSheet set if shared). */
const DARK_RIBBON_TEXT = new Set(['Harder', 'Wackinger', 'Welcome to the Jungle']);

export default function StageRadarSection({ entries, onSelect }: Props) {
  const { t } = useI18n('StageRadar');

  if (entries.length === 0) return null;

  return (
    <section className={styles.section} aria-label={t('sectionTitle')}>
      <h2 className={styles.title}>{t('sectionTitle')}</h2>
      <ul className={styles.grid}>
        {entries.map((entry) => {
          const color = stageColor(entry.stage);
          const isDone = entry.status === 'done';
          const isLive = entry.status === 'live';
          const ribbonText = DARK_RIBBON_TEXT.has(entry.stage) ? '#111' : '#fff';

          const footTime =
            isLive && entry.band
              ? t('timeRange', {
                  start: formatTime(entry.band.start_time),
                  end: formatTime(entry.band.end_time),
                })
              : entry.status === 'next' && entry.band
                ? t('nextFoot', { time: formatTime(entry.band.start_time) })
                : null;

          const aria =
            isLive && entry.band
              ? t('rowAriaLive', {
                  stage: entry.stage,
                  band: entry.band.name,
                  count: entry.pickerCount,
                })
              : entry.status === 'next' && entry.band
                ? t('rowAriaNext', {
                    stage: entry.stage,
                    band: entry.band.name,
                    time: formatTime(entry.band.start_time),
                    count: entry.pickerCount,
                  })
                : t('rowAriaDone', { stage: entry.stage });

          const inner = (
            <>
              <div className={styles.bar} />
              {isLive && (
                <div className={styles.ribbonWrap} aria-hidden="true">
                  <div className={styles.ribbon}>{t('live')}</div>
                </div>
              )}
              <div className={styles.inner}>
                <div className={styles.stageName}>{entry.stage}</div>
                {entry.band ? (
                  <div className={styles.bandName}>{entry.band.name}</div>
                ) : (
                  <div className={styles.doneEmpty}>{t('doneEmpty')}</div>
                )}
                <div className={styles.footer}>
                  {footTime && <span>{footTime}</span>}
                  {!isDone && <span>{t('going', { count: entry.pickerCount })}</span>}
                </div>
              </div>
            </>
          );

          const tileClass = [
            styles.tile,
            isLive ? styles.tileLive : '',
            entry.status === 'next' ? styles.tileNext : '',
            isDone ? styles.tileDone : '',
          ]
            .filter(Boolean)
            .join(' ');

          const style = {
            '--tile-color': color,
            '--ribbon-text': ribbonText,
          } as React.CSSProperties;

          return (
            <li key={entry.stage} className={styles.item}>
              {isDone ? (
                <div className={tileClass} style={style} aria-label={aria}>
                  {inner}
                </div>
              ) : (
                <button
                  type="button"
                  className={tileClass}
                  style={style}
                  aria-label={aria}
                  onClick={() => onSelect(entry)}
                >
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
```

`src/components/now/StageRadarSection.module.css` — **Variant B checklist**:

```css
/* Variant B — §14 Stage Schedule Sheet grammar, inline on /now */
.section { margin-top: var(--s-4); }

.title {
  margin: 0 0 var(--s-2);
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--text-muted);
  font-weight: 500;
}

.grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s-2);
}

.item { margin: 0; min-width: 0; }

.tile {
  position: relative;
  width: 100%;
  min-height: 118px;
  display: flex;
  flex-direction: column;
  text-align: left;
  border: 1px solid color-mix(in srgb, var(--tile-color) 25%, var(--border));
  border-radius: var(--r-2);
  background: var(--bg-surface);
  overflow: hidden;
  padding: 0;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.tileNext { opacity: 0.72; }
.tileDone { opacity: 0.45; cursor: default; }

.bar {
  height: 4px;
  flex-shrink: 0;
  background: var(--tile-color);
}
.tileNext .bar { opacity: 0.3; }
.tileDone .bar { opacity: 0.2; }

.ribbonWrap {
  position: absolute;
  top: 0;
  right: 0;
  width: 56px;
  height: 56px;
  overflow: hidden;
  pointer-events: none;
}

.ribbon {
  position: absolute;
  top: 12px;
  right: -16px;
  width: 72px;
  transform: rotate(45deg);
  background: var(--tile-color);
  color: var(--ribbon-text, #fff);
  font-family: var(--font-mono);
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-align: center;
  padding: 2px 0;
}

.inner {
  padding: 10px 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.stageName {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.bandName {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 15px;
  text-transform: uppercase;
  line-height: 1.05;
}

.doneEmpty {
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 500;
  color: var(--text-muted);
  text-transform: none;
}

.footer {
  margin-top: auto;
  display: flex;
  justify-content: space-between;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-muted);
}
```

Also update the Task 3 test mock to include `nextFoot` if needed (live/done cases in the written test are enough).

- [ ] **Step 4: Run — expect PASS**

Run: `rtk npm test -- src/__tests__/StageRadarSection.test.tsx`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
rtk git add src/components/now/StageRadarSection.tsx src/components/now/StageRadarSection.module.css src/__tests__/StageRadarSection.test.tsx
rtk git commit -m "$(cat <<'EOF'
feat(now): add StageRadarSection tile grid (variant B)

EOF
)"
```

---

### Task 4: `StageRadarSheet` UI (TDD)

**Files:**
- Create: `src/components/now/StageRadarSheet.tsx`
- Create: `src/components/now/StageRadarSheet.module.css`
- Create: `src/__tests__/StageRadarSheet.test.tsx`

- [ ] **Step 1: Write failing tests**

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import StageRadarSheet from '../components/now/StageRadarSheet';
import type { StageRadarEntry } from '../services/stageRadar';
import type { Band } from '../types';

vi.mock('../lib/i18n', () => ({
  useI18n: () => ({
    t: (key: string, vars?: Record<string, string | number>) => {
      if (key === 'sheetGoing') return `Going (${vars?.count})`;
      if (key === 'timeRange') return `${vars?.start} – ${vars?.end}`;
      const map: Record<string, string> = {
        live: 'LIVE',
        next: 'NEXT',
        you: 'you',
        close: 'Close',
      };
      return map[key] ?? key;
    },
  }),
}));

vi.mock('../services/stageColors', () => ({ stageColor: () => '#9b2c2c' }));
vi.mock('../services/bandTime', () => ({
  formatTime: (iso: string) => iso.slice(11, 16),
}));

const band: Band = {
  id: '1',
  festival_id: 'sb',
  slot_id: '1',
  name: 'Powerwolf',
  stage: 'Main Stage',
  start_time: '2026-07-30T14:00:00Z',
  end_time: '2026-07-30T15:10:00Z',
  image_url: null,
  genre: null,
  category: null,
};

const entry: StageRadarEntry = {
  stage: 'Main Stage',
  status: 'live',
  band,
  pickers: [
    { userId: 'me', label: 'Bruno', avatar_url: null },
    { userId: 'u2', label: 'Ana', avatar_url: null },
  ],
  pickerCount: 2,
};

describe('StageRadarSheet', () => {
  it('lists pickers and marks current user', () => {
    render(<StageRadarSheet entry={entry} userId="me" onClose={vi.fn()} />);
    expect(screen.getByText('Powerwolf')).toBeInTheDocument();
    expect(screen.getByText('Going (2)')).toBeInTheDocument();
    expect(screen.getByText('Bruno')).toBeInTheDocument();
    expect(screen.getByText('you')).toBeInTheDocument();
    expect(screen.getByText('Ana')).toBeInTheDocument();
  });

  it('calls onClose from close control', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<StageRadarSheet entry={entry} userId="me" onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

Run: `rtk npm test -- src/__tests__/StageRadarSheet.test.tsx`

Expected: FAIL

- [ ] **Step 3: Implement sheet**

Mirror `LiveCardSheet` / `StageScheduleSheet` backdrop + dialog pattern. `StageRadarSheet.tsx`:

```tsx
import { useI18n } from '../../lib/i18n';
import { formatTime } from '../../services/bandTime';
import { stageColor } from '../../services/stageColors';
import type { StageRadarEntry } from '../../services/stageRadar';
import styles from './StageRadarSheet.module.css';

type Props = {
  entry: StageRadarEntry;
  userId: string | null;
  onClose: () => void;
};

export default function StageRadarSheet({ entry, userId, onClose }: Props) {
  const { t } = useI18n('StageRadar');
  const band = entry.band;
  if (!band) return null;

  const accent = stageColor(entry.stage);
  const statusLabel = entry.status === 'live' ? t('live') : t('next');
  const timeLabel =
    entry.status === 'live'
      ? t('timeRange', {
          start: formatTime(band.start_time),
          end: formatTime(band.end_time),
        })
      : t('startsAt', { time: formatTime(band.start_time) });

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={band.name}
        style={{ '--sheet-accent': accent } as React.CSSProperties}
      >
        <div className={styles.handleRow}>
          <div className={styles.handle} />
        </div>
        <div className={styles.header}>
          <div>
            <div className={styles.kicker}>
              {statusLabel} · {entry.stage}
            </div>
            <div className={styles.title}>{band.name}</div>
            <div className={styles.subtitle}>{timeLabel}</div>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label={t('close')}>
            ×
          </button>
        </div>
        <div className={styles.body}>
          <div className={styles.goingLabel}>{t('sheetGoing', { count: entry.pickerCount })}</div>
          <ul className={styles.pickerList}>
            {entry.pickers.map((p) => {
              const isYou = p.userId === userId;
              return (
                <li key={p.userId} className={styles.pickerRow}>
                  <span className={styles.pickerName}>
                    {p.label}
                    {isYou && <span className={styles.youTag}>{t('you')}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </>
  );
}
```

CSS (`StageRadarSheet.module.css`): reuse the visual grammar from `StageScheduleSheet.module.css` / `LiveCardSheet.module.css` (backdrop, sheet, handle, header, close). Keep picker rows simple (name + you tag; no avatars required in v1).

- [ ] **Step 4: Run — expect PASS**

Run: `rtk npm test -- src/__tests__/StageRadarSheet.test.tsx`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
rtk git add src/components/now/StageRadarSheet.tsx src/components/now/StageRadarSheet.module.css src/__tests__/StageRadarSheet.test.tsx
rtk git commit -m "$(cat <<'EOF'
feat(now): add StageRadarSheet picker detail

EOF
)"
```

---

### Task 5: Wire into `RightNowPage`

**Files:**
- Modify: `src/pages/RightNowPage.tsx`

- [ ] **Step 1: Add imports, state, snapshot, gate**

In `RightNowPage.tsx`:

1. Import `StageRadarSection`, `StageRadarSheet`, `buildStageRadarSnapshot`, `StageRadarEntry`, and ensure `canShowPresence` is already imported.
2. Destructure `picks` from `useNowData()` (already returned; page must pull it).
3. Add state: `const [activeRadarEntry, setActiveRadarEntry] = useState<StageRadarEntry | null>(null);`
4. Compute:

```tsx
const showStageRadar = !showPresence;
const liveTestBandId = liveTestBand?.id ?? null;

const radarEntries = useMemo(() => {
  if (!showStageRadar || loading || bands.length === 0) return [];
  return buildStageRadarSnapshot(bands, picks, crewUsers, now, { liveTestBandId });
}, [showStageRadar, loading, bands, picks, crewUsers, now, liveTestBandId]);
```

Note: `liveTestBand` is already available from `useNowData`. Prefer `resolveLiveTestBandId(liveBandTestConfig)` if that stays more accurate when config is enabled but band missing — either is fine if tests pass; match crew plan override source already used on the page (`liveTestBand`).

5. After `<CrewGroupsSection ... />`, still inside the non-loading fragment:

```tsx
{showStageRadar && radarEntries.length > 0 && (
  <StageRadarSection
    entries={radarEntries}
    onSelect={setActiveRadarEntry}
  />
)}
```

6. Next to the other sheets at the bottom of the page:

```tsx
{activeRadarEntry && (
  <StageRadarSheet
    entry={activeRadarEntry}
    userId={userId}
    onClose={() => setActiveRadarEntry(null)}
  />
)}
```

Placement must remain **below** `CrewGroupsSection` (camping/lost slot), not above badges/upcoming.

- [ ] **Step 2: Build**

Run: `rtk npm run build`

Expected: success

- [ ] **Step 3: Run focused + related tests**

Run: `rtk npm test -- src/__tests__/stageRadar.test.ts src/__tests__/StageRadarSection.test.tsx src/__tests__/StageRadarSheet.test.tsx`

Expected: PASS

- [ ] **Step 4: Commit**

```bash
rtk git add src/pages/RightNowPage.tsx
rtk git commit -m "$(cat <<'EOF'
feat(now): mount Stage Radar when presence features are off

EOF
)"
```

---

### Task 6: Docs — wiki, changelog, DS, PHASES

**Files:**
- Modify: `docs/ai-wiki/flows/live-now.md`
- Modify: `docs/ai-wiki/changelog.md`
- Modify: `public/vira-lata-ds.html` (`#ds-manifest` + new section)
- Modify: `PHASES.md` (Phase 48 stub or mark complete when shipping)
- Modify: `docs/superpowers/specs/2026-08-12-stage-radar-design.md` status → Implemented (local only)

- [ ] **Step 1: Wiki `live-now.md`**

Add a short subsection under the `/now` layout / crew groups discussion:

- Stage Radar mounts when `!canShowPresence(festival)`.
- Data: `buildStageRadarSnapshot` from IDB bands + picks + crewUsers.
- UI: `StageRadarSection` under `CrewGroupsSection`; `StageRadarSheet` on row tap.
- Relevant files table rows for the new service/components.

- [ ] **Step 2: Changelog**

Append under `## 2026-08-12` (or today’s date if different):

```markdown
### Added
- Stage Radar on `/now` for presence-off festivals (Summer Breeze): per-stage live/next/done rows with pick-based “N going” and picker detail sheet.
```

- [ ] **Step 3: Design system**

In `public/vira-lata-ds.html`:
1. Add manifest section + component entries for `StageRadarSection` / `StageRadarSheet`.
2. Add a compact section documenting props, gate (`!canShowPresence`), count-only rows, done non-interactive, sheet picker list.
3. Keep existing section numbers stable; append a new section at the end of the numbered list per DS rules.

- [ ] **Step 4: PHASES.md**

Replace “No active phased work” with Phase 48 acceptance mirroring the spec acceptance criteria, **or** if implementing as the phase itself, leave PHASES as the active phase until close-out. Prefer:

```markdown
## Phase 48 — Stage Radar (presence-off `/now`)

Acceptance: presence-off festivals show Stage Radar under crew band groups; Wacken unchanged; offline OK; sheet lists pickers; no new backend.
```

- [ ] **Step 5: Commit docs (shippable only — not `docs/superpowers/`)**

```bash
rtk git add docs/ai-wiki/flows/live-now.md docs/ai-wiki/changelog.md public/vira-lata-ds.html PHASES.md
rtk git commit -m "$(cat <<'EOF'
docs: Stage Radar wiki, DS, and Phase 48

EOF
)"
```

---

### Task 7: Manual verification checklist

- [ ] **Step 1: Summer Breeze Active Festival**

1. Log in, set Active Festival to Summer Breeze.
2. Open `/now`.
3. Confirm: no camping/lost/presence toggle (as today).
4. Confirm: Stage Radar appears **below** crew band cards (or below empty crew section).
5. Confirm: one row per SB stage; live/next/done look right for current clock (or godlike time override).
6. Tap a live/next row → sheet lists expected pickers; “you” when self picked.
7. Done row not tappable.

- [ ] **Step 2: Wacken regression**

1. Switch Active Festival to Wacken.
2. Confirm: Stage Radar **gone**.
3. Confirm: camping/lost/presence behavior unchanged.

- [ ] **Step 3: Offline**

1. DevTools → Offline.
2. Refresh `/now` (with cache warm).
3. Confirm radar still renders from IDB.

- [ ] **Step 4: Final test suite**

Run: `rtk npm test`

Expected: all green before merge/close.

---

## Spec coverage self-review

| Spec requirement | Task |
|------------------|------|
| DS-aligned UI lock (huashu prototypes) | Task 0 **DONE → B** → Tasks 3–4 CSS |
| Below crew band groups | Task 5 |
| Gate `!canShowPresence` | Task 5 |
| Pick-based counts + self | Task 1 |
| All stages live/next/done | Task 1 |
| Count-only rows | Task 3 |
| Tap → sheet with names | Task 4–5 |
| Done not tappable | Task 3 |
| No backend / no CrewLiveGroup hack | File map + Tasks 1–5 |
| Live-test override | Task 1 (`applyLiveBandTestOverride`) |
| Hide when no bands / loading | Task 5 (`radarEntries` empty) |
| i18n 4 locales | Task 2 |
| Wiki + DS + changelog | Task 6 |
| Manual Wacken / offline | Task 7 |
| Stages chip unchanged | No task changes it (explicit non-touch) |

**Placeholders:** none intentional.  
**Type names:** `StageRadarEntry` / `StageRadarStatus` / `StageRadarPicker` / `buildStageRadarSnapshot` consistent across tasks.
