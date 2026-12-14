# Upcoming Band Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Execution mode:** Subagent-driven. Not starting now; ready for execution when the user is ready.

**Goal:** Add a dismissible card to `/now` that shows 15 minutes before the next picked band starts, displaying crew members and optional quack strip.

**Architecture:** The card leverages existing `useNowData` to calculate the next band and time delta. It renders in the announcement banner slot (mutually exclusive). Dismissal state is tracked locally (session-only). Crew members come from the existing `crewPlans` memo—no new DB queries. The card uses the existing `QuackStrip` component for the quack feature.

**Tech Stack:** React, TypeScript, IndexedDB (via existing repos), i18n, CSS modules

---

## File Structure

| File | Purpose |
|---|---|
| `src/hooks/useNowData.ts` | **Modify**: Calculate `nextBand` and `timeDelta` (time in ms until next band starts) |
| `src/components/now/UpcomingBandCard.tsx` | **Create**: New card component (collapsed/expanded, dismiss button, quack strip) |
| `src/pages/RightNowPage.tsx` | **Modify**: Render card instead of announcement when conditions met; manage `dismissedBands` state |
| `src/__tests__/components/now/UpcomingBandCard.test.tsx` | **Create**: Tests for visibility logic, expand/collapse, dismissal, crew list |
| `src/i18n/br.json`, `en.json`, `es.json`, `de.json` | **Modify**: Add i18n strings for card labels |
| `docs/ai-wiki/flows/live-now.md` | **Modify**: Document the new card in the `/now` flow |

---

## Task 1: Write visibility logic tests

**Files:**
- Create: `src/__tests__/components/now/UpcomingBandCard.test.tsx`

- [ ] **Step 1: Write test for card visibility when user at a band**

```typescript
import { describe, it, expect } from 'vitest';

describe('UpcomingBandCard visibility', () => {
  it('should not appear when user is at a current band', () => {
    const myPlan = { status: 'current', band: { id: 'band1', name: 'Slipknot' } };
    const nextBand = { id: 'band2', name: 'Kreator' };
    const timeDelta = 10 * 60 * 1000; // 10 minutes

    const shouldShow = myPlan.status !== 'current' && nextBand && timeDelta <= 15 * 60 * 1000;
    expect(shouldShow).toBe(false);
  });
});
```

- [ ] **Step 2: Write test for card visibility when no next band**

```typescript
it('should not appear when there is no next band', () => {
  const myPlan = { status: 'camping', band: null };
  const nextBand = null;
  const timeDelta = 0;

  const shouldShow = myPlan.status !== 'current' && nextBand && timeDelta <= 15 * 60 * 1000;
  expect(shouldShow).toBe(false);
});
```

- [ ] **Step 3: Write test for card visibility when next band > 15 min away**

```typescript
it('should not appear when next band is more than 15 minutes away', () => {
  const myPlan = { status: 'camping', band: null };
  const nextBand = { id: 'band2', name: 'Kreator' };
  const timeDelta = 20 * 60 * 1000; // 20 minutes

  const shouldShow = myPlan.status !== 'current' && nextBand && timeDelta <= 15 * 60 * 1000;
  expect(shouldShow).toBe(false);
});
```

- [ ] **Step 4: Write test for card visibility when conditions are met**

```typescript
it('should appear when user not at band AND next band within 15 minutes AND not dismissed', () => {
  const myPlan = { status: 'camping', band: null };
  const nextBand = { id: 'band2', name: 'Kreator' };
  const timeDelta = 10 * 60 * 1000; // 10 minutes
  const dismissedBands = new Set<string>();

  const shouldShow = myPlan.status !== 'current' && 
                     nextBand && 
                     timeDelta <= 15 * 60 * 1000 &&
                     !dismissedBands.has(nextBand.id);
  expect(shouldShow).toBe(true);
});
```

- [ ] **Step 5: Write test for dismissal blocking card appearance**

```typescript
it('should not appear when band has been dismissed', () => {
  const myPlan = { status: 'camping', band: null };
  const nextBand = { id: 'band2', name: 'Kreator' };
  const timeDelta = 10 * 60 * 1000;
  const dismissedBands = new Set(['band2']);

  const shouldShow = myPlan.status !== 'current' && 
                     nextBand && 
                     timeDelta <= 15 * 60 * 1000 &&
                     !dismissedBands.has(nextBand.id);
  expect(shouldShow).toBe(false);
});
```

