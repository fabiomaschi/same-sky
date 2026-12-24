import { beforeAll, describe, expect, it } from 'vitest';
import type { Vec3, Viewpoint } from '../../src/core/types';
import { angleBetweenDeg, conjugate, raDecToWorld, rotate } from '../../src/core/vec';
import { DISTANCE_QUALITY, loadStars, loadTideRecord, type StarCatalog } from '../../src/data';
import { cameraPose } from '../../src/render/camera';
import { aimAt, type SkyTarget } from '../../src/ui/aim';
import { searchBodies } from '../../src/ui/find';
import { axisTilt, moonOrbitTilt, tideMeans } from '../../src/ui/numbers';
import { EARTH_AND_MOON, MILKY_WAY, outsideView, standAt } from '../../src/ui/presets';
import { comparedToSun, lightLeft, skyNeeded, starColor, temperature, timesTheSun } from '../../src/ui/star-facts';
import {
  azAlt, bestEveningMonth, countEver, countNow, declination, figureExtent, figureVisibility, isDaylight, nextGoodView, passage,
  sunAltitude, visibleLatitudes, worldToRaDec,
} from '../../src/ui/star-math';
import { MINUTE } from '../../src/ui/time';
import { fetchFromDisk } from '../data/public-fetch';

const T = Date.UTC(2027, 0, 15, 20);
const PARIS = { name: 'Paris', latDeg: 48.86, lonDeg: 2.35 }, QUITO = { name: 'Quito', latDeg: -0.18, lonDeg: -78.47 };
const SYDNEY = { name: 'Sydney', latDeg: -33.87, lonDeg: 151.21 };
const POLARIS = raDecToWorld(37.95, 89.26), SIRIUS = raDecToWorld(101.29, -16.72), ACRUX = raDecToWorld(186.65, -63.1);

let stars: StarCatalog;
beforeAll(async () => {
  fetchFromDisk();
  stars = await loadStars();
});

describe('one star from the ground', () => {
  it('converts directions both ways', () => {
    const { raDeg, decDeg } = worldToRaDec(SIRIUS);
    expect(raDeg).toBeCloseTo(101.29);
    expect(decDeg).toBeCloseTo(-16.72);
    expect(declination(SIRIUS, T)).toBeCloseTo(-16.75, 1);
  });

  it('is on the horizon when it rises and when it sets', () => {
    for (const place of [PARIS, QUITO, SYDNEY]) {
      const { nextRiseMs, nextSetMs, highestDeg } = passage(SIRIUS, place, T);
      expect(azAlt(SIRIUS, place, nextRiseMs!).altDeg).toBeCloseTo(0, 1);
      expect(azAlt(SIRIUS, place, nextSetMs!).altDeg).toBeCloseTo(0, 1);
      expect(azAlt(SIRIUS, place, nextRiseMs! + MINUTE).altDeg).toBeGreaterThan(0);
      expect(azAlt(SIRIUS, place, nextSetMs! + MINUTE).altDeg).toBeLessThan(0);
      const seen = Array.from({ length: 24 * 12 }, (_, i) => azAlt(SIRIUS, place, T + i * 5 * MINUTE).altDeg);
      expect(Math.max(...seen)).toBeCloseTo(highestDeg, 1);
    }
  });

  it('knows what never sets and what never rises', () => {
    expect(passage(POLARIS, PARIS, T)).toMatchObject({ nextRiseMs: null, nextSetMs: null });
    expect(passage(ACRUX, PARIS, T).highestDeg).toBeLessThan(0);
    expect(nextGoodView(ACRUX, PARIS, T)).toBeNull();
  });

  it('finds a dark sky with the star in it', () => {
    const noon = Date.UTC(2027, 6, 1, 12);
    expect(isDaylight(PARIS, noon)).toBe(true);
    const night = nextGoodView(SIRIUS, PARIS, noon)!;
    expect(azAlt(SIRIUS, PARIS, night).altDeg).toBeGreaterThan(14);
    expect(sunAltitude(PARIS, night)).toBeLessThan(-12);
    // Sirius hides behind the Sun in July and comes back before dawn at the end of August.
    expect(new Date(night).getUTCMonth()).toBeGreaterThanOrEqual(7);
  });

  it('gives the usual month for looking at a constellation', () => {
    expect(bestEveningMonth(84)).toBe(0); // Orion: January
    expect(bestEveningMonth(253)).toBe(6); // Scorpius: July
  });
});

describe('whole figures', () => {
  const orion = [raDecToWorld(88.8, 7.4), raDecToWorld(78.6, -8.2), raDecToWorld(86.9, -9.7)];
  it('tells from where they can be seen', () => {
    expect(figureVisibility(orion, 48.9, T)).toBe('rises-and-sets');
    expect(figureVisibility(orion, 85, T)).toBe('partly');
    expect(figureVisibility([ACRUX], 48.9, T)).toBe('never');
    const { south, north } = visibleLatitudes(orion, T);
    expect(south).toBeCloseTo(-82.6, 0);
    expect(north).toBeCloseTo(80.3, 0);
  });
  it('measures them', () => {
    const { center, radiusDeg } = figureExtent(orion);
    for (const direction of orion) expect(angleBetweenDeg(center, direction)).toBeLessThanOrEqual(radiusDeg);
    expect(radiusDeg).toBeLessThan(15);
  });
});

describe('counting', () => {
  it('splits the sky in two halves', () => {
    const total = stars.count;
    const { up, below } = countNow(stars.directions, PARIS, T);
    expect(up + below).toBe(total);
    expect(up / total).toBeGreaterThan(0.4);
    expect(up / total).toBeLessThan(0.6);
  });
  it('hides nothing at the equator and half the sky at the poles', () => {
    const equator = countEver(stars.directions, 0, T), pole = countEver(stars.directions, 90, T);
    expect([equator.always, equator.never]).toEqual([0, 0]);
    expect(pole.sometimes).toBe(0);
    const north = countEver(stars.directions, 48.86, T), south = countEver(stars.directions, -48.86, T);
    expect([north.always, north.never]).toEqual([south.never, south.always]);
  });
});

