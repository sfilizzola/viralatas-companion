import { Fragment, useMemo, useState } from 'react';
import type { BadgeConfig } from '../services/badges/types';
import type { UserBadgeHistory } from '../types';
import {
  ALL_GROUPS_KEY,
  groupBadgeHistory,
  historyGroupLabel,
  historyRowToBadge,
  peekRows,
  wallRows,
  type HistoryGroup,
} from '../services/badges/historyGroups';
import { useUserBadgeHistory } from '../hooks/useUserBadgeHistory';
import { useI18n } from '../lib/i18n';
import Icon from './icons/Icon';
import BadgeDetailModal from './BadgeDetailModal';
import PatchTile from './badges/PatchTile';
import styles from './BadgeHistorySection.module.css';

type BadgeHistorySectionProps = Readonly<{
  userId: string;
}>;

type SelectedPatch = {
  badge: BadgeConfig;
  festivalLabel: string;
};

/** Chip labels; the Festival slug is appended only when two names collide. */
function chipLabels(groups: HistoryGroup[]): Map<string, string> {
  const nameCounts = new Map<string, number>();
  for (const group of groups) {
    const name = historyGroupLabel(group);
    nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }
  return new Map(
    groups.map((group) => {
      const name = historyGroupLabel(group);
      const label = (nameCounts.get(name) ?? 0) > 1 ? `${name} (${group.festivalSlug})` : name;
      return [group.key, label];
    }),
  );
}

export default function BadgeHistorySection({ userId }: BadgeHistorySectionProps) {
  const { t } = useI18n('ProfilePage');
  const { t: tBadges } = useI18n('Badges');
  const { rows, loading } = useUserBadgeHistory(userId);
  const [open, setOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string>(ALL_GROUPS_KEY);
  const [selectedPatch, setSelectedPatch] = useState<SelectedPatch | null>(null);

  const groups = useMemo(() => groupBadgeHistory(rows), [rows]);
  const labels = useMemo(() => chipLabels(groups), [groups]);

  if (loading || rows.length === 0) return null;

  // Falls back to ALL when the selected Festival is gone after a refresh.
  const activeKey = groups.some((g) => g.key === selectedKey) ? selectedKey : ALL_GROUPS_KEY;
  const showChips = groups.length > 1;
  const activeGroup = groups.find((g) => g.key === activeKey);
  const festivalCount =
    groups.length === 1
      ? t('badgeHistoryFestivalCountOne')
      : t('badgeHistoryFestivalCount', { count: groups.length });
  const peek = peekRows(groups);

  function renderPatches(patchRows: UserBadgeHistory[], festivalLabel: string) {
    return patchRows.map((row) => {
      const badge = historyRowToBadge(row);
      const label = tBadges(badge.labelKey);
      return (
        <PatchTile
          key={`${row.festival_slug}-${row.slug}`}
          badge={badge}
          animate={false}
          className={styles.wallPatch}
          ariaLabel={label}
          title={label}
          onClick={() => setSelectedPatch({ badge, festivalLabel })}
        />
      );
    });
  }

  return (
    <section className={styles.section} aria-label={t('badgeHistoryTitle')}>
      <button
        type="button"
        className={styles.headerBtn}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={t('badgeHistoryToggle')}
      >
        <span className={styles.headerText}>
          <span className={styles.titleLine}>
            <span className={styles.title}>{t('badgeHistoryTitle')}</span>
            <span className={styles.count}>· {rows.length}</span>
          </span>
          <span className={styles.festivalCount}>{festivalCount}</span>
        </span>
        <span className={styles.peek} aria-hidden="true">
          {peek.map((row) => (
            <img
              key={`${row.festival_slug}-${row.slug}`}
              src={row.image_path}
              alt=""
              className={styles.peekImg}
            />
          ))}
        </span>
        <span className={[styles.chevron, open ? styles.chevronOpen : ''].filter(Boolean).join(' ')}>
          <Icon name="chevron" size={14} />
        </span>
      </button>

      {open && (
        <div className={styles.body}>
          {showChips && (
            <div className={styles.chipRow} role="group" aria-label={t('badgeHistoryFilterLabel')}>
              <button
                type="button"
                className={styles.chip}
                aria-pressed={activeKey === ALL_GROUPS_KEY}
                onClick={() => setSelectedKey(ALL_GROUPS_KEY)}
              >
                <span className={styles.chipFace}>
                  <span className={styles.chipName}>{t('badgeHistoryAll')}</span>
                  <span className={styles.chipCount}>{rows.length}</span>
                </span>
              </button>
              {groups.map((group) => {
                const label = labels.get(group.key) ?? historyGroupLabel(group);
                return (
                  <button
                    key={group.key}
                    type="button"
                    className={styles.chip}
                    aria-pressed={activeKey === group.key}
                    onClick={() => setSelectedKey(group.key)}
                    title={label}
                  >
                    <span className={styles.chipFace}>
                      <span className={styles.chipName}>{label}</span>
                      <span className={styles.chipCount}>{group.rows.length}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className={styles.wall}>
            {activeGroup
              ? renderPatches(wallRows(groups, activeKey), historyGroupLabel(activeGroup))
              : groups.map((group) => (
                  <Fragment key={group.key}>
                    <h3 className={styles.divider}>
                      <span className={styles.dividerLabel}>{historyGroupLabel(group)}</span>
                    </h3>
                    {renderPatches(group.rows, historyGroupLabel(group))}
                  </Fragment>
                ))}
          </div>
        </div>
      )}

      {selectedPatch && (
        <BadgeDetailModal
          badge={selectedPatch.badge}
          onClose={() => setSelectedPatch(null)}
          showDescription={false}
          showZoom={false}
          festivalLabel={selectedPatch.festivalLabel}
        />
      )}
    </section>
  );
}
