/**
 * Languages. The language is chosen once, when the page loads, so any module can build its texts as plain
 * constants. Switching saves the choice and reloads.
 *
 * To add a language: add it to LANGUAGES, then run `npm run typecheck`, which lists the interface texts that are
 * missing. Texts written with `t()` fall back to English until someone translates them.
 */
import { firstOfMonth } from './french';

export const LANGUAGES = {
  en: { name: 'English', locale: 'en-GB' },
  fr: { name: 'Français', locale: 'fr-FR' },
} as const;

export type Language = keyof typeof LANGUAGES;

const STORAGE_KEY = 'language';
const isLanguage = (value: unknown): value is Language => typeof value === 'string' && Object.hasOwn(LANGUAGES, value);

/** The first language in the list that we speak ("fr-CH" counts as French), else English. */
export function bestLanguage(preferred: readonly (string | null | undefined)[]): Language {
  for (const tag of preferred) {
    const base = tag?.toLowerCase().split('-')[0];
    if (isLanguage(base)) return base;
  }
  return 'en';
}

function detect(): Language {
  if (typeof document === 'undefined') return 'en'; // tests
  let saved: string | null = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* storage may be blocked */ }
  return bestLanguage([new URLSearchParams(location.search).get('lang'), saved, ...navigator.languages]);
}

export const language: Language = detect();
/** For Intl: dates, numbers, lists and sorting. */
export const locale: string = LANGUAGES[language].locale;

/** Corrects a date written by Intl. */
export const dateText = (date: string): string => (language === 'fr' ? firstOfMonth(date) : date);

/** `hash` is the state to come back to (see core/url.ts). */
export function switchLanguage(to: Language, hash: string): void {
  const url = new URL(location.href);
  url.hash = hash;
  url.searchParams.delete('lang');
  try { localStorage.setItem(STORAGE_KEY, to); } catch { url.searchParams.set('lang', to); }
  history.replaceState(null, '', url);
  location.reload();
}

/** A text that must exist in every language. */
export const pick = <T>(texts: Record<Language, T>): T => texts[language];

/** A text that may still lack translations: `t({ en: 'Moon', fr: 'Lune' })`. */
export const t = (texts: { en: string } & Partial<Record<Language, string>>): string => texts[language] ?? texts.en;
