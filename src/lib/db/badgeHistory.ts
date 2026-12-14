import type { UserBadgeHistory } from '../../types';
import { getDB } from './connection';
import { BADGE_HISTORY_CHANGED_EVENT } from './events';

export function legacyFestivalSlug(year: number): string {
  return `wacken-${year}`;
}

export function legacyFestivalName(year: number): string {
  return `Wacken ${year}`;
}

export function normalizeBadgeHistoryRow(
  row: Partial<UserBadgeHistory> &
    Pick<UserBadgeHistory, 'user_id' | 'festival_year' | 'slug' | 'image_path' | 'label_key'>,
): UserBadgeHistory {
  return {
    ...row,
    festival_slug: row.festival_slug || legacyFestivalSlug(row.festival_year),
    festival_name: row.festival_name || legacyFestivalName(row.festival_year),
  };
}

function emitBadgeHistoryChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(BADGE_HISTORY_CHANGED_EVENT));
  }
}

export async function loadUserBadgeHistory(userId: string): Promise<UserBadgeHistory[]> {
  const db = await getDB();
  const rows = await db.getAllFromIndex('user_badge_history', 'by_user', userId);
  return rows.map(normalizeBadgeHistoryRow);
}

export async function replaceUserBadgeHistory(
  records: UserBadgeHistory[],
  userId: string,
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('user_badge_history', 'readwrite');
  const existing = await tx.store.index('by_user').getAll(userId);
  await Promise.all(
    existing.map((r) => tx.store.delete([r.user_id, r.festival_slug, r.slug])),
  );
  await Promise.all(records.map((r) => tx.store.put(normalizeBadgeHistoryRow(r))));
  await tx.done;
  emitBadgeHistoryChanged();
}
