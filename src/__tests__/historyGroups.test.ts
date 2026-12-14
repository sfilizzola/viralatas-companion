import { describe, expect, it } from 'vitest';
import type { UserBadgeHistory } from '../types';
import {
  ALL_GROUPS_KEY,
  groupBadgeHistory,
  historyGroupLabel,
  historyRowToBadge,
  peekRows,
  wallRows,
} from '../services/badges/historyGroups';

function row(slug: string, fslug: string, fname: string, year: number): UserBadgeHistory {
  return {
    user_id: 'u1',
    festival_year: year,
    festival_slug: fslug,
    festival_name: fname,
    slug,
    image_path: `/b/${slug}.png`,
    label_key: `badge.${slug}`,
  };
}

const rows = [
  row('a', 'b-fest-2026', 'B Fest 2026', 2026),
  row('b', 'wacken-2025', 'Wacken 2025', 2025),
  row('c', 'a-fest-2026', 'A Fest 2026', 2026),
  row('d', 'a-fest-2026', 'A Fest 2026', 2026),
];

describe('groupBadgeHistory', () => {
  it('orders by year desc then name asc', () => {
    expect(groupBadgeHistory(rows).map((g) => g.key)).toEqual([
      'a-fest-2026',
      'b-fest-2026',
      'wacken-2025',
    ]);
  });

  it('breaks year and name ties by key regardless of input order', () => {
    const x = row('x', 'zeta', 'Same', 2026);
    const y = row('y', 'alpha', 'Same', 2026);
    const forward = groupBadgeHistory([x, y]).map((g) => g.key);
    const backward = groupBadgeHistory([y, x]).map((g) => g.key);
    expect(forward).toEqual(['alpha', 'zeta']);
    expect(backward).toEqual(forward);
  });

  it('keeps same slug in different festivals separate', () => {
    const g = groupBadgeHistory([row('x', 's1', 'One', 2026), row('x', 's2', 'Two', 2026)]);
    expect(g).toHaveLength(2);
  });
});

describe('wallRows / peekRows', () => {
  const groups = groupBadgeHistory(rows);
  it('missing key equals ALL', () => {
    expect(wallRows(groups, 'nope')).toEqual(wallRows(groups, ALL_GROUPS_KEY));
    expect(wallRows(groups, ALL_GROUPS_KEY)).toHaveLength(4);
  });
  it('valid key returns only that group in order', () => {
    expect(wallRows(groups, 'a-fest-2026').map((r) => r.slug)).toEqual(['c', 'd']);
  });
  it('peek caps at 5 and handles fewer', () => {
    const many = groupBadgeHistory(
      Array.from({ length: 8 }, (_, i) => row(`s${i}`, 'f', 'F', 2026)),
    );
    expect(peekRows(many)).toHaveLength(5);
    expect(peekRows(groups)).toHaveLength(4);
    expect(peekRows(many, 2)).toHaveLength(2);
  });
});

describe('helpers', () => {
  it('historyGroupLabel returns festival name', () => {
    const g = { key: 'k', festivalSlug: 'k', festivalName: 'Wacken 2026', year: 2026, rows: [] };
    expect(historyGroupLabel(g)).toBe('Wacken 2026');
  });
  it('historyRowToBadge maps fields', () => {
    const b = historyRowToBadge(rows[0]);
    expect(b.condition).toEqual({ type: 'assigned' });
    expect(b.year).toBe(2026);
    expect(b.imagePath).toBe('/b/a.png');
    expect(b.labelKey).toBe('badge.a');
    expect(b.descriptionKey).toBe('badge.a');
  });
});
