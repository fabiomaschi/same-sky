import { describe, expect, it } from 'vitest';
import { bestLanguage, language, t } from '../src/core/i18n';

describe('languages', () => {
  it('picks the first one we speak', () => {
    expect(bestLanguage(['fr-CH', 'en'])).toBe('fr');
    expect(bestLanguage([null, 'xx', 'de-CH', 'FR'])).toBe('fr');
    expect(bestLanguage(['de', 'toString', ''])).toBe('en');
  });
  it('falls back to English', () => {
    expect(language).toBe('en');
    expect(t({ en: 'Moon', fr: 'Lune' })).toBe('Moon');
  });
});
