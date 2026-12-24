import { describe, expect, it } from 'vitest';
import { halves } from '../../src/render/labels';

describe('long notes on two lines', () => {
  it('splits at the space nearest to the middle', () => {
    expect(halves('one two three four')).toEqual(['one two', 'three four']);
    expect(halves('a verylongword')).toEqual(['a', 'verylongword']);
    expect(halves('verylongword a')).toEqual(['verylongword', 'a']);
  });
  it('leaves a single word alone', () => expect(halves('word')).toEqual(['word']));
});
