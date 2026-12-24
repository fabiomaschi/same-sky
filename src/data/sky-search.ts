import { locale, pick, t, type Language } from '../core/i18n';
import { loadConstellations, type Constellation } from './constellations';
import { foldName } from './fold';
import { DISTANCE_QUALITY, GREEK, loadStars, starIndexByHip, starName, starNamesInAllLanguages, type StarCatalog } from './stars';

/**
 * `label` is what was found, `detail` one short line about it, `pattern` the name of a star pattern that is not what it
 * leads to: the Pleiades for Alcyone, the Big Dipper for the Great Bear. All in the current language.
 */
export type SkyMatch = { label: string; detail: string; pattern?: string } & (
  | { type: 'star'; index: number; hip: number }
  | { type: 'constellation'; id: string }
);

/**
 * Well-known star patterns that are not constellations. Each leads to the constellation that holds it, or, when it
 * spreads over several, to one of its stars (Hipparcos number). `also`: other names that people may type.
 */
const ASTERISMS: { target: string | number; names: Record<Language, string>; detail?: Record<Language, string>; also?: string[] }[] = [
  { target: 'UMa', names: { en: 'Big Dipper', fr: 'Grande Casserole' }, also: ['Plough', 'Grand Chariot', 'Charles’s Wain'] },
  { target: 'UMi', names: { en: 'Little Dipper', fr: 'Petite Casserole' }, also: ['Petit Chariot'] },
  { target: 'Cyg', names: { en: 'Northern Cross', fr: 'Croix du Nord' } },
  { target: 'Sgr', names: { en: 'Teapot', fr: 'Théière' } },
  { target: 'Peg', names: { en: 'Great Square of Pegasus', fr: 'Grand Carré de Pégase' }, also: ['Square of Pegasus', 'Carré de Pégase'] },
  { target: 'Leo', names: { en: 'Sickle', fr: 'Faucille' } },
  { target: 26311, names: { en: 'Orion’s Belt', fr: 'Ceinture d’Orion' }, detail: { en: 'Alnitak, Alnilam and Mintaka', fr: 'Alnitak, Alnilam et Mintaka' }, also: ['Three Kings', 'Trois Rois', 'Baudrier d’Orion', 'Belt of Orion'] },
  { target: 17702, names: { en: 'Pleiades', fr: 'Pléiades' }, detail: { en: 'Star cluster in Taurus', fr: 'Amas d’étoiles du Taureau' }, also: ['Seven Sisters', 'Sept Sœurs', 'M45'] },
  { target: 20205, names: { en: 'Hyades', fr: 'Hyades' }, detail: { en: 'Star cluster in Taurus', fr: 'Amas d’étoiles du Taureau' } },
  { target: 91262, names: { en: 'Summer Triangle', fr: 'Triangle d’été' }, detail: { en: 'Vega, Deneb and Altair', fr: 'Véga, Deneb et Altaïr' } },
  { target: 32349, names: { en: 'Winter Triangle', fr: 'Triangle d’hiver' }, detail: { en: 'Sirius, Procyon and Betelgeuse', fr: 'Sirius, Procyon et Bételgeuse' } },
  { target: 11767, names: { en: 'North Star', fr: 'Étoile du Nord' }, also: ['Pole Star', 'Polar Star'] },
];

interface Entry {
  match: SkyMatch;
  /** Folded names, any of which may be typed. */
  keys: string[];
  /** Orders equally good matches, smaller first: a magnitude. */
  weight: number;
}

let index: Promise<Entry[]> | undefined;

/**
 * Find stars and constellations by name, ignoring case, accents and language: stars by proper name, designation
 * ("Epsilon Eridani", "Alpha du Centaure") or Hipparcos number, constellations by Latin, English or French name,
 * and famous patterns such as the Big Dipper. Best matches first: whole name, start of the name, start of a later
 * word; brighter ones first among equals.
 */