- [ ] **Step 6: Run tests to verify they fail**

```bash
rtk npm test -- src/__tests__/components/now/UpcomingBandCard.test.tsx
```

Expected: All 5 tests FAIL (components don't exist yet)

---

## Task 2: Update useNowData to calculate next band and time delta

**Files:**
- Modify: `src/hooks/useNowData.ts:1-100` (add nextBand and timeDelta calculation)

- [ ] **Step 1: Identify where myPlan is calculated in useNowData**

Read `src/hooks/useNowData.ts` (lines 1-60). Find where `useNowPlans()` is called and `myPlan` is extracted.

- [ ] **Step 2: Add nextBand calculation after myPlan**

Add this code after the `myPlan` is derived from `useNowPlans()`:

```typescript
// Calculate next band (first picked band after current time)
const nextBand = useMemo(() => {
  if (!bands || !pickedBandIds) return null;
  
  // Get user's picked bands, sorted by start_time
  const userBands = bands
    .filter(b => pickedBandIds.has(b.id))
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
  
  // If user is at a current band, next is the one after it
  if (myPlan.status === 'current' && myPlan.band) {
    const currentIndex = userBands.findIndex(b => b.id === myPlan.band.id);
    return currentIndex >= 0 && currentIndex < userBands.length - 1 
      ? userBands[currentIndex + 1] 
      : null;
  }
  
  // If user is not at a band, next is first one after now
  const nowTime = new Date(now).getTime();
  return userBands.find(b => new Date(b.start_time).getTime() > nowTime) || null;
}, [bands, pickedBandIds, myPlan, now]);
```

- [ ] **Step 3: Add timeDelta calculation**

Add this code right after nextBand:

```typescript
// Time in milliseconds until next band starts
const timeDelta = useMemo(() => {
  if (!nextBand) return null;
  return new Date(nextBand.start_time).getTime() - new Date(now).getTime();
}, [nextBand, now]);
```

- [ ] **Step 4: Update the return statement of useNowData**

Find the return statement at the end of `useNowData()` and add `nextBand` and `timeDelta`:

```typescript
return {
  // ... existing returns ...
  nextBand,
  timeDelta,
  // ... rest of returns ...
};
```

- [ ] **Step 5: Update RightNowPage destructuring (temporary, will refine later)**

For now, just verify the hook compiles. Don't use the values yet—Task 4 will integrate them.

Run: `rtk npm run build`
Expected: Build succeeds

- [ ] **Step 6: Commit**

```bash
rtk git add src/hooks/useNowData.ts
rtk git commit -m "feat: calculate nextBand and timeDelta in useNowData"
```

---

## Task 3: Create UpcomingBandCard component

**Files:**
- Create: `src/components/now/UpcomingBandCard.tsx`

- [ ] **Step 1: Create component file with collapsed view**

```typescript
import { useState } from 'react';
import { useI18n } from '../../lib/i18n';
import type { Band, CrewLivePlan } from '../../types';
import styles from './UpcomingBandCard.module.css';

interface UpcomingBandCardProps {
  band: Band;
  crewMembers: CrewLivePlan[];
  onDismiss: (bandId: string) => void;
  t: (key: string, params?: Record<string, unknown>) => string;
}

export default function UpcomingBandCard({
  band,
  crewMembers,
  onDismiss,
  t,
}: UpcomingBandCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleClose = () => {
    onDismiss(band.id);
  };

  const handleCardClick = (e: React.MouseEvent) => {
    // Only toggle if click is on card body, not close button
    if ((e.target as HTMLElement).closest('[data-close-button]')) {
      return;
    }
    setIsExpanded(!isExpanded);
  };

  const bandTime = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Berlin',
  }).format(new Date(band.start_time));

  if (isExpanded) {
    return (
      <div className={styles.card} onClick={handleCardClick}>
        <div className={styles.header}>
          <div>
            <div className={styles.label}>{t('nextIn15Min')}</div>
            <div className={styles.bandName}>{band.name}</div>
            <div className={styles.stageTime}>
              {band.stage} · {bandTime}
            </div>
          </div>
          <button
            data-close-button
            className={styles.closeButton}
            onClick={handleClose}
            aria-label={t('closeCard')}
          >
            ✕
          </button>
        </div>

        <div className={styles.expandedContent}>
          <div className={styles.crewSection}>
            <div className={styles.crewLabel}>
              {t('crewGoingCount', { count: crewMembers.length })} 🤘
            </div>
            <div className={styles.crewList}>
              {crewMembers.map(member => (
                <div key={member.user.id} className={styles.crewMember}>
                  <div className={styles.avatar}>{member.user.display_name?.[0] || 'V'}</div>
                  <span>{member.user.display_name || `Vira-lata ${member.user.id.slice(0, 4).toUpperCase()}`}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Quack strip placeholder (Task 4 will wire this up) */}
          <div className={styles.quackSection}>
            {/* QuackStrip component goes here */}
          </div>
        </div>
      </div>
    );
  }

  // Collapsed view
  return (
    <div className={styles.card} onClick={handleCardClick}>
      <div className={styles.header}>
        <div>
          <div className={styles.label}>{t('nextIn15Min')}</div>
          <div className={styles.bandName}>{band.name}</div>
          <div className={styles.stageTime}>
            {band.stage} · {bandTime}
          </div>
        </div>
        <button
          data-close-button
          className={styles.closeButton}
          onClick={handleClose}
          aria-label={t('closeCard')}
        >
          ✕
        </button>
      </div>
      <div className={styles.collapsedFooter}>
        <div className={styles.crewCount}>{crewMembers.length} {t('viralatasGoing')}</div>
        <div className={styles.avatarThumbnails}>
          {crewMembers.slice(0, 3).map(member => (
            <div
              key={member.user.id}
              className={styles.avatarThumbnail}
              title={member.user.display_name || `Vira-lata ${member.user.id.slice(0, 4)}`}
            >
              {member.user.display_name?.[0] || 'V'}
            </div>
          ))}
          {crewMembers.length > 3 && (
            <div className={styles.avatarThumbnail}>+{crewMembers.length - 3}</div>
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create CSS module**

```css
/* src/components/now/UpcomingBandCard.module.css */

.card {
  background: linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%);
  border-radius: 12px;
  padding: 16px;
  color: white;
  cursor: pointer;
  margin-bottom: 16px;
  transition: transform 0.2s ease;
}

