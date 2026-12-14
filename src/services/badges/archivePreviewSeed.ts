import type { UserBadgeHistory } from '../../types';
import type { BadgeConfig } from './types';
import { BADGES } from './registry';
import { legacyFestivalName, legacyFestivalSlug } from '../../lib/db/badgeHistory';

/** Small fixed set for empty-vest preview — real registry slugs + frozen paths. */
export const ARCHIVE_PREVIEW_SAMPLE_SLUGS = ['puppy', 'medic', 'early-bird'] as const;

export const ARCHIVE_PREVIEW_SECOND_FESTIVAL = {
  slug: 'hellfest-2027',
  name: 'Hellfest 2027',
  year: 2027,
} as const;

export function badgeConfigsToHistoryRows(
  userId: string,
  badges: BadgeConfig[],
  festivalYear: number,
): UserBadgeHistory[] {
  return badges.map((badge) => ({
    user_id: userId,
    festival_year: festivalYear,
    festival_slug: legacyFestivalSlug(festivalYear),
    festival_name: legacyFestivalName(festivalYear),
    slug: badge.slug,
    image_path: badge.imagePath,
    label_key: badge.labelKey,
  }));
}

export function buildEarnedYearPreviewRows(
  userId: string,
  earned: BadgeConfig[],
  festivalYear: number,
): UserBadgeHistory[] {
  const yearBadges = earned.filter((badge) => badge.year === festivalYear);
  return badgeConfigsToHistoryRows(userId, yearBadges, festivalYear);
}

export function buildSamplePreviewRows(
  userId: string,
  festivalYear: number,
): UserBadgeHistory[] {
  const slugSet = new Set<string>(ARCHIVE_PREVIEW_SAMPLE_SLUGS);
  const matching = BADGES.filter(
    (badge) => slugSet.has(badge.slug) && badge.year === festivalYear,
  );
  const samples =
    matching.length > 0 ? matching : BADGES.filter((badge) => slugSet.has(badge.slug));
  const second = ARCHIVE_PREVIEW_SECOND_FESTIVAL;
  const secondRows = BADGES.filter((badge) => slugSet.has(badge.slug)).map((badge) => ({
    user_id: userId,
    festival_year: second.year,
    festival_slug: second.slug,
    festival_name: second.name,
    slug: badge.slug,
    image_path: badge.imagePath,
    label_key: badge.labelKey,
  }));
  return [...badgeConfigsToHistoryRows(userId, samples, festivalYear), ...secondRows];
}
