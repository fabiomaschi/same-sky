import { expect, test } from 'vitest';
import { parseBold, splitParagraphs } from '../../src/tours/format';

test('bold runs', () => {
  expect(parseBold('a **b** c')).toEqual([
    { text: 'a ', bold: false }, { text: 'b', bold: true }, { text: ' c', bold: false },
  ]);
  expect(parseBold('**all**')).toEqual([{ text: 'all', bold: true }]);
});

test('lone asterisks and HTML stay plain text', () => {
  expect(parseBold('2 ** 3 <img src=x>')).toEqual([{ text: '2 ** 3 <img src=x>', bold: false }]);
});

test('paragraphs', () => {
  expect(splitParagraphs('one\n\ntwo\nstill two\n\n\n')).toEqual(['one', 'two\nstill two']);
});