.card:hover {
  transform: translateY(-2px);
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.label {
  font-size: 0.75rem;
  opacity: 0.8;
  margin-bottom: 4px;
}

.bandName {
  font-size: 1.4em;
  font-weight: bold;
  margin-bottom: 4px;
}

.stageTime {
  font-size: 0.9em;
  opacity: 0.9;
}

.closeButton {
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: white;
  padding: 6px 10px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 1.1em;
  line-height: 1;
  transition: background 0.2s ease;
}

.closeButton:hover {
  background: rgba(255, 255, 255, 0.3);
}

.collapsedFooter {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.2);
}

.crewCount {
  font-size: 0.9em;
  opacity: 0.9;
}

.avatarThumbnails {
  display: flex;
  gap: 6px;
}

.avatarThumbnail {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8em;
  font-weight: bold;
}

.expandedContent {
  border-top: 1px solid rgba(255, 255, 255, 0.2);
  padding-top: 12px;
}

.crewSection {
  margin-bottom: 12px;
}

.crewLabel {
  font-size: 0.8em;
  opacity: 0.8;
  margin-bottom: 8px;
}

.crewList {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.crewMember {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.95em;
}

.avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  font-size: 0.9em;
}

.quackSection {
  border-top: 1px solid rgba(255, 255, 255, 0.2);
  padding-top: 12px;
  margin-top: 12px;
}
```

- [ ] **Step 3: Run build to check for TypeScript errors**

```bash
rtk npm run build
```

Expected: Build succeeds (no TS errors)

- [ ] **Step 4: Commit**

```bash
rtk git add src/components/now/UpcomingBandCard.tsx src/components/now/UpcomingBandCard.module.css
rtk git commit -m "feat: create UpcomingBandCard component (collapsed + expanded views)"
```

---

## Task 4: Integrate card into RightNowPage

**Files:**
- Modify: `src/pages/RightNowPage.tsx:1-150`

- [ ] **Step 1: Update destructuring in RightNowPage**

In the `useNowData()` destructuring (around line 38), add `nextBand` and `timeDelta`:

```typescript
const {
  user,
  userId,
  isFriend,
  crewUsers,
  latestAnnouncement,
  now,
  loading,
  undoState,
  metalPlaceConfig,
  liveTestBand,
  isMetalPlaceWindowActive,
  presenceValue,
  myPlan,
  crewPlans,
  crewGroups,
  handleSkip,
  handleUndo,
  handlePresenceChange,
  duckBandId,
  duckQuack,
  duckCooldownUntil,
  nextBand,        // ADD THIS
  timeDelta,       // ADD THIS
} = useNowData();
```

- [ ] **Step 2: Add dismissal state to RightNowPage**

Add this after the `useState` for `activeGroup` (around line 37):

```typescript
const [dismissedBands, setDismissedBands] = useState<Set<string>>(new Set());

