import { describe, expect, it } from 'vitest';
import { discCoverage, findEclipses, localSolarEclipse } from '../../src/astro';
import { cameraPose } from '../../src/render/camera';
import { apparentSunPosition, moonSunlight, sunCoveredBy } from '../../src/render/apparent';
import { drawnScale } from '../../src/render/solid/scale';

describe('discCoverage', () => {
  it('knows the simple cases', () => {
    expect(discCoverage(1, 1, 2)).toBe(0);
    expect(discCoverage(1, 1.05, 0.02)).toBe(1);
    expect(discCoverage(1, 0.5, 0.1)).toBeCloseTo(0.25, 12);
    // Two equal discs, each with its centre on the edge of the other.
    expect(discCoverage(1, 1, 1)).toBeCloseTo(2 / 3 - Math.sqrt(3) / (2 * Math.PI), 9);
  });
});

describe('the eclipse of 12 August 2026 as drawn', () => {
  const burgos = { latDeg: 42.34, lonDeg: -3.7 };
  const covered = (timeMs: number): number => {
    const { positionKm } = cameraPose({ kind: 'surface', body: 'earth', ...burgos, placeName: 'Burgos', lookAzDeg: 0, lookAltDeg: 0, fovDeg: 1 }, timeMs);
    return sunCoveredBy('moon', positionKm, apparentSunPosition('earth', timeMs), timeMs);
  };
  it('is total in Burgos exactly when the almanac says so', () => {
    const { kind, totalStartMs, totalEndMs, startMs } = localSolarEclipse(burgos, Date.UTC(2026, 7, 1));
    expect(kind).toBe('total');
    expect(covered(startMs - 5000)).toBe(0);
    expect(covered(startMs + 5000)).toBeGreaterThan(0);
    expect(covered(totalStartMs! - 3000)).toBeLessThan(1);
    expect(covered(totalStartMs! + 3000)).toBe(1);
    expect(covered(totalEndMs! - 3000)).toBe(1);
    expect(covered(totalEndMs! + 3000)).toBeLessThan(1);
  });
});

describe('enlarged bodies', () => {
  it('never swallow the camera, grow steadily on approach, and keep the Moon outside the Earth', () => {
    for (const requested of [1, 10, 100, 5000]) {
      for (const body of ['earth', 'sun', 'jupiter'] as const) {
        let previous = Infinity;
        for (let d = 1.01; d < 1e6; d *= 1.3) {
          const km = d * { earth: 6378.137, sun: 695_700, jupiter: 71_492 }[body];
          const apparent = drawnScale(body, requested, km) / d;
          expect(apparent).toBeLessThan(1);
          expect(apparent).toBeLessThan(previous);
          previous = apparent;
        }
      }
      expect(drawnScale('earth', requested, 1e12) * 6378 + drawnScale('moon', requested, 1e12) * 1738).toBeLessThan(356_000);
      expect(drawnScale('sun', requested, 1e13) * 695_700).toBeLessThan(46e6);
    }
  });
});

describe('moonlight', () => {
  it('fades out in a total lunar eclipse and at no other Full Moon', () => {
    const total = Date.UTC(2025, 8, 7, 18, 12);
    expect(moonSunlight(total)).toBe(0);
    const partial = moonSunlight(Date.UTC(2025, 8, 7, 16, 55));
    expect(partial).toBeGreaterThan(0.05);
    expect(partial).toBeLessThan(0.9);
    expect(moonSunlight(Date.UTC(2025, 9, 7, 3, 48))).toBe(1);
    expect(moonSunlight(findEclipses(total, 5).find((e) => e.type === 'solar')!.peakMs)).toBe(1);
  });
});
