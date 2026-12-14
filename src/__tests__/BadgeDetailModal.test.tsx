import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import BadgeDetailModal from '../components/BadgeDetailModal';
import type { BadgeConfig } from '../services/badges/types';

vi.mock('../lib/i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

const badge: BadgeConfig = {
  slug: 'test-badge',
  imagePath: '/badges/test.png',
  labelKey: 'test.label',
  descriptionKey: 'test.desc',
  condition: { type: 'assigned' },
  year: 2026,
};

describe('BadgeDetailModal festivalLabel', () => {
  it('renders the festival label when provided', () => {
    render(
      <BadgeDetailModal
        badge={badge}
        onClose={() => {}}
        showDescription={false}
        festivalLabel="Wacken 2026"
      />,
    );
    expect(screen.getByText('Wacken 2026')).toBeInTheDocument();
  });

  it('renders no festival label when absent', () => {
    render(<BadgeDetailModal badge={badge} onClose={() => {}} showDescription={false} />);
    expect(screen.queryByText('Wacken 2026')).not.toBeInTheDocument();
    const heading = screen.getByRole('heading', { name: 'test.label' });
    expect(heading.nextElementSibling?.tagName).not.toBe('P');
  });

  it('renders no festival element for an empty label', () => {
    render(
      <BadgeDetailModal
        badge={badge}
        onClose={() => {}}
        showDescription={false}
        festivalLabel=""
      />,
    );
    const heading = screen.getByRole('heading', { name: 'test.label' });
    expect(heading.nextElementSibling?.tagName).not.toBe('P');
  });
});
