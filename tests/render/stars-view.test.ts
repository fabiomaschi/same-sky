import { Body, DefineStar, Equator, Observer } from 'astronomy-engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { bodyPosition, directionToAzAlt, skyPosition, starVisibility, surfaceFrame, type StarVisibility } from '../../src/astro';
import type { StarsView, Vec3 } from '../../src/core/types';
import { conjugate, dot, length, LY_KM, multiply, normalize, rotate, sub } from '../../src/core/vec';
import { loadStars, type StarCatalog } from '../../src/data';
import { cameraPose, LIMITS } from '../../src/render/camera';
import { blendStars } from '../../src/render/flight';
import { drag, zoom } from '../../src/render/navigate';
import { ALWAYS_UP, HEIGHT_NOW, horizonOf, NEVER_UP, STAR_SIDE, type Horizon } from '../../src/render/stars-view/halves';
import { ringRadii } from '../../src/render/stars-view/plane';
import { fetchFromDisk } from '../data/public-fetch';

const PLACES = [
  ['Paris', 48.857, 2.352], ['Quito', -0.1807, -78.4678], ['Cape Town', -33.925, 18.424], ['Tromsø', 69.649, 18.955],
  ['North Pole', 90, 0], ['South Pole', -90, 0], ['equator', 0, 100],
] as const;
const TIMES = ['2026-03-20T00:00:00Z', '2026-06-21T13:30:00Z', '2026-12-24T21:00:00Z', '1950-10-01T04:00:00Z'].map((t) => Date.parse(t));

/** The text that is compiled into the shader, run as JavaScript. */
const rule = (text: string): ((star: Vec3, h: Horizon) => number) => {
  const run = new Function('dot', 'star', 'up', 'nearPole', 'cosLat', `return ${text};`) as
    (d: typeof dot, star: Vec3, up: Vec3, nearPole: Vec3, cosLat: number) => number;
  return (star, h) => run(dot, star, h.up, h.nearPole, h.cosLat);
};
const heightNow = rule(HEIGHT_NOW), alwaysUp = rule(ALWAYS_UP), neverUp = rule(NEVER_UP);
/** Sines of angles this close to a border say nothing about the side: 0.03 degrees. */
const ON_THE_BORDER = 5e-4;

describe('colours of the stars view', () => {
  let catalog: StarCatalog;
  beforeAll(async () => { fetchFromDisk(); catalog = await loadStars(); });
  const someStars = (every: number): { star: Vec3; index: number }[] =>
    Array.from({ length: Math.floor(catalog.count / every) }, (_, i) => i * every).map((index) => {
      const [x, y, z] = catalog.directions.subarray(index * 3, index * 3 + 3);
      return { star: [x, y, z], index };
    });

  it('uses these very rules in the shader', () => {
    for (const text of [HEIGHT_NOW, ALWAYS_UP, NEVER_UP]) expect(STAR_SIDE).toContain(text);
  });

  it.each(PLACES)('%s: a star is "up now" exactly when its altitude is positive', (_, lat, lon) => {
    for (const time of TIMES) {
      const horizon = horizonOf(lat, lon, time), ground = surfaceFrame('earth', lat, lon, time);
      for (const { star } of someStars(23)) {
        const height = heightNow(star, horizon);
        expect(height).toBeCloseTo(Math.sin(directionToAzAlt(ground, star).altDeg * Math.PI / 180), 5);
      }
    }
  });

  it.each(PLACES)('%s: agrees with where Jupiter and Saturn stand', (name, latDeg, lonDeg) => {
    for (const time of TIMES) for (const body of ['jupiter', 'saturn'] as const) {
      const direction = normalize(sub(bodyPosition(body, time), bodyPosition('earth', time)));
      const { altDeg } = skyPosition(body, { body: 'earth', latDeg, lonDeg }, time);
      if (Math.abs(altDeg) > 0.05) expect(heightNow(direction, horizonOf(latDeg, lonDeg, time)) > 0, `${name} ${body}`).toBe(altDeg > 0);
    }
  });

  it.each(PLACES)('%s: "always up" and "never seen" agree with starVisibility', (name, lat, lon) => {
    const observer = new Observer(lat, lon, 0), date = new Date(TIMES[2]), horizon = horizonOf(lat, lon, TIMES[2]);
    for (const { star, index } of someStars(61)) {
      // The declination of the date, from an independent library: the poles wander among the stars.
      const [x, y, z] = star, tilt = 23.4392911 * Math.PI / 180;
      const equatorial = [x, -z * Math.cos(tilt) - y * Math.sin(tilt), y * Math.cos(tilt) - z * Math.sin(tilt)];
      const ra = (Math.atan2(equatorial[1], equatorial[0]) * 12 / Math.PI + 24) % 24;
      DefineStar(Body.Star1, ra, Math.asin(equatorial[2]) * 180 / Math.PI, 1000);
      const { dec } = Equator(Body.Star1, date, observer, true, false);
      const always = alwaysUp(star, horizon), never = neverUp(star, horizon);
      if (Math.min(Math.abs(always), Math.abs(never)) < ON_THE_BORDER) continue;
      const side: StarVisibility = always > 0 ? 'always' : never > 0 ? 'never' : 'rises-and-sets';
      expect(side, `${name}, star ${index}, declination ${dec}`).toBe(starVisibility(dec, lat));
    }
  });
});

