import { describe, expect, it } from 'vitest';
import { moonPhase, nextMoonPhase, riseSet, skyPosition } from '../../src/astro';
import { defaultState } from '../../src/core/store';
import type { SimState } from '../../src/core/types';
import { litPath, moonTilt, standardTilt } from '../../src/ui/moon-disc';
import { displayZone, nearestPlace, timeZoneAt } from '../../src/ui/observer';
import { arrange, COMPARE_PLACES, eveningTime, look, standAt } from '../../src/ui/presets';

const ZURICH = { name: 'Zurich', latDeg: 47.37, lonDeg: 8.54 };
const QUITO = { name: 'Quito', latDeg: -0.18, lonDeg: -78.47 };
const SYDNEY = { name: 'Sydney', latDeg: -33.87, lonDeg: 151.21 };
const standing = (spot: typeof ZURICH): SimState => ({ ...defaultState(), panes: [{ id: 'main', view: standAt(spot) }] });

describe('time zone of a viewpoint', () => {
  it('uses the nearest city, and nautical time far from all of them', () => {
    expect(timeZoneAt(47.4, 8.6)).toBe('Europe/Zurich');
    expect(nearestPlace(-33.9, 151.2).place.name).toBe('Sydney');
    expect(timeZoneAt(-45, -120)).toBe('Etc/GMT+8'); // empty South Pacific, 8 hours behind Greenwich
  });
  it('is UTC away from the Earth', () => {
    expect(displayZone(standing(ZURICH))).toBe('Europe/Zurich');
    expect(displayZone(defaultState())).toBe('UTC');
  });
});

describe('ready-made views', () => {
  it('faces the equator from both hemispheres', () => {
    expect(standAt(ZURICH).lookAzDeg).toBe(180);
    expect(standAt(SYDNEY).lookAzDeg).toBe(0);
  });
  it('lets go of a followed body when turning to a compass point, and zooms out', () => {
    const following = { ...look(standAt(ZURICH), { track: 'moon' }), fovDeg: 1 };
    expect(following.track).toBe('moon');
    const north = look(following, { azDeg: 0, altDeg: 25 });
    expect(north).not.toHaveProperty('track');
    expect(north.fovDeg).toBeGreaterThanOrEqual(40);
  });
  it('compares places at a moment that is dark in all of them, in every season', () => {
    for (const evening of ['march', 'june', 'september', 'december'] as const) {
      const t = eveningTime(evening, Date.UTC(2027, 4, 5));
      for (const place of COMPARE_PLACES) {
        expect(skyPosition('sun', { body: 'earth', ...place }, t).altDeg).toBeLessThan(-12);
      }
    }
  });
  it('keeps the active view when going back to a single one', () => {
    const columns = { ...standing(ZURICH), ...arrange('columns', standing(ZURICH)), activePane: 2 };
    const single = arrange('single', columns);
    expect(single.panes).toHaveLength(1);
    expect(single.activePane).toBe(0);
    expect(single.panes![0]!.view).toMatchObject({ placeName: 'Cape Town' });
  });
});

describe('drawing the Moon', () => {
  it('bends the edge of the shadow the right way', () => {
    expect(litPath(0.2)).toBe('M0-1A1 1 0 0 1 0 1A0.6000 1 0 0 0 0-1Z');
    expect(litPath(0.8)).toBe('M0-1A1 1 0 0 1 0 1A0.6000 1 0 0 1 0-1Z');
    expect([standardTilt(true, 'north'), standardTilt(true, 'south'), standardTilt(false, 'north')]).toEqual([0, 180, 180]);
  });
  it('tilts it as seen from the ground', () => {
    const quarter = nextMoonPhase(90, Date.UTC(2026, 8, 1));
    const highest = (spot: typeof ZURICH): number => riseSet('moon', spot, quarter).transitMs!;
    expect(moonPhase(quarter).illuminated).toBeCloseTo(0.5, 1);
    // First quarter at its highest: lit on the right in the north, on the left in the south.
    expect(Math.abs(moonTilt(ZURICH, highest(ZURICH))!)).toBeLessThan(40);
    expect(Math.abs(moonTilt(SYDNEY, highest(SYDNEY))!)).toBeGreaterThan(140);
    // Near the equator the setting crescent lies on its back like a boat: lit from below.
    const sunset = riseSet('sun', QUITO, nextMoonPhase(0, Date.UTC(2026, 2, 1)) + 3 * 86_400_000).setMs!;
    expect(moonTilt(QUITO, sunset)!).toBeGreaterThan(50);
    expect(moonTilt(QUITO, sunset)!).toBeLessThan(130);
  });
  it('has no tilt while the Moon is below the horizon', () => {
    const { transitMs } = riseSet('moon', ZURICH, Date.UTC(2026, 5, 1));
    expect(moonTilt(ZURICH, transitMs! + 12.4 * 3_600_000)).toBeNull();
  });
});
