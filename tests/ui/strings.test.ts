import { describe, expect, it } from 'vitest';
import { TEXTS } from '../../src/ui/strings';
import { a, de } from '../../src/ui/strings-fr';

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
    expect(['Paris', 'Oslo', 'Honolulu', 'Le Caire', 'Les Açores', 'La Nouvelle-Orléans', 'Pôle Nord'].map(de)).toEqual([
      'de Paris', 'd’Oslo', 'd’Honolulu', 'du Caire', 'des Açores', 'de La Nouvelle-Orléans', 'du pôle Nord',
    ]);
    expect(['Paris', 'Le Caire', 'Pôle Sud', 'La Havane', 'Observatoire de Greenwich'].map(a)).toEqual([
      'à Paris', 'au Caire', 'au pôle Sud', 'à La Havane', 'à l’observatoire de Greenwich',
    ]);
    expect(['le Soleil', 'la Lune', 'Mars', 'Uranus'].map(de)).toEqual(['du Soleil', 'de la Lune', 'de Mars', 'd’Uranus']);
  });
});
