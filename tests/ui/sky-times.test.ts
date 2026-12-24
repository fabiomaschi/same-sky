import { describe, expect, it } from 'vitest';
import { findEclipses, localSolarEclipse, nextMoonPhase, riseSet, skyPosition } from '../../src/astro';
import { lunarEclipseSpan, moonlitNight, nextRise, watchableAt } from '../../src/ui/sky-times';
import { HOUR, MINUTE, toWallTime } from '../../src/ui/time';

const ZURICH = { name: 'Zurich', latDeg: 47.37, lonDeg: 8.54 };
const TROMSO = { name: 'Tromsø', latDeg: 69.65, lonDeg: 18.96 };
const altitude = (body: 'sun' | 'moon', spot: typeof ZURICH, t: number): number =>
  skyPosition(body, { body: 'earth', ...spot }, t).altDeg;

describe('a good time to look at the Moon', () => {
  it('is dark, with the Moon well up, on the evening after a full moon at lunchtime', () => {
    let t = Date.UTC(2026, 0, 1);
    for (let i = 0; i < 13; i++) {
      t = nextMoonPhase(180, t + 24 * HOUR);
      const night = moonlitNight(ZURICH, t)!;
      expect(altitude('sun', ZURICH, night)).toBeLessThan(-10);
      expect(altitude('moon', ZURICH, night)).toBeGreaterThan(8);
      const { hour } = toWallTime(t, 'Europe/Zurich');
      if (hour >= 10 && hour < 17) expect(night).toBeGreaterThan(t);
    }
  });
  it('does not exist at new moon, nor for the summer full moon of the far north', () => {
    expect(moonlitNight(ZURICH, nextMoonPhase(0, Date.UTC(2026, 5, 1)))).toBeNull();
    expect(moonlitNight(TROMSO, nextMoonPhase(180, Date.UTC(2026, 5, 15)))).toBeNull();
  });
});

describe('eclipses that are under way when the body rises', () => {
  const [eclipse] = findEclipses(Date.UTC(2030, 5, 14), 1);
  it('finds the start and end of a lunar eclipse', () => {
    // NASA: partial eclipse of 15 June 2030 from 17:20:49 to 19:45:25 UT.
    const { startMs, endMs } = lunarEclipseSpan(eclipse!.peakMs, eclipse!.kind);
    expect(eclipse).toMatchObject({ type: 'lunar', kind: 'partial' });
    expect(Math.abs(startMs - Date.UTC(2030, 5, 15, 17, 20, 49))).toBeLessThan(4 * MINUTE);
    expect(Math.abs(endMs - Date.UTC(2030, 5, 15, 19, 45, 25))).toBeLessThan(4 * MINUTE);
  });
  it('lets Zurich see the end of the one of 15 June 2030', () => {
    const span = lunarEclipseSpan(eclipse!.peakMs, eclipse!.kind);
    expect(altitude('moon', ZURICH, span.peakMs)).toBeLessThan(0);
    const t = watchableAt('moon', ZURICH, span)!;
    expect(t).toBeGreaterThan(span.peakMs);
    expect(t).toBeLessThanOrEqual(span.endMs);
    expect(altitude('moon', ZURICH, t)).toBeGreaterThan(1);
  });
  it('prefers the peak when that is visible', () => {
    const local = localSolarEclipse(ZURICH, Date.UTC(2027, 7, 1));
    expect(watchableAt('sun', ZURICH, local)).toBe(local.peakMs);
  });
});

describe('next rise', () => {
  it('agrees with the almanac', () => {
    const { riseMs, transitMs } = riseSet('moon', ZURICH, Date.UTC(2026, 11, 24, 12));
    expect(Math.abs(nextRise('moon', { body: 'earth', ...ZURICH }, riseMs! - 5 * HOUR)! - riseMs!)).toBeLessThan(2 * MINUTE);
    expect(nextRise('moon', { body: 'earth', ...ZURICH }, transitMs!)!).toBeGreaterThan(transitMs! + 12 * HOUR);
  });
  it('gives up in the polar night and on the far side of the Moon', () => {
    expect(nextRise('sun', { body: 'earth', ...TROMSO }, Date.UTC(2026, 11, 10))).toBeNull();
    expect(nextRise('earth', { body: 'moon', latDeg: 0, lonDeg: 180 }, Date.UTC(2026, 11, 10))).toBeNull();
  });
});
