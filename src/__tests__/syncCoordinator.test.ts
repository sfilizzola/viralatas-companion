import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_FESTIVAL_ID } from './helpers/testFestival';

const mocks = vi.hoisted(() => ({
  mockGetActiveFestivalId: vi.fn().mockResolvedValue('wacken-2026'),
  mockSetActiveFestivalId: vi.fn().mockResolvedValue(undefined),
  mockFrom: vi.fn(),
  mockLoadFestivalCatalog: vi.fn().mockResolvedValue([]),
}));

vi.mock('../lib/db', () => ({
  getActiveFestivalId: mocks.mockGetActiveFestivalId,
  setActiveFestivalId: mocks.mockSetActiveFestivalId,
  loadFestivalCatalog: mocks.mockLoadFestivalCatalog,
}));

vi.mock('../lib/supabase', () => ({
  supabase: { from: mocks.mockFrom },
}));

vi.mock('../repositories', () => ({
  picksRepository: {
    flushOfflineQueue: vi.fn().mockResolvedValue(0),
    syncCrewFromRemote: vi.fn().mockResolvedValue(undefined),
  },
  presenceRepository: {
    flushOfflineQueue: vi.fn().mockResolvedValue(0),
    syncCrewFromRemote: vi.fn().mockResolvedValue(undefined),
  },
  announcementsRepository: {
    flushOfflineQueue: vi.fn().mockResolvedValue(0),
    sync: vi.fn().mockResolvedValue(undefined),
  },
  duckRepository: {
    flushOfflineQueue: vi.fn().mockResolvedValue(0),
  },
  missedRepository: {
    flushOfflineQueue: vi.fn().mockResolvedValue(0),
    syncFromRemote: vi.fn().mockResolvedValue(undefined),
  },
  ratingsRepository: {
    flushOfflineQueue: vi.fn().mockResolvedValue(0),
    syncCrewFromRemote: vi.fn().mockResolvedValue(undefined),
  },
  reactionsRepository: {
    flushOfflineQueue: vi.fn().mockResolvedValue(0),
    syncFromRemote: vi.fn().mockResolvedValue(undefined),
  },
  usersRepository: {
    syncCrew: vi.fn().mockResolvedValue(undefined),
  },
  bandsRepository: {
    sync: vi.fn().mockResolvedValue(undefined),
  },
}));

import { runReconnectSync } from '../lib/syncCoordinator';
import {
  announcementsRepository,
  bandsRepository,
  duckRepository,
  missedRepository,
  picksRepository,
  presenceRepository,
  ratingsRepository,
  reactionsRepository,
  usersRepository,
} from '../repositories';

const userId = 'user-coordinator-test';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.mockGetActiveFestivalId.mockResolvedValue(TEST_FESTIVAL_ID);
  mocks.mockSetActiveFestivalId.mockResolvedValue(undefined);
  mocks.mockLoadFestivalCatalog.mockResolvedValue([]);
  vi.mocked(picksRepository.flushOfflineQueue).mockResolvedValue(0);
  vi.mocked(presenceRepository.flushOfflineQueue).mockResolvedValue(0);
  vi.mocked(announcementsRepository.flushOfflineQueue).mockResolvedValue(0);
  vi.mocked(duckRepository.flushOfflineQueue).mockResolvedValue(0);
  vi.mocked(missedRepository.flushOfflineQueue).mockResolvedValue(0);
  vi.mocked(ratingsRepository.flushOfflineQueue).mockResolvedValue(0);
  vi.mocked(reactionsRepository.flushOfflineQueue).mockResolvedValue(0);
});

