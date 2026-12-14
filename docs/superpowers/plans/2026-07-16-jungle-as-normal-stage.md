# Jungle as Normal Stage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Treat Welcome to the Jungle like every other camping stage in lineup check/sync (CLI + godlike), with official chronological JUN1–JUN12 and docs updated first.

**Architecture:** Add `STAGE_UID_TO_ABBREV[13] = 'JUN'`, delete `isJungleSlot` skip paths so Jungle flows through `buildOfficialSlots` → `computeDiff` / `buildLineupPlan` like FAS. Rewrite wiki + `bands.ts` to official JUN1–JUN12; apply via `seed:bands:sync` (pick loss on deleted JUN rows accepted). Sun/Mon/Tue Jungle stays out via existing `WACKEN_2026_DAY_UIDS`.

**Tech Stack:** TypeScript, Vitest, existing `src/lib/lineup-official-source.ts` + `lineup-remote-plan.ts`, wiki under `docs/ai-wiki/`, seed `supabase/seed/bands.ts`.

**Spec:** `docs/superpowers/specs/2026-07-16-jungle-as-normal-stage-design.md`

---

## File map

| File | Responsibility |
|------|----------------|
| `docs/ai-wiki/lineup-official-source.md` | Document uid 13 → JUN; remove wiki-only Jungle policy |
| `docs/ai-wiki/lineup-sync.md` | Remove Jungle exclusion from script policy |
| `docs/ai-wiki/flows/lineup-remote-sync.md` | Note Jungle not policy-skipped |
| `docs/ai-wiki/stages.md` | JUN1–JUN12 grid + times |
| `docs/ai-wiki/lineup.md` | Jungle band tables JUN1–JUN12 |
| `docs/ai-wiki/changelog.md` | Ship entry |
| `FUTURE_IDEAS.md` | Cancel Idea 5 |
| `src/lib/lineup-official-source.ts` | Map uid 13; remove Jungle skips |
| `src/lib/lineup-remote-plan.ts` | Policy skip = HAR13 only |
| `src/__tests__/lineup-official-source.test.ts` | JUN in slot build + diff |
| `src/__tests__/lineup-remote-plan.test.ts` | JUN updates; HAR13 still skipped |
| `supabase/seed/bands.ts` | Twelve JUN rows matching wiki |

---

### Task 1: Docs — policy pages + cancel Idea 5

**Files:**
- Modify: `docs/ai-wiki/lineup-official-source.md`
- Modify: `docs/ai-wiki/lineup-sync.md`
- Modify: `docs/ai-wiki/flows/lineup-remote-sync.md`
- Modify: `FUTURE_IDEAS.md`

- [ ] **Step 1: Update `lineup-official-source.md`**

In **Patch policy**, replace the JUN exclusion bullet with nothing Jungle-specific (only HAR13 stays excluded). Change `bands.ts` bullet to: updates `name`/`image_url` for slots with seed rows; skips ceremony and orphan TBD rows with no seed entry.

In **Stages — include / exclude** table, add:

| `stage.uid` | Name | Include? |
|-------------|------|----------|
| `13` | Welcome To The Jungle | YES → `JUN` |

Delete the paragraph: “Welcome to the Jungle is not in the official feed…”

Elsewhere in this file, replace any `JUN1`–`JUN8` wiki-only / not published language with: Jungle is compared like other stages; Wed–Sat only via day UIDs 34–37 (Sun/Mon/Tue Jungle events filtered out).

- [ ] **Step 2: Update `lineup-sync.md`**

In the script-policy sentence, remove `JUN1`–`JUN8` wiki-only exclusion. Keep HAR13 ceremony + image patch rules.

- [ ] **Step 3: Update `flows/lineup-remote-sync.md`**

In CLI parity / safety notes, state Jungle is **not** policy-skipped (only HAR13). Remove any “JUN wiki-only” wording if present.

- [ ] **Step 4: Cancel FUTURE_IDEAS Idea 5**

At the top of Idea 5, set status to cancelled/superseded and point to `docs/superpowers/specs/2026-07-16-jungle-as-normal-stage-design.md`. Do not leave “pending — execute when published” as the active path.

- [ ] **Step 5: Commit**

```bash
rtk git add docs/ai-wiki/lineup-official-source.md docs/ai-wiki/lineup-sync.md docs/ai-wiki/flows/lineup-remote-sync.md FUTURE_IDEAS.md
rtk git commit -m "$(cat <<'EOF'
docs: treat Jungle as a normal lineup stage in wiki policy

EOF
)"
```

