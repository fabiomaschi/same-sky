/**
 * Every sentence the interface shows, in one place per language. A text that is missing in one of them fails the
 * type check. To add a language, add it to core/i18n.ts and copy strings-en.ts.
 */
import { language, type Language } from '../core/i18n';
import { en, type Texts } from './strings-en';
import { fr } from './strings-fr';

/** Every text in every language. Use `S`, except to search in all of them. */
export const TEXTS: Record<Language, Texts> = { en, fr };
/** The texts in the language of the visitor. */
export const S: Texts = TEXTS[language];
