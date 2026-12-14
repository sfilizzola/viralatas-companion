import { useState } from 'react';
import { useActiveFestival } from '../../hooks/useActiveFestival';
import { festivalsRepository } from '../../repositories/festivals';
import { now } from '../../services/time';
import { Modal } from '../../ui';
import type { Festival } from '../../types';
import styles from '../../pages/ProfilePage.module.css';

type CloseFestivalSectionProps = Readonly<{
  t: (key: string, values?: Record<string, string | number>) => string;
}>;

function errorKey(err: unknown): string {
  const raw = (err as { message?: unknown } | null | undefined)?.message;
  const message = typeof raw === 'string' ? raw : '';
  switch (message) {
    case 'festival_not_ended':
      return 'closeFestivalErrorNotEnded';
    case 'badges_not_consolidated':
      return 'closeFestivalErrorNotConsolidated';
    case 'offline':
      return 'closeFestivalErrorOffline';
    default:
      return 'closeFestivalErrorGeneric';
  }
}

export default function CloseFestivalSection({ t }: CloseFestivalSectionProps) {
  const { catalog, closedCatalog } = useActiveFestival();
  const [pending, setPending] = useState<Festival | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const current = now();
  const ended = catalog.filter((f) => new Date(f.ends_at) < current);

  async function run(festival: Festival, action: 'close' | 'reopen') {
    setBusyId(festival.id);
    setError(null);
    try {
      if (action === 'close') await festivalsRepository.closeFestival(festival.id);
      else await festivalsRepository.reopenFestival(festival.id);
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirm() {
    const festival = pending;
    setPending(null);
    if (festival) await run(festival, 'close');
  }

  return (
    <div className={styles.liveBandTestSection}>
      <h4 className={styles.liveBandTestSectionTitle}>{t('closeFestivalTitle')}</h4>
      <p className={styles.liveBandTestDescription}>{t('closeFestivalDescription')}</p>

      {error && <p className={styles.metalPlaceError}>{error}</p>}

      {ended.map((festival) => (
        <div key={festival.id} className={styles.consolidateForceRow}>
          <span>{festival.name}</span>
          <button
            type="button"
            className={styles.saveButton}
            disabled={busyId !== null}
            onClick={() => setPending(festival)}
          >
            {t('closeFestivalAction')}
          </button>
        </div>
      ))}

      {closedCatalog.length > 0 && (
        <>
          <h4 className={styles.liveBandTestSectionTitle}>{t('closeFestivalClosedHeading')}</h4>
          {closedCatalog.map((festival) => (
            <div key={festival.id} className={styles.consolidateForceRow}>
              <span>{festival.name}</span>
              <button
                type="button"
                className={styles.pfSignOutBtn}
                disabled={busyId !== null}
                onClick={() => void run(festival, 'reopen')}
              >
                {t('closeFestivalReopen')}
              </button>
            </div>
          ))}
        </>
      )}

      {pending && (
        <Modal onClose={() => setPending(null)}>
          <h3 className={styles.consolidateModalTitle}>
            {t('closeFestivalModalTitle', { name: pending.name })}
          </h3>
          <p className={styles.liveBandTestDescription}>{t('closeFestivalDescription')}</p>
          <div className={styles.consolidateModalActions}>
            <button type="button" className={styles.saveButton} onClick={() => void handleConfirm()}>
              {t('closeFestivalConfirm')}
            </button>
            <button type="button" className={styles.pfSignOutBtn} onClick={() => setPending(null)}>
              {t('close')}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