describe('runReconnectSync', () => {
  it('flushes all offline queues before pulling remote data', async () => {
    const callOrder: string[] = [];

    vi.mocked(picksRepository.flushOfflineQueue).mockImplementation(async () => {
      callOrder.push('flush-picks');
      return 2;
    });
    vi.mocked(presenceRepository.flushOfflineQueue).mockImplementation(async () => {
      callOrder.push('flush-presence');
      return 1;
    });
    vi.mocked(announcementsRepository.flushOfflineQueue).mockImplementation(async () => {
      callOrder.push('flush-announcements');
      return 0;
    });
    vi.mocked(duckRepository.flushOfflineQueue).mockImplementation(async () => {
      callOrder.push('flush-duck');
      return 1;
    });
    vi.mocked(missedRepository.flushOfflineQueue).mockImplementation(async () => {
      callOrder.push('flush-missed');
      return 0;
    });
    vi.mocked(ratingsRepository.flushOfflineQueue).mockImplementation(async () => {
      callOrder.push('flush-ratings');
      return 1;
    });
    vi.mocked(reactionsRepository.flushOfflineQueue).mockImplementation(async () => {
      callOrder.push('flush-reactions');
      return 2;
    });
    vi.mocked(announcementsRepository.sync).mockImplementation(async () => {
      callOrder.push('pull-announcements');
    });
    vi.mocked(reactionsRepository.syncFromRemote).mockImplementation(async () => {
      callOrder.push('pull-reactions');
    });
    vi.mocked(picksRepository.syncCrewFromRemote).mockImplementation(async () => {
      callOrder.push('pull-picks');
    });
    vi.mocked(usersRepository.syncCrew).mockImplementation(async () => {
      callOrder.push('pull-users');
    });
    vi.mocked(presenceRepository.syncCrewFromRemote).mockImplementation(async () => {
      callOrder.push('pull-presence');
    });
    vi.mocked(missedRepository.syncFromRemote).mockImplementation(async () => {
      callOrder.push('pull-missed');
    });
    vi.mocked(ratingsRepository.syncCrewFromRemote).mockImplementation(async () => {
      callOrder.push('pull-ratings');
    });
    vi.mocked(bandsRepository.sync).mockImplementation(async () => {
      callOrder.push('pull-bands');
    });

    const flushed = await runReconnectSync(userId);

    expect(flushed).toBe(7);
    expect(callOrder.indexOf('flush-picks')).toBeLessThan(callOrder.indexOf('pull-picks'));
    expect(callOrder.indexOf('flush-announcements')).toBeLessThan(callOrder.indexOf('flush-reactions'));
    expect(callOrder.indexOf('flush-reactions')).toBeLessThan(callOrder.indexOf('pull-announcements'));
    expect(callOrder.indexOf('pull-announcements')).toBeLessThan(callOrder.indexOf('pull-reactions'));
    expect(callOrder.indexOf('pull-reactions')).toBeLessThan(callOrder.indexOf('pull-picks'));
  });

  it('passes active festival id to festival-scoped flush and pull methods', async () => {
    vi.mocked(picksRepository.flushOfflineQueue).mockResolvedValue(1);
    vi.mocked(reactionsRepository.flushOfflineQueue).mockResolvedValue(1);

    await runReconnectSync(userId);

    expect(picksRepository.flushOfflineQueue).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
    expect(announcementsRepository.flushOfflineQueue).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
    expect(announcementsRepository.sync).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
    expect(reactionsRepository.syncFromRemote).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
    expect(bandsRepository.sync).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
    expect(picksRepository.syncCrewFromRemote).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
    expect(usersRepository.syncCrew).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
    expect(missedRepository.syncFromRemote).toHaveBeenCalledWith(userId, TEST_FESTIVAL_ID);
    expect(ratingsRepository.syncCrewFromRemote).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
  });

  it('hydrates active festival from users.active_festival_id when IDB meta is empty', async () => {
    mocks.mockGetActiveFestivalId.mockResolvedValue(null);
    const mockMaybeSingle = vi.fn().mockResolvedValue({
      data: { active_festival_id: TEST_FESTIVAL_ID },
      error: null,
    });
    const mockEq = vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
    const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
    mocks.mockFrom.mockReturnValue({ select: mockSelect });

    await runReconnectSync(userId);

    expect(mocks.mockFrom).toHaveBeenCalledWith('users');
    expect(mocks.mockSetActiveFestivalId).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
    expect(picksRepository.flushOfflineQueue).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
    expect(bandsRepository.sync).toHaveBeenCalledWith(TEST_FESTIVAL_ID);
  });

  it('calls all flush and pull repository methods', async () => {
    vi.mocked(picksRepository.flushOfflineQueue).mockResolvedValue(1);
    vi.mocked(reactionsRepository.flushOfflineQueue).mockResolvedValue(1);

    await runReconnectSync(userId);

    expect(picksRepository.flushOfflineQueue).toHaveBeenCalledOnce();
    expect(presenceRepository.flushOfflineQueue).toHaveBeenCalledOnce();
    expect(announcementsRepository.flushOfflineQueue).toHaveBeenCalledOnce();
    expect(duckRepository.flushOfflineQueue).toHaveBeenCalledOnce();
    expect(missedRepository.flushOfflineQueue).toHaveBeenCalledOnce();
    expect(ratingsRepository.flushOfflineQueue).toHaveBeenCalledOnce();
    expect(reactionsRepository.flushOfflineQueue).toHaveBeenCalledOnce();
    expect(announcementsRepository.sync).toHaveBeenCalledOnce();
    expect(reactionsRepository.syncFromRemote).toHaveBeenCalledOnce();
    expect(bandsRepository.sync).toHaveBeenCalledOnce();
    expect(picksRepository.syncCrewFromRemote).toHaveBeenCalledOnce();
    expect(usersRepository.syncCrew).toHaveBeenCalledOnce();
    expect(presenceRepository.syncCrewFromRemote).toHaveBeenCalledOnce();
    expect(missedRepository.syncFromRemote).toHaveBeenCalledWith(userId, TEST_FESTIVAL_ID);
    expect(ratingsRepository.syncCrewFromRemote).toHaveBeenCalledOnce();
  });

  it('returns zero when no queue items were flushed', async () => {
    const flushed = await runReconnectSync(userId);
    expect(flushed).toBe(0);
  });
});

