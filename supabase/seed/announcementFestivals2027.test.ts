import { describe, it, expect } from 'vitest';
import {
  announcementFestivals2027,
  buildAnnouncementBandRows,
  planAnnouncementSync,
  validateAnnouncementFestivalSeeds,
} from './announcement-festivals-2027';

describe('announcementFestivals2027 seed', () => {
  it('passes integrity including https image_url on every Band', () => {
    expect(validateAnnouncementFestivalSeeds()).toEqual([]);
  });

  it('locks slugs, counts, and insertable image rows', () => {
    const bySlug = Object.fromEntries(
      announcementFestivals2027.map((festival) => [festival.slug, festival]),
    );
    expect(Object.keys(bySlug).sort()).toEqual([
      'bangers-open-air-2027',
      'epic-fest-2027',
      'rockharz-2027',
      'wacken-2027',
    ]);
    expect(bySlug['wacken-2027'].expectedBandCount).toBe(90);
    expect(bySlug['rockharz-2027'].expectedBandCount).toBe(50);
    expect(bySlug['bangers-open-air-2027'].expectedBandCount).toBe(43);
    expect(bySlug['epic-fest-2027'].expectedBandCount).toBe(22);

    const rows = buildAnnouncementBandRows('fest-1', bySlug['epic-fest-2027'].bands);
    expect(rows).toHaveLength(22);
    expect(rows.every((row) => row.slot_id === null && row.image_url?.startsWith('https://'))).toBe(
      true,
    );
  });
});

describe('planAnnouncementSync', () => {
  const seed = [
    { name: 'Accept', image_url: 'https://x/accept-new.jpg' },
    { name: 'Motörizer', image_url: 'https://x/motorizer.jpg' },
    { name: 'Jinjer', image_url: 'https://x/jinjer.jpg' },
  ];

  it('inserts new names, patches changed images, keeps matching rows (diacritics/case-insensitive)', () => {
    const plan = planAnnouncementSync(
      [
        { id: '1', name: 'ACCEPT', image_url: 'https://x/accept-old.jpg' },
        { id: '2', name: 'Motorizer', image_url: 'https://x/motorizer.jpg' },
      ],
      seed,
    );
    expect(plan.inserts.map((band) => band.name)).toEqual(['Jinjer']);
    expect(plan.imageUpdates).toEqual([
      { id: '1', name: 'ACCEPT', image_url: 'https://x/accept-new.jpg' },
    ]);
    expect(plan.unchanged).toBe(1);
    expect(plan.orphans).toEqual([]);
  });

  it('reports DB Bands missing from the seed as orphans and never plans a delete', () => {
    const plan = planAnnouncementSync(
      [{ id: '9', name: 'Cancelled Act', image_url: null }],
      seed,
    );
    expect(plan.orphans).toEqual(['Cancelled Act']);
    expect(plan.inserts).toHaveLength(3);
    expect(Object.keys(plan)).not.toContain('deletes');
  });
});

