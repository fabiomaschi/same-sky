import { describe, expect, it } from 'vitest';
import { BODIES, bodyPosition, findEclipses, nextMoonPhase } from '../../src/astro';
import { length, normalize, sub } from '../../src/core/vec';
import { apparentSunPosition } from '../../src/render/apparent';
import { drawnScale } from '../../src/render/solid/scale';
import { entryKm, honestOpacity, shadowGapKm, umbraLengthKm, type Caster } from '../../src/render/solid/shadow-geometry';

const HOUR = 3_600_000;

/** Would a viewer see a full shadow touch the other body at any time around this instant? */
function seemsToTouch(caster: Caster, aroundMs: number, requestedScale: number): boolean {
  const receiver = caster === 'earth' ? 'moon' : 'earth';
  for (let t = aroundMs - 5 * HOUR; t <= aroundMs + 5 * HOUR; t += HOUR / 12) {
    const fromSun = sub(bodyPosition(caster, t), apparentSunPosition(caster, t));
    const offset = sub(bodyPosition(receiver, t), bodyPosition(caster, t));
    const gap = (scale: number): number =>
      shadowGapKm(caster, 'umbra', normalize(fromSun), length(fromSun), offset, BODIES[receiver].radiusKm * scale);
    const drawnGap = gap(drawnScale(receiver, requestedScale, 1e6));
    // Within the last few hundred km the shadow may already fade in.
    if (drawnGap < 0 && honestOpacity(gap(1), drawnGap) > 0.5 && gap(1) > 250) return true;
    if (gap(1) < 0) return true;
  }
  return false;
}

describe('shadow cones', () => {
  const start = Date.UTC(2026, 0, 1), end = Date.UTC(2029, 0, 1);
  const eclipses = findEclipses(start, 40).filter((e) => e.peakMs < end);

  it.each([1, 8, 25])('at size %i touch the Moon only in real umbral lunar eclipses', (scale) => {
    let moons = 0, touches = 0;
    for (let t = nextMoonPhase(180, start); t < end; t = nextMoonPhase(180, t + 24 * HOUR)) {
      const real = eclipses.some((e) => e.type === 'lunar' && e.kind !== 'penumbral' && Math.abs(e.peakMs - t) < 12 * HOUR);
      expect(seemsToTouch('earth', t, scale)).toBe(real);
      moons++;
      if (real) touches++;
    }
    expect(moons).toBeGreaterThan(35);
    expect(touches).toBeLessThan(7);
  });
  it('at size 8 the shadow of the Moon does not seem to hit the Earth every month', () => {
    for (let t = nextMoonPhase(0, start); t < end; t = nextMoonPhase(0, t + 24 * HOUR)) {
      const solar = eclipses.some((e) => e.type === 'solar' && Math.abs(e.peakMs - t) < 12 * HOUR);
      if (!solar) expect(seemsToTouch('moon', t, 8)).toBe(false);
    }
  });
  it('of the Moon miss an enlarged Earth in an annular eclipse, where the tip ends in front of it', () => {
    const annular = eclipses.find((e) => e.type === 'solar' && e.kind === 'annular')!;
    expect(seemsToTouch('moon', annular.peakMs, 8)).toBe(false);
  });
  it('have a gap that does not jump at the tip', () => {
    const sunKm = 1.5e8, tip = umbraLengthKm('moon', sunKm);
    const gap = (along: number): number => shadowGapKm('moon', 'umbra', [1, 0, 0], sunKm, [along, 9000, 0], 6371);
    expect(gap(tip - 1)).toBeCloseTo(9000 - 6371, 0);
    expect(gap(tip + 1)).toBeCloseTo(9000 - 6371, 0);
    expect(gap(tip + 12_000)).toBeCloseTo(15_000 - 6371, 0);
  });
  it('end where they enter a ball', () => {
    expect(entryKm([1, 0, 0], [100, 3, 0], 5)).toBeCloseTo(96);
    expect(entryKm([1, 0, 0], [100, 6, 0], 5)).toBeNull();
    expect(entryKm([1, 0, 0], [-100, 0, 0], 5)).toBeNull();
  });
  it('always shows shadows at true size', () => {
    for (const gap of [-1e4, 1, 100, 1e5]) expect(honestOpacity(gap, gap)).toBe(1);
    expect(honestOpacity(Infinity, Infinity)).toBe(1);
  });
});
