import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CloseFestivalSection from '../components/profile/CloseFestivalSection';
import type { Festival } from '../types';

const mk = (id: string, name: string, ends_at: string, closed_at: string | null = null): Festival => ({
  id,
  slug: id,
  name,
  timezone: 'Europe/Berlin',
  starts_at: '2020-01-01T00:00:00Z',
  ends_at,
  features: {},
  cache_version: 'v',
  closed_at,
});

let ctx: { catalog: Festival[]; closedCatalog: Festival[] };

vi.mock('../hooks/useActiveFestival', () => ({
  useActiveFestival: () => ctx,
}));

vi.mock('../repositories/festivals', () => ({
  festivalsRepository: {
    closeFestival: vi.fn(),
    reopenFestival: vi.fn(),
  },
}));

import { festivalsRepository } from '../repositories/festivals';

const t = (key: string) => key;

describe('CloseFestivalSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ctx = {
      catalog: [
        mk('past', 'Wacken 2026', '2026-08-02T00:00:00Z'),
        mk('future', 'Wacken 2099', '2099-08-02T00:00:00Z'),
      ],
      closedCatalog: [mk('old', 'Wacken 2025', '2025-08-02T00:00:00Z', '2025-09-01T00:00:00Z')],
    };
  });

  it('lists only ended open festivals with a close button', () => {
    render(<CloseFestivalSection t={t} />);
    expect(screen.getByText('Wacken 2026')).toBeTruthy();
    expect(screen.queryByText('Wacken 2099')).toBeNull();
    expect(screen.getAllByText('closeFestivalAction')).toHaveLength(1);
  });

  it('confirms before closing', async () => {
    vi.mocked(festivalsRepository.closeFestival).mockResolvedValue(undefined);
    render(<CloseFestivalSection t={t} />);
    fireEvent.click(screen.getByText('closeFestivalAction'));
    expect(festivalsRepository.closeFestival).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('closeFestivalConfirm'));
    await waitFor(() => expect(festivalsRepository.closeFestival).toHaveBeenCalledWith('past'));
  });

  it.each([
    ['badges_not_consolidated', 'closeFestivalErrorNotConsolidated'],
    ['festival_not_ended', 'closeFestivalErrorNotEnded'],
    ['offline', 'closeFestivalErrorOffline'],
    ['boom', 'closeFestivalErrorGeneric'],
  ])('maps %s to %s', async (message, copy) => {
    vi.mocked(festivalsRepository.closeFestival).mockRejectedValue(new Error(message));
    render(<CloseFestivalSection t={t} />);
    fireEvent.click(screen.getByText('closeFestivalAction'));
    fireEvent.click(screen.getByText('closeFestivalConfirm'));
    expect(await screen.findByText(copy)).toBeTruthy();
  });

  it.each([
    ['badges_not_consolidated', 'closeFestivalErrorNotConsolidated'],
    ['festival_not_ended', 'closeFestivalErrorNotEnded'],
    ['weird', 'closeFestivalErrorGeneric'],
  ])('maps plain-object error %s to %s', async (message, copy) => {
    vi.mocked(festivalsRepository.closeFestival).mockRejectedValue({ message });
    render(<CloseFestivalSection t={t} />);
    fireEvent.click(screen.getByText('closeFestivalAction'));
    fireEvent.click(screen.getByText('closeFestivalConfirm'));
    expect(await screen.findByText(copy)).toBeTruthy();
  });

  it('disables buttons while the RPC is pending', async () => {
    let resolve!: () => void;
    vi.mocked(festivalsRepository.closeFestival).mockReturnValue(
      new Promise<void>((r) => {
        resolve = r;
      }),
    );
    render(<CloseFestivalSection t={t} />);
    fireEvent.click(screen.getByText('closeFestivalAction'));
    fireEvent.click(screen.getByText('closeFestivalConfirm'));
    await waitFor(() => {
      expect((screen.getByText('closeFestivalAction') as HTMLButtonElement).disabled).toBe(true);
      expect((screen.getByText('closeFestivalReopen') as HTMLButtonElement).disabled).toBe(true);
    });
    resolve();
  });

  it('shows an error when reopen fails', async () => {
    vi.mocked(festivalsRepository.reopenFestival).mockRejectedValue({ message: 'not_godlike' });
    render(<CloseFestivalSection t={t} />);
    fireEvent.click(screen.getByText('closeFestivalReopen'));
    expect(await screen.findByText('closeFestivalErrorGeneric')).toBeTruthy();
  });

  it('lists closed festivals with reopen', async () => {
    vi.mocked(festivalsRepository.reopenFestival).mockResolvedValue(undefined);
    render(<CloseFestivalSection t={t} />);
    expect(screen.getByText('closeFestivalClosedHeading')).toBeTruthy();
    expect(screen.getByText('Wacken 2025')).toBeTruthy();
    fireEvent.click(screen.getByText('closeFestivalReopen'));
    await waitFor(() => expect(festivalsRepository.reopenFestival).toHaveBeenCalledWith('old'));
  });
});