describe('what the catalogue numbers mean', () => {
  it('describes well-known stars', () => {
    expect([1.85, 0, 0.65].map(starColor)).toEqual(['red', 'white', 'yellow']); // Betelgeuse, Vega, the Sun
    expect([1.85, 0, 0.65].map(comparedToSun)).toEqual(['cooler', 'hotter', 'similar']);
    expect(temperature(0.65).celsius).toBeGreaterThan(5200);
    expect(temperature(0.65).celsius).toBeLessThan(5800);
    expect(temperature(-0.24).atLeast).toBe(true);
    expect(timesTheSun(-1.46, 8.6)).toBe(20); // Sirius
    expect([-1.46, 3, 4.5, 6].map(skyNeeded)).toEqual(['city', 'town', 'village', 'dark']);
  });
  it('never dates the light more exactly than the distance allows', () => {
    expect(lightLeft(8.6, DISTANCE_QUALITY.good, T)).toEqual({ kind: 'year', year: 2018 });
    expect(lightLeft(433, DISTANCE_QUALITY.good, T)).toEqual({ kind: 'year', year: 1600 });
    expect(lightLeft(2600, DISTANCE_QUALITY.good, T)).toMatchObject({ kind: 'ago' });
    expect(lightLeft(2600, DISTANCE_QUALITY.unknown, T)).toBeNull();
  });
});

describe('pointing at something', () => {
  const inFrontOf = (view: Viewpoint, target: SkyTarget): Vec3 => {
    const pose = cameraPose(view, T);
    return rotate(conjugate(pose.orientation), target.direction);
  };
  const figure: SkyTarget = { direction: SIRIUS, radiusDeg: 12, distanceLy: null };

  it('has it straight ahead, or above the ground that hides it', () => {
    const place = passage(SIRIUS, PARIS, T).altDeg > 0 ? PARIS : SYDNEY;
    const view = aimAt(standAt(place), figure, T, 1.6, PARIS);
    if (view.kind !== 'surface') throw new Error('left the ground');
    const { azDeg, altDeg } = azAlt(SIRIUS, place, T);
    expect(view.lookAzDeg).toBeCloseTo(azDeg);
    expect(view.lookAltDeg).toBeCloseTo(Math.max(altDeg, 8));
    expect(view.track).toBeUndefined();
    const hidden = aimAt(standAt(PARIS), { ...figure, direction: ACRUX }, T, 1.6, PARIS);
    expect(hidden).toMatchObject({ lookAltDeg: 8 });
  });

  it('keeps it inside the picture when circling a planet, in every direction', () => {
    for (const direction of [POLARIS, SIRIUS, ACRUX, raDecToWorld(200, 10), raDecToWorld(270, -66.6)]) {
      const view = aimAt(EARTH_AND_MOON, { direction, radiusDeg: 0, distanceLy: 10 }, T, 1.6, PARIS);
      const [x, y, z] = inFrontOf(view, { direction, radiusDeg: 0, distanceLy: 10 });
      expect(z).toBeLessThan(0);
      if (view.kind !== 'orbit') throw new Error('left the orbit');
      expect(Math.atan(Math.hypot(x, y) / -z) * 180 / Math.PI).toBeLessThan(view.fovDeg / 2);
    }
  });

  it('shows figures on the star globe, also when starting from the galaxy', () => {
    const real: Viewpoint = { ...outsideView(PARIS, T), arrangement: 'space' };
    expect(aimAt(real, figure, T, 1.6, PARIS)).toMatchObject({ kind: 'stars', arrangement: 'dome' });
    expect(aimAt(MILKY_WAY, figure, T, 1.6, SYDNEY)).toMatchObject({ kind: 'stars', latDeg: SYDNEY.latDeg });
  });
});

it('never stops where the galaxy is half faded in', () => {
  const from: Viewpoint = { ...outsideView(PARIS, T), arrangement: 'space' };
  for (const distanceLy of [4, 500, 1700, 1900, 2600, 3000, 9000, 20_000]) {
    const view = aimAt(from, { direction: SIRIUS, radiusDeg: 0, distanceLy }, T, 1.6, PARIS);
    if (view.kind !== 'stars') throw new Error('left the stars');
    expect(view.distanceLy <= 6000 || view.distanceLy >= 50_000).toBe(true);
    expect(view.distanceLy).toBeGreaterThan(2 * distanceLy);
  }
});

describe('searching the solar system', () => {
  it('finds bodies in both languages, with or without accents', () => {
    const first = (query: string): string | undefined => searchBodies(query)[0]?.label;
    expect(first('moon')).toBe(first('lune'));
    expect(first('venus')).toBe(first('VÉNUS'));
    expect(first('sun')).toBe(first('soleil'));
    expect(searchBodies('zzz')).toEqual([]);
  });
});

describe('real numbers', () => {
  it('gives the tilts', () => {
    expect(axisTilt(T)).toBeCloseTo(23.4, 1);
    expect(moonOrbitTilt(T)).toBeGreaterThan(4.9);
    expect(moonOrbitTilt(T)).toBeLessThan(5.4);
  });
  it('confirms from the record what the panel says about Boston', async () => {
    const { spring, neap, near, far } = tideMeans(await loadTideRecord());
    expect(spring / neap).toBeGreaterThan(1.2);
    // "In Boston, the measured tide depends more on the distance."
    expect(near - far).toBeGreaterThan(spring - neap);
  });
});
