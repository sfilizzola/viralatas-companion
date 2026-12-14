import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  clearActiveFestivalId,
  getActiveFestivalId,
  loadFestivalCatalog,
  loadFestivalMemberships,
} from '../../lib/db/festivals';
import { FESTIVAL_CATALOG_CHANGED_EVENT } from '../../lib/db/events';
import { useAuth } from '../../hooks/useAuth';
import { festivalsRepository } from '../../repositories/festivals';
import { closedFestivals, isClosed, openFestivals } from '../../lib/festivalClosure';
import type { Festival, FestivalFeatures, FestivalMembership } from '../../types';

export type ActiveFestivalContextValue = {
  festival: Festival | null;
  features: FestivalFeatures;
  memberships: FestivalMembership[];
  catalog: Festival[];
  /** Closed Festivals (memberships stay; no Active Festival allowed). */
  closedCatalog: Festival[];
  setActive: (festivalId: string) => Promise<void>;
  optIn: (festivalId: string) => Promise<void>;
  optOut: (festivalId: string) => Promise<void>;
  ready: boolean;
  activeFestivalId: string | null;
};

const DEFAULT_VALUE: ActiveFestivalContextValue = {
  festival: null,
  features: {},
  memberships: [],
  catalog: [],
  closedCatalog: [],
  setActive: async () => {},
  optIn: async () => {},
  optOut: async () => {},
  ready: false,
  activeFestivalId: null,
};

export const ActiveFestivalContext = createContext<ActiveFestivalContextValue>(DEFAULT_VALUE);

export function ActiveFestivalProvider({ children }: Readonly<{ children: ReactNode }>) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [ready, setReady] = useState(false);
  const [fullCatalog, setFullCatalog] = useState<Festival[]>([]);
  const [memberships, setMemberships] = useState<FestivalMembership[]>([]);
  const [activeFestivalId, setActiveFestivalIdState] = useState<string | null>(null);
  /** Prevents re-entrant pack switch while hydrate is already reconciling server active id. */
  const reconcilingActiveRef = useRef(false);

  const hydrate = useCallback(async (uid: string) => {
    let activeId = await getActiveFestivalId();
    // Offline-first: seed from IDB before (or instead of) network sync.
    let nextCatalog = await loadFestivalCatalog();
    let nextMemberships = await loadFestivalMemberships();

    try {
      [nextCatalog, nextMemberships] = await Promise.all([
        festivalsRepository.syncCatalog(),
        festivalsRepository.syncMyMemberships(uid),
      ]);
    } catch {
      // Offline / sync failure — keep IDB catalog + memberships.
    }

    try {
      if (await festivalsRepository.purgeIfActiveClosed(uid, nextCatalog)) {
        activeId = null;
      }
    } catch {
      // Keep local pack; next hydrate retries.
    }

    if (
      typeof navigator !== 'undefined' &&
      navigator.onLine &&
      !reconcilingActiveRef.current
    ) {
      try {
        const serverId = await festivalsRepository.fetchServerActiveFestivalId(uid);
        const serverFestival = serverId ? nextCatalog.find((f) => f.id === serverId) : undefined;
        const serverClosed = serverFestival !== undefined && isClosed(serverFestival);
        const localFestival = activeId ? nextCatalog.find((f) => f.id === activeId) : undefined;
        const localClosed = localFestival !== undefined && isClosed(localFestival);
        if (serverClosed || localClosed) {
          // A closed Festival cannot be active, and a closed local active id is owned by
          // the purge (it must flush queued writes first): do not reconcile here.
        } else if (serverId !== activeId) {
          if (serverId) {
            reconcilingActiveRef.current = true;
            try {
              // Full pack switch — do not meta-only update (would orphan empty pack).
              await festivalsRepository.setActiveFestival(uid, serverId);
              activeId = serverId;
            } finally {
              reconcilingActiveRef.current = false;
            }
          } else {
            await clearActiveFestivalId();
            activeId = null;
          }
        }
      } catch {
        // Keep IDB active id if server reconcile / pack switch fails.
        reconcilingActiveRef.current = false;
      }
    }

    setFullCatalog(nextCatalog);
    setMemberships(nextMemberships);
    setActiveFestivalIdState(activeId);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!userId) {
      setFullCatalog([]);
      setMemberships([]);
      setActiveFestivalIdState(null);
      setReady(true);
      return;
    }

    setReady(false);
    let cancelled = false;
    void hydrate(userId).catch(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, hydrate]);

  useEffect(() => {
    const refreshCatalog = () => {
      void loadFestivalCatalog().then(setFullCatalog);
    };
    window.addEventListener(FESTIVAL_CATALOG_CHANGED_EVENT, refreshCatalog);
    return () => window.removeEventListener(FESTIVAL_CATALOG_CHANGED_EVENT, refreshCatalog);
  }, []);

  const setActive = useCallback(
    async (festivalId: string) => {
      if (!userId) return;
      await festivalsRepository.setActiveFestival(userId, festivalId);
      await hydrate(userId);
    },
    [userId, hydrate],
  );

  const optIn = useCallback(
    async (festivalId: string) => {
      if (!userId) return;
      await festivalsRepository.optIn(userId, festivalId);
      await hydrate(userId);
    },
    [userId, hydrate],
  );

  const optOut = useCallback(
    async (festivalId: string) => {
      if (!userId) return;
      await festivalsRepository.optOut(userId, festivalId);
      await hydrate(userId);
    },
    [userId, hydrate],
  );

  const catalog = useMemo(() => openFestivals(fullCatalog), [fullCatalog]);
  const closedCatalog = useMemo(() => closedFestivals(fullCatalog), [fullCatalog]);

  const festival = useMemo(
    () => (activeFestivalId ? (fullCatalog.find((f) => f.id === activeFestivalId) ?? null) : null),
    [fullCatalog, activeFestivalId],
  );

  const features = festival?.features ?? {};

  const contextValue = useMemo(
    () => ({
      festival,
      features,
      memberships,
      catalog,
      closedCatalog,
      setActive,
      optIn,
      optOut,
      ready,
      activeFestivalId,
    }),
    [festival, features, memberships, catalog, closedCatalog, setActive, optIn, optOut, ready, activeFestivalId],
  );

  return (
    <ActiveFestivalContext.Provider value={contextValue}>
      {children}
    </ActiveFestivalContext.Provider>
  );
}
