import { describe, it, expect } from 'vitest';
import br from '../i18n/ProfilePage_br.json';
import en from '../i18n/ProfilePage_en.json';
import es from '../i18n/ProfilePage_es.json';
import de from '../i18n/ProfilePage_de.json';

const EXPECTED_KEYS = [
  'badgeHistoryTitle',
  'badgeHistoryFestivalCount',
  'badgeHistoryFestivalCountOne',
  'badgeHistoryAll',
  'badgeHistoryFilterLabel',
  'badgeHistoryToggle',
].sort();

const LANGUAGES: Record<string, Record<string, unknown>> = { br, en, es, de };

function historyEntries(dict: Record<string, unknown>) {
  return Object.entries(dict).filter(([key]) => key.startsWith('badgeHistory'));
}

describe('badge history i18n parity', () => {
  for (const [lang, dict] of Object.entries(LANGUAGES)) {
    it(`${lang}: has exactly the badgeHistory keys`, () => {
      expect(historyEntries(dict).map(([key]) => key).sort()).toEqual(EXPECTED_KEYS);
    });

    it(`${lang}: every badgeHistory value is a non-empty string`, () => {
      for (const [, value] of historyEntries(dict)) {
        expect(typeof value).toBe('string');
        expect((value as string).trim()).not.toBe('');
      }
    });

    it(`${lang}: festival count interpolates {count}`, () => {
      expect(dict.badgeHistoryFestivalCount).toContain('{count}');
    });
  }
});
