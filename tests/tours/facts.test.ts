/**
 * The tours state facts about the real sky. Each one is recomputed here, at the time and place of
 * the step that says it, so that changing a date or a city cannot quietly make the text wrong.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import {
  BODIES, bodyOrientation, bodyPosition, nightOf, skyOfNight, directionToAzAlt, findEclipses, localSolarEclipse, moonPhase, nextMoonPhase, orbitState, riseSet,
  seasons, skyPosition, starVisibility, SUN_TIDE, sunlight, surfaceFrame, tideState, visibleSkyFraction,
} from '../../src/astro';
import { defaultState, paneTime } from '../../src/core/store';
import type { SurfaceView, Vec3 } from '../../src/core/types';
import {
  add, angleBetweenDeg, AU_KM, cross, DEG, dot, length, normalize, raDecToWorld, rotate, scale, sub,
} from '../../src/core/vec';
import { DISTANCE_QUALITY, loadStars, loadTideRecord, starIndexByHip, type StarCatalog, type TideRecord } from '../../src/data';
import { apparentSunPosition, sunCoveredBy } from '../../src/render/apparent';
import { TOURS } from '../../src/tours';
import {
  ATHENS, CAIRO, CAPE_TOWN, LIBREVILLE, LUXOR, MAR_DEL_PLATA, NAIROBI, NEW_DELHI, NORTH_POLE, PARIS, SYDNEY,
} from '../../src/tours/content/views';
import { resolveStep } from '../../src/tours/resolve';
import { fetchFromDisk } from '../data/public-fetch';

let stars: StarCatalog;
let boston: TideRecord;
beforeAll(async () => {
  fetchFromDisk();
  [stars, boston] = await Promise.all([loadStars(), loadTideRecord()]);
});
const directionOf = (index: number): Vec3 => {
  const [x, y, z] = stars.directions.subarray(index * 3, index * 3 + 3);
  return [x!, y!, z!];
};

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const LIGHT_KM_S = 299_792.458;
type Spot = Pick<SurfaceView, 'latDeg' | 'lonDeg'>;

/** Resolved state of the step with this title, plus the moment its clock stops. */
function step(tourId: string, title: string) {
  const tour = TOURS.find((t) => t.id === tourId)!;
  const index = tour.steps.findIndex((s) => s.title === title);
  if (index < 0) throw new Error(`No step "${title}" in ${tourId}`);
  const resolved = resolveStep(tour, index, defaultState());
  return { ...resolved, endMs: resolved.stopAtMs ?? resolved.timeMs };
}
const sky = (body: 'sun' | 'moon', spot: Spot, timeMs: number) =>
  skyPosition(body, { body: 'earth', latDeg: spot.latDeg, lonDeg: spot.lonDeg }, timeMs);
const eyeOf = (spot: Spot, timeMs: number): Vec3 =>
  surfaceFrame('earth', spot.latDeg, spot.lonDeg, timeMs).positionKm;
/** From an eye on the ground to a body, as drawn. */
const lineOfSight = (body: 'sun' | 'moon', spot: Spot, timeMs: number): Vec3 =>
  sub(body === 'sun' ? apparentSunPosition('earth', timeMs) : bodyPosition(body, timeMs), eyeOf(spot, timeMs));

/** J2000 right ascension and declination, degrees. */
const STARS = {
  Polaris: [37.95, 89.26], Alnilam: [84.05, -1.2], Betelgeuse: [88.79, 7.41], Rigel: [78.63, -8.2],
  Antares: [247.35, -26.43], Acrux: [186.65, -63.1], Gacrux: [187.79, -57.11], Mimosa: [191.93, -59.69],
  Imai: [183.79, -58.75],
} as const satisfies Record<string, readonly [number, number]>;
type StarName = keyof typeof STARS;
const CROSS: StarName[] = ['Acrux', 'Gacrux', 'Mimosa', 'Imai'];
const ORION: StarName[] = ['Betelgeuse', 'Alnilam', 'Rigel'];
const starDirection = (name: StarName): Vec3 => raDecToWorld(STARS[name][0], STARS[name][1]);
const star = (name: StarName, spot: Spot, timeMs: number) =>
  directionToAzAlt(surfaceFrame('earth', spot.latDeg, spot.lonDeg, timeMs), starDirection(name));

/** Clockwise angle on the picture from "up" to the direction of `to`, for someone looking at `from`. */
function pictureAngleDeg(spot: Spot, timeMs: number, from: Vec3, to: Vec3): number {
  const { up } = surfaceFrame('earth', spot.latDeg, spot.lonDeg, timeMs);
  const forward = normalize(from);
  const right = normalize(cross(forward, up));
  const screenUp = cross(right, forward);
  const d = sub(normalize(to), forward);
  return Math.atan2(dot(d, right), dot(d, screenUp)) / DEG;
}
const unit = (azDeg: number, altDeg: number): Vec3 => [
  Math.cos(altDeg * DEG) * Math.sin(azDeg * DEG), Math.sin(altDeg * DEG), Math.cos(altDeg * DEG) * Math.cos(azDeg * DEG),
];
const isInPicture = (view: SurfaceView, target: { azDeg: number; altDeg: number }): boolean =>
  angleBetweenDeg(unit(view.lookAzDeg, view.lookAltDeg), unit(target.azDeg, target.altDeg)) < view.fovDeg / 2;

/* ----------------------------------------------------------- all ground views */

