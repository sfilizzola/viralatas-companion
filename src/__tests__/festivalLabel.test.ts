import { describe, expect, it } from 'vitest';
import { titleCaseSlug } from '../../supabase/functions/consolidate-year-badges/festivalLabel';

describe('titleCaseSlug', () => {
  it('title-cases a simple slug', () => {
    expect(titleCaseSlug('wacken-2026')).toBe('Wacken 2026');
  });
  it('title-cases a multi-word slug', () => {
    expect(titleCaseSlug('rock-in-rio-2027')).toBe('Rock In Rio 2027');
  });
  it('returns empty string for empty input', () => {
    expect(titleCaseSlug('')).toBe('');
  });
});
