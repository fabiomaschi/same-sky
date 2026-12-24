/** Little words that people type or leave out: "Alpha du Centaure", "the Big Dipper". */
const SMALL_WORDS = /(?<= )(?:the|of|du|de|des|la|le|les|l|d)(?= )/g;

/**
 * Text as the search compares it: lower case, no accents, no punctuation.
 * "Tromsø" -> "tromso", "Washington, D.C." -> "washington dc", "Alpha¹ Centauri" -> "alpha1 centauri".
 */
export const fold = (text: string): string =>
  text.normalize('NFKD').toLowerCase().replace(/\p{Mark}/gu, '')
    .replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/ı/g, 'i')
    .replace(/['’\s-]+/g, ' ').replace(/[^\p{Letter}\p{Number} ]/gu, '').replace(/ +/g, ' ').trim();

/** fold(), and without the small words. Not for places, where "la" and "de" are part of the name. */
export const foldName = (text: string): string =>
  ` ${fold(text)} `.replace(SMALL_WORDS, '').replace(/ +/g, ' ').trim();
