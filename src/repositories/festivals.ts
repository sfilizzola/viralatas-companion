import {
  clearActiveFestivalId,
  clearActiveFestivalPack,
  countPendingFestivalQueueItems,
  getActiveFestivalId,
  saveFestivalCatalog,
  saveFestivalMemberships,
  setActiveFestivalCacheVersion,
  setActiveFestivalId,
} from '../lib/db/festivals';
import { supabase } from '../lib/supabase';
import { isClosed } from '../lib/festivalClosure';
import type { Festival, FestivalMembership } from '../types';
import { announcementsRepository } from './announcements';
import { bandsRepository } from './bands';
import { missedRepository } from './missed';
import { picksRepository } from './picks';
import { ratingsRepository } from './ratings';
import { reactionsRepository } from './reactions';
import { usersRepository } from './users';

function asFestival(row: Record<string, unknown>): Festival {
  return {
    id: row.id as string,
    slug: row.slug as string,
    name: row.name as string,
    timezone: row.timezone as string,
    starts_at: row.starts_at as string,
    ends_at: row.ends_at as string,
    features: (row.features ?? {}) as Festival['features'],
    cache_version: row.cache_version as string,
    closed_at: (row.closed_at ?? null) as string | null,
  };
}

async function syncCatalog(): Promise<Festival[]> {
  const { data, error } = await supabase.from('festivals').select('*');
  if (error) throw error;
  const catalog = (data ?? []).map((row) => asFestival(row as Record<string, unknown>));
  await saveFestivalCatalog(catalog);
  return catalog;
}

async function callFestivalRpc(name: 'close_festival' | 'reopen_festival', festivalId: string): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('offline');
  }
  const { error } = await supabase.rpc(name, { p_festival_id: festivalId });
  if (error) throw error;
  await syncCatalog();
}

async function closeFestival(festivalId: string): Promise<void> {
  await callFestivalRpc('close_festival', festivalId);
}

async function reopenFestival(festivalId: string): Promise<void> {
  await callFestivalRpc('reopen_festival', festivalId);
}

async function setRunningOrder(festivalId: string, enabled: boolean): Promise<Festival> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('offline');
  }
  const catalog = await syncCatalog();
  const current = catalog.find((festival) => festival.id === festivalId);
  if (!current) throw new Error('Festival not in catalog');
  const cache_version = new Date().toISOString();
  const features = { ...current.features, running_order: enabled };
  const { data, error } = await supabase
    .from('festivals')
    .update({ features, cache_version })
    .eq('id', festivalId)
    .select('*')
    .single();
  if (error) throw error;
  const updated = asFestival(data as Record<string, unknown>);
  const next = catalog.map((festival) => (festival.id === festivalId ? updated : festival));
  await saveFestivalCatalog(next);
  await setActiveFestivalCacheVersion(cache_version);
  return updated;
}

/** Server `users.active_festival_id` — source of truth when online. */
async function fetchServerActiveFestivalId(userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('users')
    .select('active_festival_id')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as { active_festival_id: string | null } | null)?.active_festival_id ?? null;
}

async function syncMyMemberships(userId: string): Promise<FestivalMembership[]> {
  const { data, error } = await supabase
    .from('festival_memberships')
    .select('*')
    .eq('user_id', userId);
  if (error) throw error;
  const memberships = (data ?? []) as FestivalMembership[];
  await saveFestivalMemberships(memberships);
  return memberships;
}

async function optIn(userId: string, festivalId: string): Promise<void> {
  const { error } = await supabase.from('festival_memberships').insert({
    user_id: userId,
    festival_id: festivalId,
  });
  if (error) throw error;
}

async function optOut(userId: string, festivalId: string): Promise<void> {
  const { error } = await supabase
    .from('festival_memberships')
    .delete()
    .eq('user_id', userId)
    .eq('festival_id', festivalId);
  if (error) throw error;

  const activeId = await getActiveFestivalId();
  if (activeId === festivalId) {
    await clearActiveFestivalId();
    const { error: userError } = await supabase
      .from('users')
      .update({ active_festival_id: null })
      .eq('id', userId);
    if (userError) throw userError;
  }
}

async function loadActivePack(userId: string, festivalId: string): Promise<void> {
  await Promise.all([
    bandsRepository.sync(festivalId),
    picksRepository.syncCrewFromRemote(festivalId),
    announcementsRepository.sync(festivalId),
    reactionsRepository.syncFromRemote(festivalId),
    missedRepository.syncFromRemote(userId, festivalId),
    ratingsRepository.syncCrewFromRemote(festivalId),
    usersRepository.syncCrew(festivalId),
  ]);
}

async function setActiveFestival(userId: string, festivalId: string): Promise<void> {
  const { data: membership, error: membershipError } = await supabase
    .from('festival_memberships')
    .select('*')
    .eq('user_id', userId)
    .eq('festival_id', festivalId)
    .maybeSingle();
  if (membershipError) throw membershipError;
  if (!membership) {
    throw new Error('Not a festival member');
  }

  const { data: festival, error: festivalError } = await supabase
    .from('festivals')
    .select('*')
    .eq('id', festivalId)
    .single();
  if (festivalError) throw festivalError;

  if ((festival as { closed_at?: string | null } | null)?.closed_at) {
    throw new Error('Festival is closed');
  }

  await clearActiveFestivalPack();

  const { error: userError } = await supabase
    .from('users')
    .update({ active_festival_id: festivalId })
    .eq('id', userId);
  if (userError) throw userError;

  const cacheVersion = (festival as { cache_version?: string } | null)?.cache_version ?? '1';
  await setActiveFestivalId(festivalId);
  await setActiveFestivalCacheVersion(cacheVersion);
  await loadActivePack(userId, festivalId);
}

/**
 * Drop the local pack when the Active Festival has been closed. Only runs online and
 * after offline queues flush (never drops queued writes). Returns true if purged.
 * syncCoordinator is imported lazily: it imports the repositories index, which
 * re-exports this module (import cycle otherwise).
 */
async function purgeIfActiveClosed(userId: string, catalog: Festival[]): Promise<boolean> {
  const activeId = await getActiveFestivalId();
  if (!activeId) return false;
  const active = catalog.find((festival) => festival.id === activeId);
  if (!active || !isClosed(active)) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;

  try {
    const { runReconnectSync } = await import('../lib/syncCoordinator');
    await runReconnectSync(userId);
    // flush resolves even when items fail and stay queued: never wipe unsent writes.
    if ((await countPendingFestivalQueueItems()) > 0) return false;
  } catch {
    return false;
  }

  await clearActiveFestivalPack();
  await clearActiveFestivalId();
  // Best-effort: local state is already cleared; hydrate reconciles a stale server id.
  try {
    await supabase.from('users').update({ active_festival_id: null }).eq('id', userId);
  } catch {
    // ignore
  }
  return true;
}

export const festivalsRepository = {
  purgeIfActiveClosed,
  syncCatalog,
  setRunningOrder,
  closeFestival,
  reopenFestival,
  syncMyMemberships,
  fetchServerActiveFestivalId,
  optIn,
  optOut,
  setActiveFestival,
  loadActivePack,
};
