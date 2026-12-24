import { describe, expect, it } from 'vitest';
import { a, de, firstOfMonth } from '../../src/core/french';
import { TEXTS } from '../../src/ui/strings';

type Leaf = string | ((...args: never[]) => unknown);

/** Every text with its path. Functions are texts with gaps. */
function leaves(node: unknown, path = ''): [string, Leaf][] {
  if (typeof node === 'string' || typeof node === 'function') return [[path, node as Leaf]];
  if (typeof node !== 'object' || node === null) return [];
  return Object.entries(node).flatMap(([key, value]) => leaves(value, path ? `${path}.${key}` : key));
}

const english = new Map(leaves(TEXTS.en)), french = new Map(leaves(TEXTS.fr));

describe('French', () => {
  it('has every text, and no other', () => {
    // Suggestions may differ: people do not look for the same names in both languages.
    const paths = (texts: Map<string, Leaf>): string[] => [...texts.keys()].filter((path) => !path.startsWith('find.suggestions'));
    expect(paths(french)).toEqual(paths(english));
  });

  /** Texts that are written the same in both languages. */
  const SAME = ['1 h/s', '6 h/s', 'W A S D, Q E', 'Rigil Kentaurus', 'Constellation', 'Constellations', 'Date', 'Distance', 'Jupiter', 'Latitude', 'Libreville', 'Longitude', 'Mars', 'Neptune',
    'Options', 'Orange', 'Orion', 'Sirius', 'Surface', 'Uranus', 'Zoom', 'Zurich', 'Zurich, Quito, Sydney…'];

  it('leaves nothing in English', () => {
    const same = [...french].flatMap(([path, leaf]) => (leaf === english.get(path) && String(leaf).length > 3 ? [leaf] : []));
    expect(same.filter((text) => typeof text !== 'string' || !SAME.includes(text))).toEqual([]);
  });

  it('puts a no-break space before high punctuation, and uses curly apostrophes', () => {
    const wrong = /[^\u00a0][;!?»%]|[^\u00a0\d]:|«[^\u00a0]|'/;
    const sentences = [...french.values()].filter((leaf): leaf is string => typeof leaf === 'string' && leaf.length > 1);
    expect(sentences.filter((text) => wrong.test(text))).toEqual([]);
  });

  it('joins names to the words before them', () => {
    expect(['Paris', 'Oslo', 'Honolulu', 'Le Caire', 'Les Açores', 'La Nouvelle-Orléans', 'Pôle Nord', 'Centre de l’éclipse', 'Les Galápagos'].map(de)).toEqual([
      'de Paris', 'd’Oslo', 'd’Honolulu', 'du Caire', 'des Açores', 'de La Nouvelle-Orléans', 'du pôle Nord',
      'du centre de l’éclipse', 'des Galápagos',
    ]);
    expect(['Paris', 'Le Caire', 'Pôle Sud', 'La Havane', 'Observatoire de Greenwich', 'Centre de l’éclipse', 'Île de Pâques'].map(a)).toEqual([
      'à Paris', 'au Caire', 'au pôle Sud', 'à La Havane', 'à l’observatoire de Greenwich',
      'au centre de l’éclipse', 'sur l’île de Pâques',
    ]);
    expect(['le Soleil', 'la Lune', 'Mars', 'Uranus'].map(de)).toEqual(['du Soleil', 'de la Lune', 'de Mars', 'd’Uranus']);
  });

  it('writes the first day of a month as « 1er »', () => {
    expect(['1 janvier 2026', 'jeudi 1 octobre', '1 janv. 2026'].map(firstOfMonth)).toEqual(['1er janvier 2026', 'jeudi 1er octobre', '1er janv. 2026']);
    for (const text of ['11 janvier 2026', '21 mai', 'janvier 2021', '1 h 05', '10:01']) expect(firstOfMonth(text)).toBe(text);
  });

  it('counts days from 2 up in the plural', () => {
    const { day, week, month } = TEXTS.fr.time.perSecondShort;
    expect([day('1,4', 1.4), day('2', 2), week('1,6', 1.6), month('3', 3)]).toEqual([
      '1,4\u00a0jour/s', '2\u00a0jours/s', '1,6\u00a0sem./s', '3\u00a0mois/s',
    ]);
  });

  it('names the phases of the Moon', () => {
    expect(Object.values(TEXTS.fr.info.phases)).toEqual([
      'Nouvelle lune', 'Premier croissant', 'Premier quartier', 'Gibbeuse croissante',
      'Pleine lune', 'Gibbeuse décroissante', 'Dernier quartier', 'Dernier croissant',
    ]);
  });
});