const groundViews = TOURS.flatMap((tour) => tour.steps.flatMap((s, index) => {
  const resolved = resolveStep(tour, index, defaultState());
  return resolved.panes.flatMap((pane) => (pane.view.kind === 'surface'
    ? [{ name: `${tour.id} / ${s.title} / ${pane.view.placeName}`, tour: tour.id, view: pane.view, resolved, layers: { ...resolved.layers, ...pane.layers } }] : []));
}));

test.each(groundViews.filter((g) => g.view.track && g.layers.ground))('followed body is up: $name', ({ view, resolved }) => {
  for (const t of [resolved.timeMs, resolved.stopAtMs ?? resolved.timeMs]) {
    expect(sky(view.track as 'sun' | 'moon', view, t).altDeg).toBeGreaterThan(5);
  }
});

// Nautical dark: the brighter constellations are out. Summer nights in Paris do not get much darker.
test.each(groundViews.filter((g) => ['same-stars', 'star-distances', 'where-are-we'].includes(g.tour) && g.layers.atmosphere))(
  'the sky is dark: $name', ({ view, resolved }) => {
    for (const t of [resolved.timeMs, resolved.stopAtMs ?? resolved.timeMs]) {
      expect(sky('sun', view, t).altDeg).toBeLessThan(-12);
    }
  });

/* --------------------------------------------------------------- where are we */

describe('where-are-we', () => {
  test('sizes and distances', () => {
    const earthWidth = 2 * BODIES.earth.radiusKm;
    expect(Math.abs(earthWidth - 12_700)).toBeLessThan(100);
    expect(Math.round(384_000 / earthWidth)).toBe(30);
    expect(384_000 / LIGHT_KM_S).toBeGreaterThan(1);
    expect(AU_KM / LIGHT_KM_S / 60).toBeCloseTo(8.3, 1);
    const airlinerDays = Math.PI * earthWidth / 900 / 24;
    expect(airlinerDays).toBeGreaterThan(1.7);
    expect(airlinerDays).toBeLessThan(2.2);
  });
  test('Neptune', () => {
    const neptune = length(bodyPosition('neptune', step('where-are-we', 'The whole solar system').timeMs));
    expect(Math.round(neptune / AU_KM)).toBe(30);
    expect(Math.round(neptune / LIGHT_KM_S / 3600)).toBe(4);
  });
  test('basketball Earth: the Moon is a tennis ball a bit more than 7 m away', () => {
    const basketballCm = 24, tennisBallCm = 6.7;
    expect(384_400 / (2 * BODIES.earth.radiusKm) * basketballCm / 100).toBeCloseTo(7.2, 1);
    expect(Math.abs(basketballCm * BODIES.moon.radiusKm / BODIES.earth.radiusKm - tennisBallCm)).toBeLessThan(0.3);
  });
});

/* ---------------------------------------------------------------- Moon phases */

