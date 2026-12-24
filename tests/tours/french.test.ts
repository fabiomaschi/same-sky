/**
 * The French tours. Texts are written with `t({ en, fr })`, which falls back to English without a word, so this
 * file reads every tour in French and looks for what is missing or badly typed.
 * A new tour may come in English only: list it in ENGLISH_ONLY until someone translates it.
 */
import { describe, expect, test, vi } from 'vitest';
import { TOURS } from '../../src/tours';

const ENGLISH_ONLY: string[] = [];
/** French needs more room than English. */
const LIMITS = { title: 44, text: 560 };

const { translated } = vi.hoisted(() => ({ translated: new Set<string>() }));
vi.mock('../../src/core/i18n', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/core/i18n')>(),
  language: 'fr',
  locale: 'fr-FR',
  pick: (texts: { fr: unknown }) => texts.fr,
  t: ({ en, fr }: { en: string; fr?: string }) => {
    if (fr !== undefined) translated.add(fr);
    return fr ?? en;
  },
}));

function checkTypography(text: string): void {
  expect(text, 'use the typographic apostrophe ’').not.toMatch(/'/);
  expect(text, 'use « »').not.toMatch(/["“”]/);
  expect(text, 'a no-break space goes before : ; ! ? » %').not.toMatch(/[^\u00a0][:;!?»%]/);
  expect(text, 'a no-break space goes after «').not.toMatch(/«[^\u00a0]/);
  expect(text, 'numbers must not break').not.toMatch(/\d \d/);
}

describe.each(TOURS.filter((tour) => !ENGLISH_ONLY.includes(tour.id)))('$id', (tour) => {
  test('title and summary', () => {
    for (const text of [tour.title, tour.summary]) {
      expect(translated).toContain(text);
      checkTypography(text);
    }
  });

  test.each(tour.steps.map((step, index) => ({ index, title: step.title, step })))('$index $title', ({ step }) => {
    for (const text of [step.title, step.text]) {
      expect(translated).toContain(text);
      checkTypography(text);
    }
    expect(step.title.length).toBeLessThanOrEqual(LIMITS.title);
    expect(step.text.length).toBeLessThanOrEqual(LIMITS.text);
    expect((step.text.match(/\*\*/g) ?? []).length % 2, 'unbalanced **').toBe(0);

    for (const { title, view } of step.panes ?? []) {
      if (title === undefined) continue;
      checkTypography(title);
      const placeName = 'placeName' in view ? view.placeName : '';
      // Some cities have the same name in both languages.
      if (title !== placeName) expect(translated).toContain(title);
      expect(title).toContain(placeName);
    }
  });
});
