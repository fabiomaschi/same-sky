import { describe, expect, it } from 'vitest';
import {
  AVERAGE_TIDE, bodyPosition, MEAN_MOON_DISTANCE_KM, nextMoonPhase, orbitState, SUN_TIDE, sunlight, tideState,
} from '../../src/astro';
import { length, sub } from '../../src/core/vec';

const HOUR_MS = 3_600_000, DAY_MS = 24 * HOUR_MS;
const T = Date.UTC(2026, 2, 10);
const everyDay = (days: number): number[] => Array.from({ length: days }, (_, i) => T + i * DAY_MS);

describe('orbitState', () => {
  // Dates from the US Naval Observatory, "Earth's Seasons".
  it.each([
    ['nearest', '2026-01-03T17:15Z'],
    ['farthest', '2026-07-06T17:30Z'],
  ] as const)('knows when the Earth is %s to the Sun', (which, date) => {
    const point = orbitState('earth', Date.parse(date))[which];
    expect(Math.abs(point.ms - Date.parse(date))).toBeLessThan(HOUR_MS);
    expect(point.km).toBeCloseTo(orbitState('earth', point.ms).distanceKm, -1);
  });

  it.each(['earth', 'moon'] as const)('is consistent all along the orbit of the %s', (body) => {
    for (const ms of everyDay(400)) {
      const orbit = orbitState(body, ms);
      const km = length(sub(bodyPosition(body, ms), bodyPosition(body === 'moon' ? 'earth' : 'sun', ms)));
      expect(Math.abs(orbit.distanceKm / km - 1)).toBeLessThan(1e-4);
      expect(orbit.distanceKm).toBeGreaterThan(orbit.nearest.km * 0.96);
      expect(orbit.position).toBeGreaterThanOrEqual(0);
      expect(orbit.position).toBeLessThanOrEqual(1);
      // Halfway between two nearest points is a farthest one.
      if (Math.abs(orbit.position - 0.5) < 0.01) expect(Math.abs(orbit.farthest.ms - ms)).toBeLessThan(5 * DAY_MS);
    }
  });

  it('is fast when near and slow when far', () => {
    const { nearest, farthest } = orbitState('earth', T);
    expect(orbitState('earth', nearest.ms).speedKmS).toBeCloseTo(30.29, 1);
    expect(orbitState('earth', farthest.ms).speedKmS).toBeCloseTo(29.29, 1);
    const moon = orbitState('moon', T);
    expect(orbitState('moon', moon.nearest.ms).speedKmS).toBeGreaterThan(orbitState('moon', moon.farthest.ms).speedKmS);
  });

  it('gives the same answer in any order of questions', () => {
    const nearest = (ms: number): number => orbitState('moon', ms).nearest.ms;
    const forward = everyDay(60).map(nearest), backward = everyDay(60).reverse().map(nearest).reverse();
    forward.forEach((ms, i) => { expect(Math.abs(backward[i]! - ms)).toBeLessThan(1000); });
  });
});

describe('tideState', () => {
  it('has a Sun with a bit less than half the strength of the Moon', () => {
    expect(SUN_TIDE).toBeCloseTo(0.46, 2);
    expect(AVERAGE_TIDE).toBeCloseTo(1.05, 2);
  });

  it('has spring tides at new and full Moon, neap tides at the quarters', () => {
    for (const phase of [0, 90, 180, 270] as const) {
      const { kind, phase: part } = tideState(nextMoonPhase(phase, T));
      expect(kind).toBe(phase % 180 ? 'neap' : 'spring');
      expect(Math.sign(part)).toBe(phase % 180 ? -1 : 1);
    }
  });

  it('follows the cube of the distance', () => {
    const { nearest, farthest } = orbitState('moon', T);
    expect(tideState(nearest.ms).moon).toBeCloseTo((MEAN_MOON_DISTANCE_KM / nearest.km) ** 3, 3);
    expect(tideState(nearest.ms).moon / tideState(farthest.ms).moon).toBeGreaterThan(1.3);
  });

  it('splits into an average, a phase and a distance part', () => {
    for (const ms of everyDay(60)) {
      const { moon, sun, combined, phase, distance } = tideState(ms);
      expect(AVERAGE_TIDE + phase + distance).toBeCloseTo(combined, 9);
      expect(combined).toBeLessThanOrEqual(moon + sun);
      expect(combined).toBeGreaterThanOrEqual(moon - sun);
    }
  });
});

describe('sunlight', () => {
  const june = Date.UTC(2026, 5, 21, 12), december = Date.UTC(2026, 11, 21, 12), march = Date.UTC(2026, 2, 20, 12);

  it('is a little stronger in January than in July', () => {
    expect(sunlight(0, Date.UTC(2026, 0, 3)).distanceFactor).toBeCloseTo(1.034, 3);
    expect(sunlight(0, Date.UTC(2026, 6, 6)).distanceFactor).toBeCloseTo(0.967, 3);
  });

  it('makes long, bright summer days, and the other way round in the south', () => {
    const north = sunlight(47, june), south = sunlight(-47, june);
    expect(north.dayLengthHours).toBeGreaterThan(15.7);
    expect(north.dayLengthHours).toBeLessThan(16);
    expect(north.noonAltDeg).toBeCloseTo(90 - 47 + 23.44, 1);
    expect(north.wattsPerM2 / south.wattsPerM2).toBeGreaterThan(4);
    expect(sunlight(-47, december).wattsPerM2).toBeGreaterThan(north.wattsPerM2); // nearer the Sun
  });

  it('is an even day everywhere at the equinox', () => {
    for (const lat of [-60, -30, 0, 30, 60]) expect(Math.abs(sunlight(lat, march).dayLengthHours - 12.1)).toBeLessThan(0.2);
  });

  it('copes with the poles', () => {
    expect(sunlight(90, june)).toMatchObject({ dayLengthHours: 24 });
    // The pole gets the most sunlight of all places in midsummer, because the Sun never sets.
    expect(sunlight(90, june).wattsPerM2).toBeGreaterThan(sunlight(0, june).wattsPerM2);
    expect(sunlight(90, december)).toMatchObject({ wattsPerM2: 0, dayLengthHours: 0 });
    expect(sunlight(-90, december).dayLengthHours).toBe(24);
  });
});
