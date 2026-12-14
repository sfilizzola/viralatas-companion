import type { UserBadgeHistory } from '../../types';
import type { BadgeConfig } from './types';

export const ALL_GROUPS_KEY = 'all';

export type HistoryGroup = {
  key: string;
  festivalSlug: string;
  festivalName: string;
  year: number;
  rows: UserBadgeHistory[];
};

export function groupBadgeHistory(rows: UserBadgeHistory[]): HistoryGroup[] {
  const byKey = new Map<string, HistoryGroup>();
  for (const row of rows) {
    let group = byKey.get(row.festival_slug);
    if (!group) {
      group = {
        key: row.festival_slug,
        festivalSlug: row.festival_slug,
        festivalName: row.festival_name,
        year: row.festival_year,
        rows: [],
      };
      byKey.set(row.festival_slug, group);
    }
    group.rows.push(row);
  }
  return [...byKey.values()].sort(
    (a, b) =>
      b.year - a.year ||
      a.festivalName.localeCompare(b.festivalName) ||
      a.key.localeCompare(b.key),
  );
}

export function wallRows(groups: HistoryGroup[], selectedKey: string): UserBadgeHistory[] {
  if (selectedKey !== ALL_GROUPS_KEY) {
    const match = groups.find((g) => g.key === selectedKey);
    if (match) return match.rows;
  }
  return groups.flatMap((g) => g.rows);
}

export function peekRows(groups: HistoryGroup[], max = 5): UserBadgeHistory[] {
  return groups.flatMap((g) => g.rows).slice(0, max);
}

export function historyGroupLabel(group: HistoryGroup): string {
  return group.festivalName;
}

export function historyRowToBadge(row: {
  slug: string;
  image_path: string;
  label_key: string;
  festival_year: number;
}): BadgeConfig {
  return {
    slug: row.slug,
    imagePath: row.image_path,
    labelKey: row.label_key,
    descriptionKey: row.label_key,
    condition: { type: 'assigned' },
    year: row.festival_year,
  };
}