describe('moon-phases', () => {
  const at = (title: string) => step('moon-phases', title);

  test.each([
    ['New Moon', 0], ['First Quarter', 90], ['Full Moon', 180], ['Last Quarter', 270],
  ] as const)('%s stops at the right moment', (title, angle) => {
    const found = moonPhase(at(title).endMs);
    expect(found.name).toBe(title);
    expect(Math.abs(((found.angleDeg - angle + 540) % 360) - 180)).toBeLessThan(0.1);
  });

  test('the opening crescent is thin, and full eleven days later', () => {
    const { timeMs } = at('A Moon with a missing piece');
    expect(moonPhase(timeMs).name).toBe('Waxing Crescent');
    expect(moonPhase(timeMs).illuminated).toBeLessThan(0.2);
    expect(moonPhase(timeMs + 11 * DAY_MS).name).toBe('Full Moon');
  });

  test('the all-month picture of the Moon stays upright and never shows the Sun', () => {
    const { timeMs, endMs, panes } = at('One month, seen from above');
    const { layers } = panes[1]!;
    // Below the horizon of the pole for half of the month, so the ground must be off.
    expect(layers).toMatchObject({ ground: false, atmosphere: false });
    const north = raDecToWorld(0, 90);
    for (let t = timeMs; t <= endMs; t += 6 * HOUR_MS) {
      const moon = lineOfSight('moon', NORTH_POLE, t), sun = lineOfSight('sun', NORTH_POLE, t);
      expect(Math.abs(pictureAngleDeg(NORTH_POLE, t, moon, north))).toBeLessThan(2);
      // Tall panes on phones show about one degree above the Moon, and the Sun has a wide glow.
      expect(angleBetweenDeg(moon, sun)).toBeGreaterThan(3);
    }
  });

  test('one month from above runs from New Moon to New Moon', () => {
    const { timeMs, endMs } = at('One month, seen from above');
    expect(Math.abs(nextMoonPhase(0, timeMs - DAY_MS) - timeMs)).toBeLessThan(120_000);
    expect(Math.abs(nextMoonPhase(0, timeMs + DAY_MS) - endMs)).toBeLessThan(9 * HOUR_MS);
  });

  test('the quarter Moon is far from the shadow of the Earth', () => {
    const { timeMs } = at('It is not the shadow of the Earth');
    const earth = bodyPosition('earth', timeMs);
    expect(angleBetweenDeg(earth, sub(bodyPosition('moon', timeMs), earth))).toBeGreaterThan(85);
  });

  test('three cities, one phase, three tilts', () => {
    const { timeMs } = at('Same Moon, three places');
    expect(moonPhase(timeMs).name).toBe('Waxing Crescent');
    const brightEdge = (spot: Spot) =>
      pictureAngleDeg(spot, timeMs, lineOfSight('moon', spot, timeMs), lineOfSight('sun', spot, timeMs));
    const paris = brightEdge(PARIS), capeTown = brightEdge(CAPE_TOWN);
    // 90 = lit on the right, 180 = lit from below (a boat), -90 = lit on the left.
    expect(paris).toBeGreaterThan(90);
    expect(paris).toBeLessThan(150);
    expect(Math.abs(brightEdge(LIBREVILLE))).toBeGreaterThan(155);
    expect(capeTown).toBeLessThan(-90);
    expect(capeTown).toBeGreaterThan(-150);
    for (const spot of [PARIS, LIBREVILLE, CAPE_TOWN]) expect(sky('sun', spot, timeMs).altDeg).toBeLessThan(-6);
  });

  test('the Full Moon rises over Paris just after sunset', () => {
    const { timeMs, endMs, panes } = at('Go and look!');
    expect(moonPhase(timeMs).name).toBe('Full Moon');
    const sunset = riseSet('sun', PARIS, Date.parse('2027-01-22T12:00:00Z')).setMs!;
    const moonrise = riseSet('moon', PARIS, Date.parse('2027-01-23T00:00:00Z')).riseMs!;
    expect(moonrise - sunset).toBeGreaterThan(0);
    expect(moonrise - sunset).toBeLessThan(HOUR_MS / 2);
    for (const t of [timeMs, endMs]) {
      const moon = sky('moon', PARIS, t);
      expect(moon.altDeg).toBeGreaterThan(0);
      expect(isInPicture(panes[0]!.view as SurfaceView, moon)).toBe(true);
    }
  });

  test('the last quarter rises in the middle of the night and is up on the way to school', () => {
    const rise = new Date(riseSet('moon', PARIS, at('Last Quarter').endMs).riseMs!);
    const parisHour = (rise.getUTCHours() + 1) % 24;
    expect([23, 0, 1, 2]).toContain(parisHour);
    const school = Date.parse('2027-01-29T07:45:00Z');
    expect(sky('moon', PARIS, school).altDeg).toBeGreaterThan(5);
    expect(sky('sun', PARIS, school).altDeg).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------- eclipses */

describe('eclipses', () => {
  const at = (title: string) => step('eclipses', title);
  /** Distance between the centre of the Earth and the axis of the Moon's shadow. */
  const shadowMissKm = (t: number) => {
    const moon = bodyPosition('moon', t);
    const axis = normalize(moon);
    const toEarth = sub(bodyPosition('earth', t), moon);
    return length(sub(toEarth, scale(axis, dot(toEarth, axis))));
  };
  /** The two discs exactly as they appear on screen. */
  const discs = (spot: Spot, t: number) => ({
    sunDeg: sky('sun', spot, t).angularDiameterDeg / 2,
    moonDeg: sky('moon', spot, t).angularDiameterDeg / 2,
    apartDeg: angleBetweenDeg(lineOfSight('sun', spot, t), lineOfSight('moon', spot, t)),
  });
  const coveredShare = (spot: Spot, t: number) =>
    sunCoveredBy('moon', eyeOf(spot, t), apparentSunPosition('earth', t), t);

  test('2 August 2027 is a total solar eclipse', () => {
    const { timeMs, endMs } = at('Solar eclipse: the Moon in front');
    const [eclipse] = findEclipses(timeMs - DAY_MS, 1);
    expect(eclipse).toMatchObject({ type: 'solar', kind: 'total' });
    expect(new Date(eclipse!.peakMs).toISOString()).toMatch(/^2027-08-02/);
    expect(Math.abs(eclipse!.peakMs - endMs)).toBeLessThan(120_000);
    // The shadow falls on the half of the Earth that faces the camera.
    expect(sky('sun', eclipse!.greatest!, endMs).altDeg).toBeGreaterThan(45);
  });

  test('Luxor: more than six minutes of totality, and the picture pauses in the middle', () => {
    const { timeMs, endMs } = at('On the ground in Luxor');
    const local = localSolarEclipse(LUXOR, timeMs);
    expect(local.kind).toBe('total');
    expect(local.totalEndMs! - local.totalStartMs!).toBeGreaterThan(6 * 60_000);
    expect(timeMs).toBeLessThan(local.startMs);
    const { sunDeg, moonDeg, apartDeg } = discs(LUXOR, endMs);
    expect(apartDeg).toBeLessThan((moonDeg - sunDeg) / 3);
  });

  test('the same minute: total in Luxor, a slice left in Cairo, more than half in Athens', () => {
    const { timeMs } = at('A narrow path');
    expect(coveredShare(LUXOR, timeMs)).toBe(1);
    expect(coveredShare(CAIRO, timeMs)).toBeGreaterThan(0.85);
    expect(coveredShare(CAIRO, timeMs)).toBeLessThan(0.97);
    expect(1 - coveredShare(ATHENS, timeMs)).toBeGreaterThan(0.5);
    expect(1 - coveredShare(ATHENS, timeMs)).toBeLessThan(0.7);
    const up = (spot: Spot) => surfaceFrame('earth', spot.latDeg, spot.lonDeg, timeMs).up;
    expect(Math.abs(angleBetweenDeg(up(LUXOR), up(CAIRO)) * DEG * 6371 - 500)).toBeLessThan(25);
  });

  test('Sun and Moon: 400 times bigger, 400 times farther, same size in the sky', () => {
    expect(Math.abs(BODIES.sun.radiusKm / BODIES.moon.radiusKm - 400)).toBeLessThan(15);
    expect(Math.abs(AU_KM / 384_400 - 400)).toBeLessThan(15);
    const { sunDeg, moonDeg } = discs(PARIS, at('A wonderful coincidence').timeMs);
    expect(Math.abs(sunDeg / moonDeg - 1)).toBeLessThan(0.08);
    expect(2 * moonDeg).toBeGreaterThan(0.45);
    expect(2 * moonDeg).toBeLessThan(0.6);
  });

  test('the New Moon of 6 May 2027 misses the Earth by more than 30,000 km, above', () => {
    const { timeMs } = at('Why not every month?');
    expect(Math.abs(nextMoonPhase(0, timeMs - DAY_MS) - timeMs)).toBeLessThan(120_000);
    expect(shadowMissKm(timeMs)).toBeGreaterThan(30_000);
    expect(bodyPosition('moon', timeMs)[1]).toBeGreaterThan(bodyPosition('earth', timeMs)[1]);
    expect(findEclipses(timeMs - DAY_MS, 1)[0]!.peakMs).toBeGreaterThan(timeMs + 30 * DAY_MS);
  });

  test('the orbit is tilted by five degrees, and solar eclipses come about every six months', () => {
    const { timeMs, endMs } = at('A tilted path');
    let highestDeg = 0;
    for (let t = timeMs; t < timeMs + 28 * DAY_MS; t += 2 * HOUR_MS) {
      const d = sub(bodyPosition('moon', t), bodyPosition('earth', t));
      highestDeg = Math.max(highestDeg, Math.asin(d[1] / length(d)) / DEG);
    }
    expect(Math.abs(highestDeg - 5)).toBeLessThan(0.4);
    expect(shadowMissKm(endMs)).toBeLessThan(BODIES.earth.radiusKm);
    const solar = findEclipses(timeMs, 12).filter((e) => e.type === 'solar').map((e) => e.peakMs);
    const months = (solar[1]! - solar[0]!) / (30.4 * DAY_MS);
    expect(months).toBeGreaterThan(5);
    expect(months).toBeLessThan(7);
  });

  test('31 December 2028 is a total lunar eclipse, seen from all three cities', () => {
    const { timeMs, endMs } = at('Lunar eclipse: the Moon in our shadow');
    const [eclipse] = findEclipses(timeMs - DAY_MS, 1);
    expect(eclipse).toMatchObject({ type: 'lunar', kind: 'total' });
    const world = at('Half of the world is watching').timeMs;
    for (const t of [endMs, at('The red Moon').endMs, world]) expect(Math.abs(eclipse!.peakMs - t)).toBeLessThan(120_000);
    for (const spot of [NAIROBI, NEW_DELHI, SYDNEY]) {
      expect(sky('moon', spot, world).altDeg).toBeGreaterThan(10);
      expect(sky('sun', spot, world).altDeg).toBeLessThan(-12);
    }
  });

  test('6 February 2027: a ring over Mar del Plata, because the Moon is farther away', () => {
    const { timeMs, endMs } = at('The ring of fire');
    const local = localSolarEclipse(MAR_DEL_PLATA, timeMs - HOUR_MS);
    expect(local.kind).toBe('annular');
    const { sunDeg, moonDeg, apartDeg } = discs(MAR_DEL_PLATA, endMs);
    expect(moonDeg).toBeLessThan(sunDeg);
    expect(apartDeg).toBeLessThan((sunDeg - moonDeg) / 2);
    const moonKm = (t: number) => length(sub(bodyPosition('moon', t), bodyPosition('earth', t)));
    expect(Math.abs(moonKm(endMs) - moonKm(at('A narrow path').timeMs) - 45_000)).toBeLessThan(1000);
  });
});

/* ----------------------------------------------------------------- same stars */

describe('same-stars', () => {
  const at = (title: string) => step('same-stars', title);

  test('all three friends see Orion: standing, on its side, upside down', () => {
    const { timeMs, panes } = at('Three friends look up');
    for (const pane of panes) {
      const view = pane.view as SurfaceView;
      for (const name of ORION) {
        const position = star(name, view, timeMs);
        expect(position.altDeg, `${name} from ${view.placeName}`).toBeGreaterThan(20);
        expect(isInPicture(view, position)).toBe(true);
      }
    }
    // Direction from the feet to the shoulders of Orion on the picture: 0 = up.
    const feet = starDirection('Rigel'), shoulders = starDirection('Betelgeuse');
    const tilt = (spot: Spot) => Math.abs(pictureAngleDeg(spot, timeMs, feet, shoulders));
    expect(tilt(PARIS)).toBeLessThan(60);
    expect(tilt(LIBREVILLE)).toBeGreaterThan(60);
    expect(tilt(LIBREVILLE)).toBeLessThan(135);
    expect(tilt(CAPE_TOWN)).toBeGreaterThan(125);
  });

  test('the horizon cuts the stars in halves', () => {
    const { timeMs } = at('A flat plane without end');
    const { up } = surfaceFrame('earth', PARIS.latDeg, PARIS.lonDeg, timeMs);
    let above = 0;
    for (let i = 0; i < stars.count; i++) if (dot(directionOf(i), up) > 0) above++;
    expect(Math.abs(above / stars.count - 0.5)).toBeLessThan(0.05);
  });

  test('one day on the clock is one round of the plane, with sidereal precision', () => {
    for (const title of ['The plane sweeps through the stars', 'Always, sometimes, never', 'Three friends, three planes', 'Two special places']) {
      const { timeMs, endMs } = at(title);
      const zenith = (t: number) => surfaceFrame('earth', PARIS.latDeg, PARIS.lonDeg, t).up;
      expect(angleBetweenDeg(zenith(timeMs), zenith(endMs)), title).toBeLessThan(0.5);
      // Half a round later it looks elsewhere.
      expect(angleBetweenDeg(zenith(timeMs), zenith((timeMs + endMs) / 2)), title).toBeGreaterThan(80);
    }
  });

  test('always, sometimes, never: Polaris is golden for Paris, the Cross is grey', () => {
    expect(STARS.Polaris[1]).toBeGreaterThan(89);
    expect(starVisibility(STARS.Polaris[1], PARIS.latDeg)).toBe('always');
    for (const name of CROSS) expect(starVisibility(STARS[name][1], PARIS.latDeg)).toBe('never');
  });

  test('the axis points at Polaris, 0.6 degrees beside it, a little more than the full Moon', () => {
    const { timeMs } = at('The star above the axis');
    const pole = rotate(bodyOrientation('earth', timeMs), [0, 1, 0]);
    const polaris = directionOf(starIndexByHip(stars, 11767));
    expect(angleBetweenDeg(pole, polaris).toFixed(1)).toBe('0.6');
    expect(skyPosition('moon', { body: 'earth', ...PARIS }, timeMs).angularDiameterDeg).toBeLessThan(0.6);
  });

  test('one night in June and one in December: hours of darkness, share of the sky, Orion by day', () => {
    const state = { ...defaultState(), ...at('One night in June, one night in December') };
    const [june, december] = [paneTime(state, 0), paneTime(state, 1)];
    expect([june, december].map((ms) => new Date(ms).toISOString().slice(5, 10))).toEqual(['06-21', '12-21']);
    expect([june, december].map((ms) => Math.round(nightOf(PARIS.latDeg, ms).darkHours))).toEqual([4, 13]);
    expect([june, december].map((ms) => Math.round(skyOfNight(PARIS.latDeg, ms).seen * 100))).toEqual([62, 79]);
    // Orion never shows in the dark of the June night, and does in December.
    const shows = (ms: number) => Array.from({ length: 144 }, (_, i) => ms + (i - 72) * HOUR_MS / 6)
      .some((time) => star('Alnilam', PARIS, time).altDeg > 0 && sky('sun', PARIS, time).altDeg < -12);
    expect([june, december].map(shows)).toEqual([false, true]);
  });

  test('Cape Town misses the north, Libreville misses hardly anything', () => {
    expect(starVisibility(STARS.Polaris[1], CAPE_TOWN.latDeg)).toBe('never');
    const [paris, libreville, capeTown] = [PARIS, LIBREVILLE, CAPE_TOWN].map((c) => visibleSkyFraction(c.latDeg).never);
    expect(libreville).toBeLessThan(0.001);
    expect(Math.min(paris!, capeTown!)).toBeGreaterThan(0.08);
  });

  test('pole: always the same half; equator: everything rises and sets', () => {
    expect(visibleSkyFraction(90).always).toBeCloseTo(0.5);
    expect(visibleSkyFraction(90).sometimes).toBeCloseTo(0);
    expect(visibleSkyFraction(0).sometimes).toBeCloseTo(1);
    for (const name of ['Polaris', ...CROSS] as const) expect(starVisibility(STARS[name][1], LIBREVILLE.latDeg)).toBe('rises-and-sets');
  });

  test('on the ground: a circle around Polaris, straight up at the equator, the Cross as a signpost', () => {
    const { timeMs, panes } = at('Back on the ground');
    const polaris = star('Polaris', PARIS, timeMs);
    expect(Math.abs(polaris.altDeg - PARIS.latDeg)).toBeLessThan(1);
    expect(isInPicture(panes[0]!.view as SurfaceView, polaris)).toBe(true);
    // What stood due east on the horizon has hardly moved sideways two hours later.
    const frame = (t: number) => surfaceFrame('earth', LIBREVILLE.latDeg, LIBREVILLE.lonDeg, t);
    const { azDeg, altDeg } = directionToAzAlt(frame(timeMs + 2 * HOUR_MS), frame(timeMs).east);
    expect(altDeg).toBeGreaterThan(29);
    expect(Math.abs(azDeg - 90)).toBeLessThan(1);
    for (const name of CROSS) expect(starVisibility(STARS[name][1], CAPE_TOWN.latDeg)).toBe('always');
    // The usual recipe: prolong the long side by about 4.5 times its length.
    const top = starDirection('Gacrux'), foot = starDirection('Acrux');
    const reached = normalize(add(foot, scale(sub(foot, top), 4.5)));
    expect(angleBetweenDeg(reached, raDecToWorld(0, -90))).toBeLessThan(6);
  });

  test('stars come back four minutes earlier every day, two hours in a month, one day in a year', () => {
    const { timeMs } = at('And the time of year?');
    const EARLIER_MS = 236_000; // 3 min 56 s
    const now = star('Alnilam', PARIS, timeMs);
    for (const days of [1, 30]) {
      const later = star('Alnilam', PARIS, timeMs + days * (DAY_MS - EARLIER_MS));
      expect(Math.abs(later.azDeg - now.azDeg)).toBeLessThan(0.05);
      expect(Math.abs(later.altDeg - now.altDeg)).toBeLessThan(0.05);
    }
    expect(Math.abs(30 * EARLIER_MS / HOUR_MS - 2)).toBeLessThan(0.05);
    expect(Math.abs(365.25 * EARLIER_MS / DAY_MS - 1)).toBeLessThan(0.01);
  });

  test('the rule: latitude is the radius of the hidden circle', () => {
    expect(Math.round(PARIS.latDeg)).toBe(49);
    expect(Math.round(-CAPE_TOWN.latDeg)).toBe(34);
    for (const lat of [PARIS.latDeg, CAPE_TOWN.latDeg]) {
      const towardsHiddenPole = -Math.sign(lat);
      expect(starVisibility(towardsHiddenPole * (90 - Math.abs(lat) + 0.1), lat)).toBe('never');
      expect(starVisibility(towardsHiddenPole * (90 - Math.abs(lat) - 0.1), lat)).toBe('rises-and-sets');
    }
    expect(visibleSkyFraction(0).never).toBeCloseTo(0);
  });

  test('Paris: Orion in January, Antares in June at the same time of night', () => {
    const january = at('And the time of year?'), june = at('Same place, same time, in June');
    const view = january.panes[0]!.view as SurfaceView;
    for (const name of ORION) {
      expect(isInPicture(view, star(name, PARIS, january.timeMs))).toBe(true);
      expect(star(name, PARIS, june.timeMs).altDeg).toBeLessThan(-20);
    }
    const antares = star('Antares', PARIS, june.timeMs);
    expect(antares.altDeg).toBeGreaterThan(10);
    expect(isInPicture(view, antares)).toBe(true);
    // The Sun keeps clocks, so "same time" means the same UTC time of day.
    expect(january.timeMs % DAY_MS).toBe(june.timeMs % DAY_MS);
  });

  test('in June, Orion is high in the south at lunch time, near the Sun', () => {
    const { timeMs, panes } = at('Orion is up in the daytime');
    const view = panes[0]!.view as SurfaceView;
    const sun = sky('sun', PARIS, timeMs);
    expect(sun.altDeg).toBeGreaterThan(60);
    expect(isInPicture(view, sun)).toBe(true);
    for (const name of ORION) {
      const position = star(name, PARIS, timeMs);
      expect(position.altDeg).toBeGreaterThan(30);
      expect(Math.abs(position.azDeg - 180)).toBeLessThan(25);
      expect(isInPicture(view, position)).toBe(true);
    }
  });

  test('from the Sun side, Orion is behind the Earth in January and not in June', () => {
    const { timeMs, endMs } = at('The night side looks another way');
    // Seen from the Sun, the background of the Earth lies in the direction of the Earth itself.
    expect(angleBetweenDeg(bodyPosition('earth', timeMs), starDirection('Alnilam'))).toBeLessThan(35);
    expect(angleBetweenDeg(bodyPosition('earth', endMs), starDirection('Alnilam'))).toBeGreaterThan(140);
    expect(angleBetweenDeg(bodyPosition('earth', endMs), starDirection('Antares'))).toBeLessThan(35);
  });

  test('the last picture has a star for all three to share', () => {
    const { timeMs, panes } = at('The answer');
    for (const pane of panes) {
      const view = pane.view as SurfaceView;
      expect(star('Antares', view, timeMs).altDeg, view.placeName).toBeGreaterThan(10);
    }
  });
});

/* ------------------------------------------------------------- star distances */

describe('star-distances', () => {
  const at = (title: string) => step('star-distances', title);
  const indexOf = (name: string) => stars.names.find((entry) => entry.name === name)?.index ?? expect.fail(`No star ${name}`);
  const lightYears = (name: string) => stars.distancesLy[indexOf(name)]!;
  /** Share of all stars in the catalogue, most of them measured, that are nearer than this. */
  const shareWithin = (ly: number) => stars.distancesLy.filter((d) => d < ly).length / stars.count;

  test('a light year', () => {
    expect(LIGHT_KM_S * 365.25 * 86_400 / 1e12).toBeGreaterThan(9.3);
    expect(LIGHT_KM_S * 365.25 * 86_400 / 1e12).toBeLessThan(10);
  });

  test('every distance we quote is well measured', () => {
    for (const name of ['Rigil Kentaurus', 'Arcturus', 'Bellatrix', 'Alnitak']) {
      expect(stars.distanceQuality[indexOf(name)], name).toBe(DISTANCE_QUALITY.good);
    }
  });

  test('distances differ hundreds of times', () => {
    const sorted = Float32Array.from(stars.distancesLy).sort();
    expect(sorted[Math.floor(stars.count * 0.9)]! / lightYears('Rigil Kentaurus')).toBeGreaterThan(200);
  });

  test('Alpha Centauri is the nearest bright star, more than four years of light away', () => {
    expect(lightYears('Rigil Kentaurus')).toBeGreaterThan(4);
    expect(lightYears('Rigil Kentaurus')).toBeLessThan(4.5);
    // Its companion shares the place, so allow for a tie.
    for (let i = 0; i < stars.count; i++) if (stars.magnitudes[i]! < 3) expect(stars.distancesLy[i]).toBeGreaterThan(4);
  });

  test('the light of Arcturus set out in 1990', () => {
    expect(Math.round(lightYears('Arcturus'))).toBe(37);
    const left = new Date(at('Neighbours and old light').timeMs - lightYears('Arcturus') * 365.25 * DAY_MS);
    expect(left.getUTCFullYear()).toBe(1990);
    expect(stars.colorIndex[indexOf('Arcturus')]).toBeGreaterThan(1);
  });

  test('Orion: Bellatrix at 250 light years, Alnitak five times farther', () => {
    expect(Math.abs(lightYears('Bellatrix') - 250)).toBeLessThan(5);
    expect(Math.abs(lightYears('Alnitak') / lightYears('Bellatrix') - 5)).toBeLessThan(0.1);
    for (const name of ['Betelgeuse', 'Rigel', 'Saiph', 'Mintaka', 'Alnitak']) {
      expect(lightYears(name)).toBeGreaterThan(lightYears('Bellatrix'));
    }
  });

  test('almost all stars that we see are in a tiny spot of the Milky Way', () => {
    expect(shareWithin(5000)).toBeGreaterThan(0.97);
    expect(5000 / 100_000).toBeLessThanOrEqual(0.05);
  });

  test('the Milky Way passes high over Cape Town on a dark July night', () => {
    const { timeMs, panes } = at('The misty band');
    const centre = directionToAzAlt(surfaceFrame('earth', CAPE_TOWN.latDeg, CAPE_TOWN.lonDeg, timeMs), raDecToWorld(266.4, -28.94));
    expect(centre.altDeg).toBeGreaterThan(45);
    expect(isInPicture(panes[0]!.view as SurfaceView, centre)).toBe(true);
    expect(sky('sun', CAPE_TOWN, timeMs).altDeg).toBeLessThan(-18);
    const moon = sky('moon', CAPE_TOWN, timeMs);
    expect(moon.altDeg < 0 || moonPhase(timeMs).illuminated < 0.1).toBe(true);
  });
});

/* ---------------------------------------------------------------------- tides */

describe('tides', () => {
  const at = (title: string) => step('tides', title);
  const moonKm = (t: number) => orbitState('moon', t).distanceKm;

  test('half a metre of water for the Moon alone', () => {
    // Equilibrium tide between the highest and the lowest water: 3/2 · mass ratio · radius · (radius / distance)³.
    const heightKm = 1.5 * 0.0123 * 6371 * (6371 / 384_400) ** 3;
    expect(heightKm * 1000).toBeCloseTo(0.5, 1);
  });

  test('12 h 25 min between high waters, 50 minutes later every day', () => {
    const { timeMs, endMs } = at('The Earth turns underneath');
    expect((endMs - timeMs) / HOUR_MS).toBeCloseTo(24 + 50 / 60, 1);
    const lunarDayMs = 1 / (1 / (0.99727 * DAY_MS) - 1 / (27.3217 * DAY_MS));
    expect(Math.abs(lunarDayMs / 2 - (12 * 60 + 25) * 60_000)).toBeLessThan(60_000);
  });

  test('the Sun does a bit less than half of what the Moon does', () => {
    const { sun, moon } = tideState(Date.UTC(2027, 3, 1));
    expect(SUN_TIDE).toBeGreaterThan(0.42);
    expect(SUN_TIDE).toBeLessThan(0.5);
    expect(sun).toBeLessThan(moon);
  });

  test('from half Moon to New Moon to half Moon: neap, spring, neap', () => {
    const spring = at('New Moon and Full Moon: big tides'), neap = at('Half Moon: small tides');
    expect(tideState(spring.timeMs).kind).toBe('neap');
    expect(tideState(spring.endMs).kind).toBe('spring');
    expect(moonPhase(spring.endMs).name).toBe('New Moon');
    expect(neap.timeMs).toBe(spring.endMs);
    expect(tideState(neap.endMs).kind).toBe('neap');
    expect(moonPhase(neap.endMs).name).toBe('First Quarter');
    expect(tideState(spring.endMs).combined).toBeGreaterThan(1.8 * tideState(neap.endMs).combined);
  });

  test('the distance of the Moon: 356,000 to 407,000 km, half as strong again', () => {
    let nearest = Infinity, farthest = 0;
    for (let t = Date.UTC(2015, 0, 1); t < Date.UTC(2035, 0, 1); t += 14 * DAY_MS) {
      const { nearest: near, farthest: far } = orbitState('moon', t);
      nearest = Math.min(nearest, near.km);
      farthest = Math.max(farthest, far.km);
    }
    expect(Math.round(nearest / 1000)).toBe(356);
    expect(Math.round(farthest / 1000)).toBe(407);
    expect((farthest / nearest) ** 3).toBeGreaterThan(1.45);
    expect((farthest / nearest) ** 3).toBeLessThan(1.5);
    const { timeMs, endMs } = at('Near Moon, far Moon');
    expect(Math.abs(orbitState('moon', timeMs).nearest.ms - timeMs)).toBeLessThan(HOUR_MS);
    expect(Math.abs(orbitState('moon', endMs).farthest.ms - endMs)).toBeLessThan(HOUR_MS);
  });

  test('the measured numbers of Boston', () => {
    // The sea answers late: 1.5 days fits this harbour best.
    const LAG_MS = 1.5 * DAY_MS;
    const mean = (wanted: (causeMs: number) => boolean): number => {
      const ranges = boston.days.filter((d) => d.rangeM !== null && wanted(d.ms - LAG_MS)).map((d) => d.rangeM!);
      expect(ranges.length).toBeGreaterThan(40);
      return ranges.reduce((sum, r) => sum + r) / ranges.length;
    };
    /** Degrees away from a line (0) or a right angle (90) between Moon and Sun. */
    const offLine = (t: number) => { const a = moonPhase(t).angleDeg % 180; return Math.min(a, 180 - a); };
    expect(boston.days.length).toBe(365);
    expect(Math.abs(mean((t) => offLine(t) < 15) - 3.15)).toBeLessThan(0.03);
    expect(Math.abs(mean((t) => offLine(t) > 75) - 2.41)).toBeLessThan(0.03);
    expect(Math.abs(mean((t) => moonKm(t) < 368_000) - 3.48)).toBeLessThan(0.03);
    expect(Math.abs(mean((t) => moonKm(t) > 401_000) - 2.41)).toBeLessThan(0.03);
  });

  test('2 August 2027: New Moon, nearest Moon and eclipse on one day', () => {
    const { timeMs } = at('When everything comes together');
    expect(Math.abs(orbitState('moon', timeMs).nearest.ms - timeMs)).toBeLessThan(6 * HOUR_MS);
    expect(moonPhase(timeMs).name).toBe('New Moon');
    expect(findEclipses(timeMs - DAY_MS, 1)[0]).toMatchObject({ type: 'solar', kind: 'total' });
    const { phase, distance } = tideState(timeMs);
    expect(phase).toBeGreaterThan(0.3);
    expect(distance).toBeGreaterThan(0.2);
  });
});

/* -------------------------------------------------------------------- seasons */

describe('seasons', () => {
  const at = (title: string) => step('seasons', title);
  const daylightHours = (spot: Spot, t: number) => {
    const { riseMs, setMs } = riseSet('sun', spot, t);
    return (setMs! - riseMs!) / HOUR_MS;
  };

  test('noon in Paris: low and short in December, high and long in June', () => {
    const december = at('A low Sun in December').timeMs, june = at('A high Sun in June').timeMs;
    for (const t of [december, june]) expect(Math.abs(riseSet('sun', PARIS, t).transitMs! - t)).toBeLessThan(120_000);
    expect(sky('sun', PARIS, june).altDeg / sky('sun', PARIS, december).altDeg).toBeGreaterThan(3);
    expect(Math.round(daylightHours(PARIS, december))).toBe(8);
    expect(Math.round(daylightHours(PARIS, june))).toBe(16);
  });

  test('the dates are solstices and the equinox', () => {
    const year = seasons(2027);
    expect(new Date(year.juneSolstice).toISOString()).toMatch(/^2027-06-21/);
    expect(new Date(year.decemberSolstice).toISOString()).toMatch(/^2027-12-22/);
    expect(new Date(year.marchEquinox).toISOString()).toMatch(/^2027-03-20/);
    expect(new Date(year.septemberEquinox).toISOString()).toMatch(/^2027-09-23/);
    const { timeMs, endMs } = at('The answer');
    expect(year.marchEquinox).toBeGreaterThan(timeMs);
    expect(year.marchEquinox).toBeLessThan(endMs);
  });

  test('polar day and polar night at the solstices', () => {
    const north = { latDeg: 90, lonDeg: 0 }, south = { latDeg: -90, lonDeg: 0 };
    for (const [title, sunny, dark] of [
      ['June: the north leans towards the Sun', north, south],
      ['December: the north leans away', south, north],
    ] as const) {
      const { timeMs, endMs } = at(title);
      for (let t = timeMs; t <= endMs; t += 6 * HOUR_MS) {
        expect(Math.abs(sky('sun', sunny, t).altDeg - 23.4)).toBeLessThan(0.1);
        expect(Math.abs(sky('sun', dark, t).altDeg + 23.4)).toBeLessThan(0.1);
      }
    }
  });

  test('22 December: low in the south from Paris, high in the north from Cape Town', () => {
    const { timeMs } = at('The same midday, north and south');
    const paris = sky('sun', PARIS, timeMs), capeTown = sky('sun', CAPE_TOWN, timeMs);
    expect(paris.altDeg).toBeLessThan(20);
    expect(Math.abs(paris.azDeg - 180)).toBeLessThan(20);
    expect(capeTown.altDeg).toBeGreaterThan(70);
    expect(Math.min(capeTown.azDeg, 360 - capeTown.azDeg)).toBeLessThan(45);
  });

  test('nearest on 3 January, farthest on 5 July 2027', () => {
    const { timeMs, endMs } = at('Nearest in January');
    const { nearest } = orbitState('earth', timeMs), { farthest } = orbitState('earth', endMs);
    expect(Math.abs(nearest.ms - timeMs)).toBeLessThan(HOUR_MS);
    expect(Math.abs(farthest.ms - endMs)).toBeLessThan(HOUR_MS);
    expect(Math.round(nearest.km / 1e6)).toBe(147);
    expect(Math.round(farthest.km / 1e6)).toBe(152);
    const { endMs: nextYear } = at('Does the distance change anything?');
    expect(Math.abs(orbitState('earth', nextYear).nearest.ms - nextYear)).toBeLessThan(HOUR_MS);
  });

  test('distance: 7%. Tilt: five times. And a longer northern summer', () => {
    const { timeMs, endMs } = at('Nearest in January');
    expect(Math.round(100 * (sunlight(0, timeMs).distanceFactor / sunlight(0, endMs).distanceFactor - 1))).toBe(7);
    const { juneSolstice, septemberEquinox, decemberSolstice } = seasons(2027);
    const watts = (t: number) => sunlight(PARIS.latDeg, t).wattsPerM2;
    expect(Math.abs(watts(juneSolstice) / watts(decemberSolstice) - 5)).toBeLessThan(0.3);
    expect(orbitState('earth', endMs).speedKmS).toBeLessThan(orbitState('earth', timeMs).speedKmS);
    const summer = (septemberEquinox - juneSolstice) / DAY_MS, winter = (seasons(2028).marchEquinox - decemberSolstice) / DAY_MS;
    expect(summer - winter).toBeGreaterThan(4.5);
    expect(summer - winter).toBeLessThan(5);
  });

  test('equal day and night at the equinox, everywhere', () => {
    for (const latDeg of [-60, -34, 0, 49, 65]) {
      expect(Math.abs(daylightHours({ latDeg, lonDeg: 0 }, seasons(2027).marchEquinox) - 12)).toBeLessThan(0.5);
    }
  });

});
