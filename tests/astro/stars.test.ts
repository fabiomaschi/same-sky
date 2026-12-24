import { describe, expect, it } from 'vitest';
import { directionToAzAlt, starVisibility, surfaceFrame, visibleSkyFraction } from '../../src/astro';
import { raDecToWorld } from '../../src/core/vec';

const POLARIS = 89.26, ACRUX = -63.1, ORION_BELT = -1.2;

describe('starVisibility', () => {
  it.each([
    ['Polaris', POLARIS, 'always', 'rises-and-sets', 'never'],
    ['the Southern Cross', ACRUX, 'never', 'rises-and-sets', 'always'],
    ['Orion\'s belt', ORION_BELT, 'rises-and-sets', 'rises-and-sets', 'rises-and-sets'],
  ] as const)('%s from 47° N, the equator and 34° S', (_name, dec, north, equator, south) => {
    expect(starVisibility(dec, 47)).toBe(north);
    expect(starVisibility(dec, 0)).toBe(equator);
    expect(starVisibility(dec, -34)).toBe(south);
  });

  it('splits the sky into two halves at the poles', () => {
    expect([starVisibility(10, 90), starVisibility(-10, 90)]).toEqual(['always', 'never']);
    expect([starVisibility(10, -90), starVisibility(-10, -90)]).toEqual(['never', 'always']);
  });

  it('agrees with watching a star for a whole day', () => {
    for (const lat of [-75, -34, 0, 20, 47, 80]) {
      for (const dec of [-80, -50, -20, 5, 35, 65, 85]) {
        const altitudes = Array.from({ length: 96 }, (_, i) => directionToAzAlt(
          surfaceFrame('earth', lat, 8, Date.UTC(2000, 0, 1, 0, i * 15)), raDecToWorld(100, dec),
        ).altDeg);
        const up = altitudes.filter((alt) => alt > 0).length;
        const seen = up === altitudes.length ? 'always' : up === 0 ? 'never' : 'rises-and-sets';
        expect([lat, dec, starVisibility(dec, lat)]).toEqual([lat, dec, seen]);
      }
    }
  });
});

describe('visibleSkyFraction', () => {
  it('lets the equator see everything and the poles only half', () => {
    expect(visibleSkyFraction(0)).toEqual({ always: 0, sometimes: 1, never: 0 });
    const pole = visibleSkyFraction(-90);
    expect(pole.always).toBeCloseTo(0.5, 12);
    expect(pole.never).toBeCloseTo(0.5, 12);
  });

  it('agrees with counting evenly spread stars', () => {
    const count = 20_000;
    for (const lat of [47, -34]) {
      const tally = { always: 0, 'rises-and-sets': 0, never: 0 };
      // Even steps in sin(dec) cover equal areas of the sphere.
      for (let i = 0; i < count; i++) tally[starVisibility(Math.asin(-1 + (2 * i + 1) / count) * 180 / Math.PI, lat)]++;
      const f = visibleSkyFraction(lat);
      expect(tally.always / count).toBeCloseTo(f.always, 3);
      expect(tally['rises-and-sets'] / count).toBeCloseTo(f.sometimes, 3);
      expect(tally.never / count).toBeCloseTo(f.never, 3);
    }
  });
});