---

### Task 2: Docs — `stages.md` Jungle grid JUN1–JUN12

**Files:**
- Modify: `docs/ai-wiki/stages.md`

Official CEST times (re-fetch if feed changed; these were live 2026-07-16):

| Slot | Day | Start | End | Band (for cross-check) |
|------|-----|-------|-----|------------------------|
| JUN1 | Wed 29 Jul | 16:00 | 17:00 | Thomas Nicholas Band |
| JUN2 | Wed | 18:00 | 19:00 | Acoustic Steel |
| JUN3 | Wed | 19:45 | 20:30 | Vika Goes Wild |
| JUN4 | Wed | 21:00 | 21:30 | Alien Rockin Explosion |
| JUN5 | Thu 30 Jul | 17:30 | 18:15 | Mambo Kurt |
| JUN6 | Thu | 19:15 | 20:15 | SOAD cover set |
| JUN7 | Thu | 21:00 | 21:30 | Alien Rockin Explosion |
| JUN8 | Fri 31 Jul | 18:45 | 19:45 | Dovydas |
| JUN9 | Fri | 20:00 | 20:45 | Mambo Kurt |
| JUN10 | Fri | 21:00 | 21:30 | Alien Rockin Explosion |
| JUN11 | Sat 1 Aug | 18:00 | 19:00 | Mambo Kurt |
| JUN12 | Sat | 21:00 | 21:30 | Alien Rockin Explosion |

- [ ] **Step 1: Update slot range**

Change `JUN1 – JUN14` → `JUN1 – JUN12` in the Slot ID range table.

- [ ] **Step 2: Replace Welcome to the Jungle schedule section**

Replace Day 1–4 Jungle tables with the twelve slots above (Confirmed = YES). Delete JUN13/JUN14 and the old Friday five-slot block (17:30 Mambo / late-night show).

Update the source note and **Last updated** line to 2026-07-16 and JUN1–JUN12.

- [ ] **Step 3: Commit**

```bash
rtk git add docs/ai-wiki/stages.md
rtk git commit -m "$(cat <<'EOF'
docs: renumber Jungle stage grid to official JUN1–JUN12

EOF
)"
```

---

### Task 3: Docs — `lineup.md` Jungle bands JUN1–JUN12

**Files:**
- Modify: `docs/ai-wiki/lineup.md`

- [ ] **Step 1: Fix Day 1 source note**

Replace the Jungle sentence about `JUN1`–`JUN14` / TBD JUN9–JUN10 with: Jungle uses official chronological `JUN1`–`JUN12` (Wed–Sat feed); as of 2026-07-16.

- [ ] **Step 2: Day 1 Jungle table**

Keep JUN1–JUN4 as today (Thomas Nicholas Band, Acoustic Steel, Vika Goes Wild, Alien Rockin Explosion) — already correct.

- [ ] **Step 3: Day 2 Jungle table**

Keep JUN5–JUN7 as today (Mambo Kurt, SOAD cover, Alien Rockin Explosion).

- [ ] **Step 4: Replace Day 3 Jungle table**

```markdown
### Welcome to the Jungle Stage

| Name | Genre | Slot | Band Status | Image URL |
| ------ | ------ | ------ | ------------- | ----------- |
| Dovydas | Metal | JUN8 | CONFIRMED | https://www.wacken.com/fileadmin/_processed_/c/a/csm_dovydas_26_9d5ae0b771.jpg |
| Mambo Kurt | Metal | JUN9 | CONFIRMED | https://www.wacken.com/fileadmin/_processed_/b/0/csm_mambo_kurt_2019_c044b9331f.jpg |
| Alien Rockin Explosion | Hard Rock | JUN10 | CONFIRMED | https://www.wacken.com/fileadmin/_processed_/a/b/csm_alien_rockin_explosion_2019_41b138b937.jpg |
```

- [ ] **Step 5: Replace Day 4 Jungle table**

```markdown
### Welcome to the Jungle Stage

| Name | Genre | Slot | Band Status | Image URL |
| ------ | ------ | ------ | ------------- | ----------- |
| Mambo Kurt | Metal | JUN11 | CONFIRMED | https://www.wacken.com/fileadmin/_processed_/b/0/csm_mambo_kurt_2019_c044b9331f.jpg |
| Alien Rockin Explosion | Hard Rock | JUN12 | CONFIRMED | https://www.wacken.com/fileadmin/_processed_/a/b/csm_alien_rockin_explosion_2019_41b138b937.jpg |
```

