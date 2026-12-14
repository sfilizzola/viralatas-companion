import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import type { Festival, FestivalMembership } from '../types';

const USER_ID = 'user-1';

const OPEN_A: Festival = {
  id: 'fest-a',
  slug: 'a',
  name: 'A',
  timezone: 'Europe/Berlin',
  starts_at: '2027-07-28T00:00:00+02:00',
  ends_at: '2027-08-01T03:00:00+02:00',
  features: {},
  cache_version: '1',
  closed_at: null,
};
const CLOSED_B: Festival = { ...OPEN_A, id: 'fest-b', slug: 'b', name: 'B', closed_at: '2026-09-01T00:00:00Z' };
const MEMBERSHIP_B: FestivalMembership = {
  user_id: USER_ID,
  festival_id: 'fest-b',
  opted_in_at: '2026-08-01T12:00:00Z',
};

const mocks = vi.hoisted(() => ({
  syncCatalog: vi.fn(),
  syncMyMemberships: vi.fn(),
  setActiveFestival: vi.fn(),
  getActiveFestivalId: vi.fn(),
  clearActiveFestivalId: vi.fn(),
  loadFestivalCatalog: vi.fn(),
  loadFestivalMemberships: vi.fn(),
  fetchServerActiveFestivalId: vi.fn(),
  purgeIfActiveClosed: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock('../hooks/useAuth', () => ({ useAuth: () => mocks.useAuth() }));

vi.mock('../repositories/festivals', () => ({
  festivalsRepository: {
    syncCatalog: mocks.syncCatalog,
    syncMyMemberships: mocks.syncMyMemberships,
    optIn: vi.fn(),
    optOut: vi.fn(),
    setActiveFestival: mocks.setActiveFestival,
    fetchServerActiveFestivalId: mocks.fetchServerActiveFestivalId,
    purgeIfActiveClosed: mocks.purgeIfActiveClosed,
  },
}));

vi.mock('../lib/db/festivals', () => ({
  getActiveFestivalId: mocks.getActiveFestivalId,
  clearActiveFestivalId: mocks.clearActiveFestivalId,
  loadFestivalCatalog: mocks.loadFestivalCatalog,
  loadFestivalMemberships: mocks.loadFestivalMemberships,
}));

import { ActiveFestivalProvider } from '../components/festival/ActiveFestivalProvider';
import { useActiveFestival } from '../hooks/useActiveFestival';

function wrapper({ children }: { children: ReactNode }) {
  return createElement(ActiveFestivalProvider, null, children);
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  mocks.useAuth.mockReturnValue({ user: { id: USER_ID } });
  mocks.getActiveFestivalId.mockResolvedValue('fest-b');
  mocks.clearActiveFestivalId.mockResolvedValue(undefined);
  mocks.loadFestivalCatalog.mockResolvedValue([]);
  mocks.loadFestivalMemberships.mockResolvedValue([]);
  mocks.syncCatalog.mockResolvedValue([OPEN_A, CLOSED_B]);
  mocks.syncMyMemberships.mockResolvedValue([MEMBERSHIP_B]);
  mocks.fetchServerActiveFestivalId.mockResolvedValue(null);
  mocks.setActiveFestival.mockResolvedValue(undefined);
  mocks.purgeIfActiveClosed.mockResolvedValue(true);
});

describe('ActiveFestivalProvider with a closed festival', () => {
  it('purges: catalog open only, closedCatalog set, no active festival, membership kept', async () => {
    const { result } = renderHook(() => useActiveFestival(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));

    expect(mocks.purgeIfActiveClosed).toHaveBeenCalledWith(USER_ID, [OPEN_A, CLOSED_B]);
    expect(result.current.catalog).toEqual([OPEN_A]);
    expect(result.current.closedCatalog).toEqual([CLOSED_B]);
    expect(result.current.activeFestivalId).toBeNull();
    expect(result.current.festival).toBeNull();
    expect(result.current.memberships).toEqual([MEMBERSHIP_B]);
  });

  it('does not switch to a closed festival the server still lists as active', async () => {
    mocks.getActiveFestivalId.mockResolvedValue(null);
    mocks.purgeIfActiveClosed.mockResolvedValue(false);
    mocks.fetchServerActiveFestivalId.mockResolvedValue('fest-b');
    const { result } = renderHook(() => useActiveFestival(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));

    expect(mocks.setActiveFestival).not.toHaveBeenCalled();
    expect(result.current.activeFestivalId).toBeNull();
  });

  it('keeps the closed festival resolved (features intact) while purge is pending', async () => {
    mocks.purgeIfActiveClosed.mockResolvedValue(false);
    const { result } = renderHook(() => useActiveFestival(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.activeFestivalId).toBe('fest-b');
    expect(result.current.festival).toEqual(CLOSED_B);
    expect(result.current.catalog).toEqual([OPEN_A]);
    expect(mocks.clearActiveFestivalId).not.toHaveBeenCalled();
  });

  it('does not clear local active id when server id is null but local festival is closed', async () => {
    mocks.purgeIfActiveClosed.mockResolvedValue(false);
    mocks.fetchServerActiveFestivalId.mockResolvedValue(null);
    const { result } = renderHook(() => useActiveFestival(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(mocks.clearActiveFestivalId).not.toHaveBeenCalled();
    expect(mocks.setActiveFestival).not.toHaveBeenCalled();
    expect(result.current.activeFestivalId).toBe('fest-b');
  });
});