export async function searchSky(query: string, limit = 10): Promise<SkyMatch[]> {
  index ??= Promise.all([loadStars(), loadConstellations()]).then(([stars, constellations]) => buildIndex(stars, constellations))
    .catch((error: unknown) => {
      index = undefined; // let the next call try again
      throw error;
    });
  const entries = await index;
  const q = foldName(query);
  if (!q) return [];
  const rank = (key: string): number => {
    if (key === q) return 0;
    if (key.startsWith(q)) return 1;
    return key.includes(` ${q}`) ? 2 : Infinity;
  };
  return entries
    .map((entry) => ({ entry, rank: Math.min(...entry.keys.map(rank)) }))
    .filter((found) => found.rank < Infinity)
    .sort((a, b) => a.rank - b.rank || a.entry.weight - b.entry.weight)
    .slice(0, limit)
    .map((found) => found.entry.match);
}

/** "8.6 light years", "about 430 light years"; null when the distance is only a guess. */
export function distanceText(stars: StarCatalog, star: number): string | null {
  if (stars.distanceQuality[star] === DISTANCE_QUALITY.unknown) return null;
  const ly = stars.distancesLy[star]!;
  const number = ly < 100
    ? ly.toLocaleString(locale, { maximumFractionDigits: 1 })
    : ly.toLocaleString(locale, { maximumSignificantDigits: 2 });
  const about = stars.distanceQuality[star] === DISTANCE_QUALITY.rough;
  return pick({
    en: `${about ? 'about ' : ''}${number} light years`,
    fr: `${about ? 'environ ' : ''}${number} années-lumière`,
  });
}

/** "Epsilon" -> "ε", for people who type "ε Eri". */
const GREEK_LETTERS = new Map(Object.entries(GREEK).map(([symbol, name]) => [name, symbol]));

function buildIndex(stars: StarCatalog, constellations: Constellation[]): Entry[] {
  const byId = new Map(constellations.map((c) => [c.id, c]));

  const starEntries = Array.from({ length: stars.count }, (_, i): Entry => {
    const label = starName(stars, i), designation = stars.designations[i] ?? null, hip = stars.hip[i]!;
    const constellation = byId.get(stars.constellationIds[i] ?? '');
    const keys = [label, `HIP ${hip}`, String(hip), ...starNamesInAllLanguages(stars, i)];
    if (designation && constellation) {
      const letter = designation.split(' ')[0]!;
      const symbol = GREEK_LETTERS.get(letter.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/, ''));
      if (symbol) keys.push(`${symbol} ${constellation.id}`);
      const { id, englishName, frenchName } = constellation;
      for (const name of [designation, ...[id, englishName, frenchName].map((c) => `${letter} ${c}`)]) {
        // "Alpha¹ Centauri" must also be found as "Alpha Centauri".
        keys.push(name, name.replace(/^(\p{Letter}+)[⁰¹²³⁴⁵⁶⁷⁸⁹]+/u, '$1'));
      }
    }
    const detail = [designation === label ? constellation?.localName : designation, distanceText(stars, i)];
    return {
      match: { type: 'star', index: i, hip, label, detail: detail.filter(Boolean).join(' · ') },
      keys: [...new Set(keys.map(foldName))].filter(Boolean),
      weight: stars.magnitudes[i]!,
    };
  });

  const constellationEntries = constellations.map((c): Entry => ({
    match: {
      type: 'constellation', id: c.id, label: c.localName,
      detail: c.localName === c.name ? t({ en: 'Constellation', fr: 'Constellation' }) : c.name,
    },
    keys: [c.name, c.englishName, c.frenchName].map(foldName),
    weight: -10, // a constellation before its own stars
  }));

  const asterismEntries = ASTERISMS.map(({ target, names, detail, also = [] }): Entry => {
    const keys = [names.en, names.fr, ...also].map(foldName);
    const label = pick(names), weight = -5;
    if (typeof target === 'string') {
      const { id, localName } = byId.get(target)!;
      const where = detail ? pick(detail) : t({ en: `Part of ${localName}`, fr: `Dans la constellation « ${localName} »` });
      return { match: { type: 'constellation', id, label, detail: where, pattern: label }, keys, weight };
    }
    const star = starIndexByHip(stars, target);
    return {
      match: { type: 'star', index: star, hip: target, label, detail: detail ? pick(detail) : starName(stars, star), ...(detail && { pattern: label }) },
      keys, weight,
    };
  });

  return [...constellationEntries, ...asterismEntries, ...starEntries];
}