const view: StarsView = {
  kind: 'stars', latDeg: 48.857, lonDeg: 2.352, placeName: 'Paris', arrangement: 'dome', colorBy: 'now', frame: 'horizon',
  distanceLy: 330, azimuthDeg: 210, elevationDeg: 18, fovDeg: 45,
};
const fromEarthLy = (v: StarsView, time: number): Vec3 => {
  const [x, y, z] = sub(cameraPose(v, time).positionKm, bodyPosition('earth', time));
  return [x / LY_KM, y / LY_KM, z / LY_KM];
};
const HOUR = 3_600_000;

describe('camera of the stars view', () => {
  it('stands at the wanted distance, height and side, and looks at the Earth', () => {
    const at = fromEarthLy({ ...view, azimuthDeg: 0 }, TIMES[0]), { up, north, east } = horizonOf(view.latDeg, view.lonDeg, TIMES[0]);
    expect(length(at)).toBeCloseTo(330, 4);
    expect(Math.asin(dot(normalize(at), up)) * 180 / Math.PI).toBeCloseTo(18, 5);
    expect(dot(at, north)).toBeGreaterThan(300);
    expect(dot(fromEarthLy({ ...view, azimuthDeg: 90 }, TIMES[0]), east)).toBeLessThan(-300);
    const ahead = rotate(cameraPose({ ...view, azimuthDeg: 0 }, TIMES[0]).orientation, [0, 0, -1]);
    expect(dot(ahead, normalize(at))).toBeCloseTo(-1, 8);
  });

  it('turns with the Earth in the horizon frame and stays with the stars in the other', () => {
    const moved = (frame: StarsView['frame']): number => {
      const a = fromEarthLy({ ...view, frame }, TIMES[0]), b = fromEarthLy({ ...view, frame }, TIMES[0] + 6 * HOUR);
      return length(sub(a, b));
    };
    expect(moved('stars')).toBeLessThan(0.01);
    expect(moved('horizon')).toBeGreaterThan(200);
  });

  it('zooms between one light year and 200,000', () => {
    const far = (factor: number): number => (zoom(view, factor) as StarsView).distanceLy;
    expect(far(2)).toBeCloseTo(660);
    expect(far(1e-9)).toBe(LIMITS.starsLy[0]);
    expect(far(1e9)).toBe(LIMITS.starsLy[1]);
  });

  it('never tips over when dragged', () => {
    const dragged = drag(view, 40, 5000, 0.1, TIMES[0]) as StarsView;
    expect(Math.abs(dragged.elevationDeg)).toBeLessThanOrEqual(90);
    expect(dragged.distanceLy).toBe(view.distanceLy);
  });

  const TRIPS: Record<string, StarsView> = {
    'to another place': { ...view, latDeg: -33.9, lonDeg: 151, placeName: 'Sydney' },
    'to the frame of the stars': { ...view, frame: 'stars', azimuthDeg: 30, elevationDeg: 10 },
    'far out': { ...view, arrangement: 'space', distanceLy: 100_000, elevationDeg: 30, azimuthDeg: 20 },
    'all at once': { ...view, frame: 'stars', latDeg: -80, lonDeg: -170, distanceLy: 2000, azimuthDeg: 10 },
  };
  it.each(Object.entries(TRIPS))('flies %s: exact ends, no jumps', (_, to) => {
    const time = TIMES[2], angle = (a: number, b: number): number => {
      const turn = multiply(conjugate(blendStars(view, to, a, time).pose.orientation), blendStars(view, to, b, time).pose.orientation);
      return 2 * Math.acos(Math.min(1, Math.abs(turn[3]))) * 180 / Math.PI;
    };
    const expectSame = (v: StarsView, e: number): void => {
      const a = blendStars(view, to, e, time).pose, b = cameraPose(v, time);
      expect(length(sub(a.positionKm, b.positionKm)) / (v.distanceLy * LY_KM)).toBeLessThan(1e-6);
      expect(Math.abs(a.orientation.reduce((sum, x, i) => sum + x * b.orientation[i], 0))).toBeCloseTo(1, 9);
    };
    expectSame(view, 0);
    expectSame(to, 1);
    for (let i = 0; i < 100; i++) expect(angle(i / 100, (i + 1) / 100)).toBeLessThan(6);
  });
});

it('draws the horizon with one or two rings of round numbers, whatever the scale', () => {
  for (let plane = 0.5; plane < 200_000; plane *= 1.37) {
    const rings = ringRadii(plane);
    expect(rings).toHaveLength(2);
    for (const ly of rings) {
      expect(ly).toBeLessThan(plane);
      expect(ly).toBeGreaterThan(plane / 12);
      expect([1, 2, 5]).toContain(Math.round(ly / 10 ** Math.floor(Math.log10(ly) + 1e-9)));
    }
  }
});
