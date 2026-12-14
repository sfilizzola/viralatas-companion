import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { UserBadgeHistory } from '../types';

vi.mock('../lib/i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock('../hooks/useUserBadgeHistory', () => ({
  useUserBadgeHistory: vi.fn(),
}));

vi.mock('../components/BadgeDetailModal', () => ({
  default: ({ badge, festivalLabel }: { badge: { slug: string }; festivalLabel?: string }) => (
    <div data-testid="badge-modal" data-slug={badge.slug}>
      {festivalLabel}
    </div>
  ),
}));

import { useUserBadgeHistory } from '../hooks/useUserBadgeHistory';
import BadgeHistorySection from '../components/BadgeHistorySection';

function row(festivalSlug: string, festivalName: string, year: number, slug: string): UserBadgeHistory {
  return {
    user_id: 'user-1',
    festival_year: year,
    festival_slug: festivalSlug,
    festival_name: festivalName,
    slug,
    image_path: `/badges/${slug}.png`,
    label_key: `patch_${slug}`,
  };
}

const wacken = [row('wacken-2026', 'Wacken 2026', 2026, 'mosh'), row('wacken-2026', 'Wacken 2026', 2026, 'early')];
const hellfest = [row('hellfest-2027', 'Hellfest 2027', 2027, 'pit')];

function mockHistory(rows: UserBadgeHistory[], loading = false) {
  vi.mocked(useUserBadgeHistory).mockReturnValue({ rows, loading });
}

function toggle() {
  return screen.getByRole('button', { name: 'badgeHistoryToggle' });
}

function patchButtons() {
  return screen.queryAllByRole('button', { name: /^patch_/ });
}

describe('BadgeHistorySection', () => {
  beforeEach(() => vi.clearAllMocks());

  it('(a) renders nothing while loading or with zero rows', () => {
    mockHistory(wacken, true);
    const { container, rerender } = render(<BadgeHistorySection userId="user-1" />);
    expect(container).toBeEmptyDOMElement();

    mockHistory([]);
    rerender(<BadgeHistorySection userId="user-1" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('(b) starts collapsed with no wall patches', () => {
    mockHistory([...wacken, ...hellfest]);
    render(<BadgeHistorySection userId="user-1" />);
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(patchButtons()).toHaveLength(0);
  });

  it('(c) expands on header click and shows one patch per row', () => {
    mockHistory([...wacken, ...hellfest]);
    render(<BadgeHistorySection userId="user-1" />);
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(patchButtons()).toHaveLength(3);
  });

  it('(d) shows ALL plus one chip per festival and filters by chip', () => {
    mockHistory([...wacken, ...hellfest]);
    render(<BadgeHistorySection userId="user-1" />);
    fireEvent.click(toggle());

    const chips = within(screen.getByRole('group', { name: 'badgeHistoryFilterLabel' }));
    const chipButtons = chips.getAllByRole('button');
    expect(chipButtons).toHaveLength(3);
    expect(chipButtons[0]).toHaveAccessibleName(/badgeHistoryAll/);
    expect(chipButtons[0]).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(chips.getByRole('button', { name: /Wacken 2026/ }));
    expect(chips.getByRole('button', { name: /Wacken 2026/ })).toHaveAttribute('aria-pressed', 'true');
    expect(patchButtons().map((b) => b.getAttribute('aria-label'))).toEqual(['patch_mosh', 'patch_early']);
  });

  it('(e) hides the chip row when only one festival exists', () => {
    mockHistory(wacken);
    render(<BadgeHistorySection userId="user-1" />);
    fireEvent.click(toggle());
    expect(screen.queryByRole('group', { name: 'badgeHistoryFilterLabel' })).toBeNull();
    expect(patchButtons()).toHaveLength(2);
  });

  it('(f) falls back to ALL when the selected festival disappears', () => {
    mockHistory([...wacken, ...hellfest, row('summer-2025', 'Summer Breeze 2025', 2025, 'rain')]);
    const { rerender } = render(<BadgeHistorySection userId="user-1" />);
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole('button', { name: /Hellfest 2027/ }));
    expect(patchButtons()).toHaveLength(1);

    mockHistory([...wacken, row('summer-2025', 'Summer Breeze 2025', 2025, 'rain')]);
    rerender(<BadgeHistorySection userId="user-1" />);
    expect(patchButtons()).toHaveLength(3);
    expect(screen.getByRole('button', { name: /badgeHistoryAll/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('(g) opens the modal with the festival label of the tapped patch', () => {
    mockHistory([...wacken, ...hellfest]);
    render(<BadgeHistorySection userId="user-1" />);
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole('button', { name: 'patch_pit' }));
    const modal = screen.getByTestId('badge-modal');
    expect(modal).toHaveAttribute('data-slug', 'pit');
    expect(modal).toHaveTextContent('Hellfest 2027');
  });
});