function mockServerActive(id: string | null) {
  mocks.mockGetActiveFestivalId.mockResolvedValue(null);
  mocks.mockFrom.mockReturnValue({
    select: () => ({
      eq: () => ({
        maybeSingle: () => Promise.resolve({ data: { active_festival_id: id }, error: null }),
      }),
    }),
  });
}

const BASE_FESTIVAL = {
  slug: 's',
  name: 'N',
  timezone: 'UTC',
  starts_at: '2027-01-01T00:00:00Z',
  ends_at: '2027-01-02T00:00:00Z',
  features: {},
  cache_version: '1',
};

describe('runReconnectSync resolving the server active festival', () => {
  it('ignores a closed server active id: not stored, no festival-scoped pull', async () => {
    mockServerActive('fest-closed');
    mocks.mockLoadFestivalCatalog.mockResolvedValue([
      { ...BASE_FESTIVAL, id: 'fest-closed', closed_at: '2026-09-01T00:00:00Z' },
    ]);
    await runReconnectSync(userId);
    expect(mocks.mockSetActiveFestivalId).not.toHaveBeenCalled();
    expect(bandsRepository.sync).toHaveBeenCalledWith(undefined);
    expect(picksRepository.flushOfflineQueue).toHaveBeenCalledWith(undefined);
  });

  it('keeps an open server active id', async () => {
    mockServerActive('fest-open');
    mocks.mockLoadFestivalCatalog.mockResolvedValue([
      { ...BASE_FESTIVAL, id: 'fest-open', closed_at: null },
    ]);
    await runReconnectSync(userId);
    expect(mocks.mockSetActiveFestivalId).toHaveBeenCalledWith('fest-open');
    expect(bandsRepository.sync).toHaveBeenCalledWith('fest-open');
  });

  it('keeps the server active id when the catalog is empty/unknown', async () => {
    mockServerActive('fest-x');
    await runReconnectSync(userId);
    expect(mocks.mockSetActiveFestivalId).toHaveBeenCalledWith('fest-x');
    expect(bandsRepository.sync).toHaveBeenCalledWith('fest-x');
  });
});

describe('runReconnectSync single-flight', () => {
  it('shares one run between concurrent callers', async () => {
    let release!: (n: number) => void;
    vi.mocked(picksRepository.flushOfflineQueue).mockImplementation(
      () => new Promise<number>((resolve) => (release = resolve)),
    );
    const a = runReconnectSync(userId);
    const b = runReconnectSync(userId);
    await vi.waitFor(() => expect(picksRepository.flushOfflineQueue).toHaveBeenCalled());
    release(3);
    expect(await a).toBe(3);
    expect(await b).toBe(3);
    expect(picksRepository.flushOfflineQueue).toHaveBeenCalledTimes(1);
    expect(bandsRepository.sync).toHaveBeenCalledTimes(1);
  });

  it('runs again after settling, including after a rejection', async () => {
    vi.mocked(picksRepository.flushOfflineQueue).mockRejectedValueOnce(new Error('boom'));
    await expect(runReconnectSync(userId)).rejects.toThrow('boom');
    expect(await runReconnectSync(userId)).toBe(0);
    expect(await runReconnectSync(userId)).toBe(0);
    expect(picksRepository.flushOfflineQueue).toHaveBeenCalledTimes(3);
  });
});