- [ ] **Step 6: Update Summary + Last updated**

Recount rows after edits. Expect: TBD Name=TBD drops from 6 → **4** (LOU21, WET30, WAS24, WAS32 only). CONFIRMED increases by net Jungle fixes (Dovydas in; Maschine's / old JUN13–14 out; JUN9–10 now confirmed). Update the Summary line and Last updated to 2026-07-16. Prefer regenerating Summary via `formatSummaryLine` logic or `npm run lineup:check-official -- --lineup` after code lands if counts are fiddly — but wiki tables must match the three/two-row Day 3/4 tables above before Task 6.

- [ ] **Step 7: Commit**

```bash
rtk git add docs/ai-wiki/lineup.md
rtk git commit -m "$(cat <<'EOF'
docs: align lineup.md Jungle slots to official JUN1–JUN12

EOF
)"
```

---

### Task 4: Failing tests for Jungle-as-normal

**Files:**
- Modify: `src/__tests__/lineup-official-source.test.ts`
- Modify: `src/__tests__/lineup-remote-plan.test.ts`

- [ ] **Step 1: Add official-source tests**

Append to `src/__tests__/lineup-official-source.test.ts`:

```typescript
  it('maps Welcome To The Jungle stage uid 13 to JUN slot ids', () => {
    const events = [
      {
        start: 1000,
        end: 2000,
        title: '',
        subtitle: '',
        festivalday: { uid: 34, title: 'Wednesday' },
        stage: { uid: 13 },
        artists: [
          {
            assets: [
              {
                artist: { title: 'Dovydas' },
                thumbnail: '/fileadmin/_processed_/c/a/csm_dovydas_26_9d5ae0b771.jpg',
              },
            ],
          },
        ],
      },
    ] as Parameters<typeof buildOfficialSlots>[0];
    const stages = [
      { uid: 13, title: 'Welcome To The Jungle' },
      { uid: 21, title: 'LGH Clubstage' },
    ];
    const slots = buildOfficialSlots(events, stages);
    expect(slots.get('JUN1')?.name).toBe('Dovydas');
    expect(slots.size).toBe(1);
  });

  it('diffs Jungle wiki rows against official (no skip)', () => {
    const official = new Map([
      [
        'JUN8',
        {
          slotId: 'JUN8',
          name: 'Dovydas',
          status: 'CONFIRMED' as const,
          imageUrl: 'https://www.wacken.com/fileadmin/x.jpg',
          mbRegion: '',
          start: 1,
          end: 2,
        },
      ],
    ]);
    const wiki = parseLineupMarkdown(
      '| Mambo Kurt | Metal | JUN8 | CONFIRMED | https://www.wacken.com/fileadmin/old.jpg |',
    );
    const diff = computeDiff(wiki, official);
    expect(diff.patches).toHaveLength(1);
    expect(diff.patches[0].slotId).toBe('JUN8');
    expect(diff.inSync).toBe(false);
  });
```

If `DiffResult` still has `skippedJungle` in types during this red step, do not assert on it yet — Task 5 removes the field.

- [ ] **Step 2: Replace remote-plan Jungle skip test**

Replace `it('skips HAR13 and JUN slots', …)` with:

```typescript
  it('skips HAR13 but updates JUN like other stages', () => {
    const dbBands = [
      dbRow({ id: 'har', slot_id: 'HAR13', name: 'Ceremony' }),
      dbRow({
        id: 'jun',
        slot_id: 'JUN1',
        name: 'Jungle Band',
        start_time: officialUnixToIso(1785340800),
        end_time: officialUnixToIso(1785344400),
        image_url: 'https://x/1.jpg',
      }),
    ];
    const officialMap = new Map([
      ['HAR13', { ...official('HAR13', 'Different'), status: 'CEREMONY' as const }],
      ['JUN1', official('JUN1', 'Other Band')],
    ]);
    const plan = buildLineupPlan(dbBands, officialMap, emptyCtx());
    expect(plan.updates.some((u) => u.slotId === 'JUN1')).toBe(true);
    expect(plan.updates.some((u) => u.slotId === 'HAR13')).toBe(false);
    expect(plan.deletes).toHaveLength(0);
  });
```

- [ ] **Step 3: Run tests — expect FAIL**

```bash
rtk npm test -- src/__tests__/lineup-official-source.test.ts src/__tests__/lineup-remote-plan.test.ts
```

Expected: FAIL — uid 13 not mapped and/or JUN still skipped in remote plan.

- [ ] **Step 4: Commit failing tests**

```bash
rtk git add src/__tests__/lineup-official-source.test.ts src/__tests__/lineup-remote-plan.test.ts
rtk git commit -m "$(cat <<'EOF'
test: expect Jungle stage compared like other camping stages

EOF
)"
```

---

### Task 5: Implement official-source + remote-plan Jungle support

**Files:**
- Modify: `src/lib/lineup-official-source.ts`
- Modify: `src/lib/lineup-remote-plan.ts`

- [ ] **Step 1: Map uid 13**

In `STAGE_UID_TO_ABBREV` add:

```typescript
  13: 'JUN',
```

- [ ] **Step 2: Delete `isJungleSlot` and all Jungle skip paths**

1. Delete the `isJungleSlot` function and its comment.
2. Remove `skippedJungle` from `DiffResult` type.
3. In `targetWikiSlot`, delete the `isJungleSlot` early return.
4. In `computeDiff`, delete the Jungle branch that pushes `skippedJungle`; stop returning `skippedJungle`.
5. In `patchBandsTsContent`, delete the `isJungleSlot` continue.
6. In `formatDiffReport`, delete the “Jungle placeholders not compared” block.

Grep to confirm zero remaining references:

```bash
rtk grep -n "isJungleSlot\\|skippedJungle" src supabase
```

Expected: no matches (except maybe none).

- [ ] **Step 3: Remote plan — policy skip overrides only**

In `src/lib/lineup-remote-plan.ts`:

- Remove `isJungleSlot` from the import.
- Change:

```typescript
function isPolicySkippedSlot(slotId: string): boolean {
  return OVERRIDE_SLOT_IDS.has(slotId);
}
```

- [ ] **Step 4: Run tests — expect PASS**

```bash
rtk npm test -- src/__tests__/lineup-official-source.test.ts src/__tests__/lineup-remote-plan.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/lineup-official-source.ts src/lib/lineup-remote-plan.ts
rtk git commit -m "$(cat <<'EOF'
feat: include Jungle (uid 13) in official lineup check and remote plan

EOF
)"
```

---

### Task 6: Rewrite `bands.ts` Jungle rows

**Files:**
- Modify: `supabase/seed/bands.ts`

- [ ] **Step 1: Fix header comments**

- Dropped TBD list: remove JUN9, JUN10 (now confirmed). Keep LOU21, WET30, WAS24, WAS32 (**4** dropped).
- Expected count stays **199** (still twelve Jungle CONFIRMED rows after renumber).
- Remove “JUN9, JUN10 omitted” comments near the array.

- [ ] **Step 2: Replace Day 3 / Day 4 Jungle seed rows**

Day 1 JUN1–JUN4 and Day 2 JUN5–JUN7 stay (verify times match `stages.md`).

Replace Day 3–4 Jungle block with:

```typescript
  // WELCOME TO THE JUNGLE — Day 3
  { slot_id: 'JUN8', name: 'Dovydas', stage: STAGES.JUNGLE, start_time: t(D3,18,45), end_time: t(D3,19,45), genre: TBD_GENRE, image_url: `${WOA}/fileadmin/_processed_/c/a/csm_dovydas_26_9d5ae0b771.jpg` },
  { slot_id: 'JUN9', name: 'Mambo Kurt', stage: STAGES.JUNGLE, start_time: t(D3,20, 0), end_time: t(D3,20,45), genre: TBD_GENRE, image_url: `${WOA}/fileadmin/_processed_/b/0/csm_mambo_kurt_2019_c044b9331f.jpg` },
  { slot_id: 'JUN10', name: 'Alien Rockin Explosion', stage: STAGES.JUNGLE, start_time: t(D3,21, 0), end_time: t(D3,21,30), genre: 'Hard Rock', image_url: `${WOA}/fileadmin/_processed_/a/b/csm_alien_rockin_explosion_2019_41b138b937.jpg` },

  // WELCOME TO THE JUNGLE — Day 4
  { slot_id: 'JUN11', name: 'Mambo Kurt', stage: STAGES.JUNGLE, start_time: t(D4,18, 0), end_time: t(D4,19, 0), genre: TBD_GENRE, image_url: `${WOA}/fileadmin/_processed_/b/0/csm_mambo_kurt_2019_c044b9331f.jpg` },
  { slot_id: 'JUN12', name: 'Alien Rockin Explosion', stage: STAGES.JUNGLE, start_time: t(D4,21, 0), end_time: t(D4,21,30), genre: 'Hard Rock', image_url: `${WOA}/fileadmin/_processed_/a/b/csm_alien_rockin_explosion_2019_41b138b937.jpg` },
```

Delete old JUN13, JUN14, Maschine's Late Night Show, and the “JUN9, JUN10 dropped” comments.

- [ ] **Step 3: Integrity check**

```bash
rtk npx tsx -e "import { bands, assertSeedIntegrity } from './supabase/seed/bands.ts'; assertSeedIntegrity(bands); console.log('ok', bands.length, bands.filter(b=>b.slot_id.startsWith('JUN')).map(b=>b.slot_id+':'+b.name).join(' | '));"
```

Expected: `ok 199` and JUN1…JUN12 listed with Dovydas at JUN8; no JUN13/JUN14; no Maschine's.

- [ ] **Step 4: Commit**

```bash
rtk git add supabase/seed/bands.ts
rtk git commit -m "$(cat <<'EOF'
seed: renumber Jungle bands to official JUN1–JUN12

EOF
)"
```

---

### Task 7: Verify check + sync dry-run; apply to prod

**Files:** none (operator commands). Confirm with user before `--apply` (prod has no PITR).

- [ ] **Step 1: Official check**

```bash
rtk npm run lineup:check-official
```

Expected:
- No “Jungle placeholders not compared” line
- Prefer: in sync for comparable slots (HAR13 override note OK)
- If small name/image diffs remain, run `--complete` with confirms, then re-check

- [ ] **Step 2: Sync dry-run**

```bash
rtk npm run seed:bands:sync
```

Expected plan includes Jungle cutover, e.g.:
- DELETE obsolete slot_ids (`JUN13`, `JUN14`, and/or old row identities as applicable)
- UPDATE/INSERT for Dovydas / renumbered JUN8–JUN12
- Pick impact may be non-zero on DELETEs — accepted per design

- [ ] **Step 3: Ask user before apply**

Do **not** run `--apply` until the user explicitly confirms in the same turn. Show the dry-run summary first.

- [ ] **Step 4: Apply (only after explicit OK)**

```bash
rtk npm run seed:bands:sync -- --apply
```

- [ ] **Step 5: Changelog**

Append to `docs/ai-wiki/changelog.md` under today’s date:

```markdown
### Changed
- **Jungle as normal stage** — official uid 13 → `JUN`; `lineup:check-official` and godlike remote plan compare/patch Jungle like other stages; wiki/`bands.ts`/prod use chronological JUN1–JUN12 (Wed–Sat only). FUTURE_IDEAS Idea 5 cancelled.
```

```bash
rtk git add docs/ai-wiki/changelog.md
rtk git commit -m "$(cat <<'EOF'
docs: changelog for Jungle-as-normal-stage cutover

EOF
)"
```

- [ ] **Step 6: Full verify**

```bash
rtk npm test
rtk npm run build
```

Expected: green.

- [ ] **Step 7: Deploy note**

If godlike prod Edge Function must pick up `src/lib` changes, deploy `lineup-sync` with the project’s usual Supabase function deploy command after merge.

---

## Self-review (plan vs spec)

| Spec requirement | Task |
|------------------|------|
| Docs first: Jungle valid/confirmed | Tasks 1–3 |
| uid 13 → JUN | Task 5 |
| Remove isJungleSlot skips | Task 5 |
| Remote plan HAR13 only | Task 5 |
| JUN1–JUN12 content | Tasks 2, 3, 6 |
| Accept pick loss / sync apply | Task 7 |
| Cancel Idea 5 | Task 1 |
| Tests + build green | Tasks 4–5, 7 |
| No feed-gate / no Mon–Tue | Day filter unchanged; out of scope honored |

No TBD/placeholder steps remain. Times and image paths pinned to 2026-07-16 feed snapshot; re-fetch at execute time if needed.
