import { describe, expect, it } from 'vitest';
import { closedFestivals, isClosed, openFestivals } from '../lib/festivalClosure';
import type { Festival } from '../types/festival';

const mk = (id: string, closed_at?: string | null): Festival => ({
  id,
  slug: id,
  name: id,
  timezone: 'UTC',
  starts_at: '2027-07-28',
  ends_at: '2027-07-31',
  features: {},
  cache_version: '1',
  closed_at,
});

describe('festivalClosure', () => {
  it('treats null and undefined as open, ISO string as closed', () => {
    expect(isClosed({ closed_at: null })).toBe(false);
    expect(isClosed({ closed_at: undefined })).toBe(false);
    expect(isClosed({})).toBe(false);
    expect(isClosed({ closed_at: '2026-12-14T00:00:00Z' })).toBe(true);
  });

  it('openFestivals keeps order and drops closed', () => {
    const cat = [mk('a'), mk('b', '2026-01-01T00:00:00Z'), mk('c', null), mk('d')];
    expect(openFestivals(cat).map((f) => f.id)).toEqual(['a', 'c', 'd']);
  });

  it('closedFestivals returns only closed', () => {
    const cat = [mk('a'), mk('b', '2026-01-01T00:00:00Z')];
    expect(closedFestivals(cat).map((f) => f.id)).toEqual(['b']);
  });

  it('handles empty catalog', () => {
    expect(openFestivals([])).toEqual([]);
    expect(closedFestivals([])).toEqual([]);
  });
});
