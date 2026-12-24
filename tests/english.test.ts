import { expect, it } from 'vitest';
import { inPlace } from '../src/core/english';

it.each([
  ['Paris', 'in Paris'], ['Basel', 'in Basel'], ['North Pole', 'at the North Pole'], ['Easter Island', 'on Easter Island'],
  ['Concordia Station', 'at Concordia Station'], ['Middle of the eclipse', 'at the middle of the eclipse'],
])('%s: %s', (name, phrase) => { expect(inPlace(name)).toBe(phrase); });
