import { describe, expect, it } from 'vitest';
import { TEXTS } from '../../src/render/strings';

/** Every text with its path. Functions are tried with a value that shows up in the result. */
function texts(node: unknown, path = ''): [path: string, text: string][] {
  if (typeof node === 'string') return [[path, node]];
  if (typeof node === 'function') return [1, 2500, 'Le Caire'].map((value) => [`${path}(${value})`, (node as (...v: unknown[]) => string)(value, 384_400, 0)]);
  return Object.entries(node as object).flatMap(([key, value]) => texts(value, `${path}.${key}`));
}

describe('texts in the scene', () => {
  const en = texts(TEXTS.en), fr = new Map(texts(TEXTS.fr));

  it('all exist in French', () => {
    expect([...fr.keys()]).toEqual(en.map(([path]) => path));
    for (const [path, text] of en) {
      expect(fr.get(path)!.trim(), path).not.toBe('');
      // Letters of the compass and a few words are the same in both.
      if (text.length > 16) expect(fr.get(path), path).not.toBe(text);
    }
  });

  it('follow French typography', () => {
    for (const [path, text] of fr) {
      expect(text, path).not.toMatch(/'/);
      expect(text, `${path}: no-break space before : ; ! ?`).not.toMatch(/[^\u00a0\u202f][:;!?]/);
    }
  });

  it('contracts the article of a place', () => {
    expect(TEXTS.fr.upIn('Le Caire')).toBe('Vers le haut, au Caire');
    expect(TEXTS.fr.upIn('Paris')).toBe('Vers le haut, à Paris');
  });
});