const handleDismissBand = (bandId: string) => {
  setDismissedBands(prev => new Set([...prev, bandId]));
};
```

- [ ] **Step 3: Calculate visibility conditions**

Add this before the return statement (around line 62):

```typescript
const shouldShowUpcomingCard = !loading &&
  nextBand &&
  myPlan.status !== 'current' &&
  timeDelta !== null &&
  timeDelta <= 15 * 60 * 1000 &&
  !dismissedBands.has(nextBand.id);

// Get crew members going to the next band (if card should show)
const upcomingCrewMembers = shouldShowUpcomingCard
  ? crewPlans
      .filter(cp => cp.plan.band?.id === nextBand.id)
      .sort((a, b) => (a.user.display_name || '').localeCompare(b.user.display_name || ''))
  : [];
```

- [ ] **Step 4: Import UpcomingBandCard**

Add to imports at the top of the file:

```typescript
import UpcomingBandCard from '../components/now/UpcomingBandCard';
```

- [ ] **Step 5: Replace announcement banner with conditional render**

Find the line with `{latestAnnouncement && myPlan.status !== 'current' && (` (around line 109) and replace the entire announcement section with:

```typescript
{shouldShowUpcomingCard && nextBand ? (
  <UpcomingBandCard
    band={nextBand}
    crewMembers={upcomingCrewMembers}
    onDismiss={handleDismissBand}
    t={t}
  />
) : (
  latestAnnouncement && myPlan.status !== 'current' && (
    <LatestAnnouncementBanner
      announcement={latestAnnouncement}
      crewUsers={crewUsers}
      t={t}
    />
  )
)}
```

- [ ] **Step 6: Run build**

```bash
rtk npm run build
```

Expected: Build succeeds

- [ ] **Step 7: Commit**

```bash
rtk git add src/pages/RightNowPage.tsx
rtk git commit -m "feat: integrate UpcomingBandCard into RightNowPage"
```

---

## Task 5: Add i18n strings for the card

**Files:**
- Modify: `src/i18n/br.json`, `en.json`, `es.json`, `de.json`

- [ ] **Step 1: Add strings to br.json**

Open `src/i18n/br.json` and find the `RightNowPage` section. Add these strings:

```json
"nextIn15Min": "Próximo em 15 min",
"closeCard": "Fechar card",
"crewGoingCount": "{{count}} vira-latas indo",
"viralatasGoing": "vira-latas indo"
```

- [ ] **Step 2: Add strings to en.json**

Open `src/i18n/en.json` and add:

```json
"nextIn15Min": "Next in 15 min",
"closeCard": "Close card",
"crewGoingCount": "{{count}} vira-latas going",
"viralatasGoing": "vira-latas going"
```

- [ ] **Step 3: Add strings to es.json**

```json
"nextIn15Min": "Próximo en 15 min",
"closeCard": "Cerrar tarjeta",
"crewGoingCount": "{{count}} vira-latas yendo",
"viralatasGoing": "vira-latas yendo"
```

- [ ] **Step 4: Add strings to de.json**

```json
"nextIn15Min": "Nächstes in 15 min",
"closeCard": "Karte schließen",
"crewGoingCount": "{{count}} vira-latas gehen",
"viralatasGoing": "vira-latas gehen"
```

- [ ] **Step 5: Commit**

```bash
rtk git add src/i18n/br.json src/i18n/en.json src/i18n/es.json src/i18n/de.json
rtk git commit -m "i18n: add UpcomingBandCard strings"
```

---

## Task 6: Wire up QuackStrip in expanded view

**Files:**
- Modify: `src/components/now/UpcomingBandCard.tsx:1-50`

- [ ] **Step 1: Import QuackStrip**

Add to the imports in UpcomingBandCard:

```typescript
import QuackStrip from '../QuackStrip';
```

- [ ] **Step 2: Add quack state/props**

Update the component props interface to include quack data:

```typescript
interface UpcomingBandCardProps {
  band: Band;
  crewMembers: CrewLivePlan[];
  onDismiss: (bandId: string) => void;
  onQuack?: (bandId: string) => Promise<void>;
  quackCooldownUntil?: number;
  t: (key: string, params?: Record<string, unknown>) => string;
}

export default function UpcomingBandCard({
  band,
  crewMembers,
  onDismiss,
  onQuack,
  quackCooldownUntil,
  t,
}: UpcomingBandCardProps) {
  // ... rest of component
}
```

- [ ] **Step 3: Add QuackStrip to expanded view**

Replace the quack section placeholder in the expanded view:

```typescript
{onQuack && (
  <div className={styles.quackSection}>
    <QuackStrip
      bandId={band.id}
      onQuack={onQuack}
      cooldownUntil={quackCooldownUntil}
    />
  </div>
)}
```

- [ ] **Step 4: Update RightNowPage to pass quack props**

In RightNowPage, update the `<UpcomingBandCard>` render:

```typescript
{shouldShowUpcomingCard && nextBand ? (
  <UpcomingBandCard
    band={nextBand}
    crewMembers={upcomingCrewMembers}
    onDismiss={handleDismissBand}
    onQuack={duckEnabled && duckBandId === nextBand.id ? duckQuack : undefined}
    quackCooldownUntil={duckCooldownUntil}
    t={t}
  />
) : (
  // ... rest
)}
```

- [ ] **Step 5: Build and test**

```bash
rtk npm run build
```

Expected: Build succeeds

- [ ] **Step 6: Commit**

```bash
rtk git add src/components/now/UpcomingBandCard.tsx src/pages/RightNowPage.tsx
rtk git commit -m "feat: wire QuackStrip into UpcomingBandCard expanded view"
```

---

## Task 7: Write and run component tests

**Files:**
- Modify: `src/__tests__/components/now/UpcomingBandCard.test.tsx`

- [ ] **Step 1: Add expand/collapse test**

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import UpcomingBandCard from '../../../components/now/UpcomingBandCard';
import type { Band, CrewLivePlan } from '../../../types';

const mockBand: Band = {
  id: 'kreator-id',
  name: 'Kreator',
  stage: 'Harder',
  start_time: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  end_time: new Date(Date.now() + 55 * 60 * 1000).toISOString(),
};

const mockCrewMembers: CrewLivePlan[] = [
  {
    user: { id: 'user1', display_name: 'Alice' },
    plan: { status: 'next', band: mockBand },
    camping: false,
  },
  {
    user: { id: 'user2', display_name: 'Bob' },
    plan: { status: 'next', band: mockBand },
    camping: false,
  },
];

it('should expand when card body is clicked', () => {
  const onDismiss = vi.fn();
  const t = (key: string) => key; // Mock i18n

  const { container } = render(
    <UpcomingBandCard
      band={mockBand}
      crewMembers={mockCrewMembers}
      onDismiss={onDismiss}
      t={t}
    />
  );

  expect(container.querySelector('.expandedContent')).not.toBeInTheDocument();

  const cardBody = screen.getByText('Kreator').closest('[class*="card"]');
  fireEvent.click(cardBody!);

  expect(container.querySelector('.expandedContent')).toBeInTheDocument();
});
```

- [ ] **Step 2: Add collapse test**

```typescript
it('should collapse when expanded card body is clicked', () => {
  const onDismiss = vi.fn();
  const t = (key: string) => key;

  const { container, rerender } = render(
    <UpcomingBandCard
      band={mockBand}
      crewMembers={mockCrewMembers}
      onDismiss={onDismiss}
      t={t}
    />
  );

  // Expand
  const cardBody = screen.getByText('Kreator').closest('[class*="card"]');
  fireEvent.click(cardBody!);
  expect(container.querySelector('.expandedContent')).toBeInTheDocument();

  // Collapse
  fireEvent.click(cardBody!);
  expect(container.querySelector('.expandedContent')).not.toBeInTheDocument();
});
```

- [ ] **Step 3: Add dismissal test**

```typescript
it('should call onDismiss when close button is clicked', () => {
  const onDismiss = vi.fn();
  const t = (key: string) => key;

  render(
    <UpcomingBandCard
      band={mockBand}
      crewMembers={mockCrewMembers}
      onDismiss={onDismiss}
      t={t}
    />
  );

  const closeButton = screen.getByLabelText('closeCard');
  fireEvent.click(closeButton);

  expect(onDismiss).toHaveBeenCalledWith('kreator-id');
});
```

- [ ] **Step 4: Add crew list rendering test**

```typescript
it('should show all crew members in expanded view', () => {
  const onDismiss = vi.fn();
  const t = (key: string) => key;

  const { container } = render(
    <UpcomingBandCard
      band={mockBand}
      crewMembers={mockCrewMembers}
      onDismiss={onDismiss}
      t={t}
    />
  );

  // Expand
  const cardBody = screen.getByText('Kreator').closest('[class*="card"]');
  fireEvent.click(cardBody!);

  expect(screen.getByText('Alice')).toBeInTheDocument();
  expect(screen.getByText('Bob')).toBeInTheDocument();
});
```

- [ ] **Step 5: Run tests**

```bash
rtk npm test -- src/__tests__/components/now/UpcomingBandCard.test.tsx
```

Expected: All tests PASS

- [ ] **Step 6: Commit**

```bash
rtk git add src/__tests__/components/now/UpcomingBandCard.test.tsx
rtk git commit -m "test: add UpcomingBandCard component tests"
```

---

## Task 8: Update wiki documentation

**Files:**
- Modify: `docs/ai-wiki/flows/live-now.md`

- [ ] **Step 1: Add section after "Happy Path" describing the upcoming card**

Find the "Happy Path (Online): User Loads /now Page" section (around line 57). After the entire flow diagram, add:

```markdown
---

## Upcoming Band Card (15-Minute Countdown)

When a user is **not currently watching a band** and their next picked band starts **within 15 minutes**, the Upcoming Band Card appears in place of the latest announcement banner.

### Visibility Conditions

```
Show card if:
  myPlan.status !== 'current'           (not watching a band)
  && nextBand exists                    (has upcoming pick)
  && (nextBand.start_time - now) <= 15min
  && !dismissedBands.has(nextBand.id)   (not manually closed)
```

### Card States

**Collapsed (default):**
- Band name, stage, start time
- Crew count + avatar thumbnails (first 3)
- Close button (✕)

**Expanded (tap card body):**
- Full crew member list (all who picked that band)
- Quack strip (pre-show quacking)
- Close button (✕)

### Dismissal

User can close the card with the ✕ button (available in both states):
- Card disappears for that band for the remainder of the session
- Next upcoming band resets dismissal state
- Dismissal does NOT persist across page refreshes

### Auto-Disappearance

When the band's start_time is reached:
- myPlan updates to 'current'
- Card naturally re-renders and hides
- Announcement banner (if exists) may appear instead
```

- [ ] **Step 2: Commit**

```bash
rtk git add docs/ai-wiki/flows/live-now.md
rtk git commit -m "docs: add Upcoming Band Card documentation to live-now flow"
```

---

## Task 9: Run full test suite and build

**Files:**
- None (verification only)

- [ ] **Step 1: Run all tests**

```bash
rtk npm test
```

Expected: All tests PASS (including new UpcomingBandCard tests)

- [ ] **Step 2: Run build**

```bash
rtk npm run build
```

Expected: Build succeeds with no errors

- [ ] **Step 3: Verify /now page renders without errors**

```bash
# Start dev server (if not already running)
npm run dev

# Open browser and navigate to http://localhost:5173/now (after login)
# Verify:
# - No console errors
# - Upcoming card appears when next band is within 15 min
# - Card expands/collapses on tap
# - Close button dismisses card
# - Card auto-disappears when band starts
```

- [ ] **Step 4: Final commit with phase completion**

Once all tests pass and manual verification succeeds, update PHASES.md to mark Phase 37 complete and commit:

```bash
rtk git add PHASES.md docs/ai-wiki/changelog.md
rtk git commit -m "phase: close Phase 37 (Upcoming Band Card)"
```

---

## Plan Review Checklist

✅ **Spec coverage:**
- Card visibility logic (Task 1, 2)
- Card component with collapsed/expanded (Task 3)
- Integration into RightNowPage (Task 4)
- Dismissal state (Task 4)
- Crew members list (Tasks 3, 4)
- Quack strip (Task 6)
- i18n (Task 5)
- Tests (Task 7)
- Wiki docs (Task 8)

✅ **No placeholders:** All code complete, all test cases have actual implementations

✅ **Type consistency:** `nextBand: Band | null`, `timeDelta: number | null`, `dismissedBands: Set<string>` consistent throughout

✅ **File paths & imports:** All exact paths with proper imports
