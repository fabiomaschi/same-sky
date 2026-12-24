import { describe, expect, it } from 'vitest';
import {
  bodyPosition, findEclipses, localSolarEclipse, moonPhase, moonPhaseName, nextMoonPhase, seasons, skyPosition,
} from '../../src/astro';
import type { Vec3 } from '../../src/core/types';
import { angleBetweenDeg, latLonToBody, sub } from '../../src/core/vec';

const SECOND = 1000, MINUTE = 60 * SECOND, DAY = 86_400_000;

/**
 * NASA's Five Millennium catalogues (F. Espenak), https://eclipse.gsfc.nasa.gov/SEcat5/SE2001-2100.html and
 * https://eclipse.gsfc.nasa.gov/LEcat5/LE2001-2100.html. Columns: greatest eclipse in Terrestrial Time, the
 * catalogue's Delta T in seconds (UT = TT - Delta T), position (whole degrees; for lunar eclipses the place
 * with the Moon in the zenith). The list has every eclipse from March 2025 to February 2027.
 */
const NASA = [
  ['lunar', 'total', '2025-03-14T06:59:56Z', 75, 3, -102],
  ['solar', 'partial', '2025-03-29T10:48:36Z', 75, 61, -77],
  ['lunar', 'total', '2025-09-07T18:12:58Z', 75, -6, 87],
  ['solar', 'partial', '2025-09-21T19:43:04Z', 75, -61, 154],
  ['solar', 'annular', '2026-02-17T12:13:06Z', 75, -65, 87],
  ['lunar', 'total', '2026-03-03T11:34:52Z', 75, 6, -171],
  ['solar', 'total', '2026-08-12T17:47:06Z', 75, 65, -25],
  ['lunar', 'partial', '2026-08-28T04:14:04Z', 75, -9, -63],
  ['solar', 'annular', '2027-02-06T16:00:48Z', 76, -31, -48],
  ['lunar', 'penumbral', '2027-02-20T23:14:06Z', 76, 10, 15],
] as const;

describe('findEclipses', () => {
  const start = Date.UTC(2025, 2, 1), end = Date.UTC(2027, 1, 28);

  it('finds the eclipses NASA lists, in order', () => {
    const found = findEclipses(start, NASA.length);
    expect(found.map((e) => [e.type, e.kind])).toEqual(NASA.map(([type, kind]) => [type, kind]));
    found.forEach((e, i) => {
      const [, , peak, deltaT, lat, lon] = NASA[i];
      expect(Math.abs(e.peakMs - (Date.parse(peak) - deltaT * SECOND))).toBeLessThan(15 * SECOND);
      expect(angleBetweenDeg(latLonToBody(e.greatest.latDeg, e.greatest.lonDeg), latLonToBody(lat, lon))).toBeLessThan(0.9);
    });
  });

  it.each([
    // Same catalogue, 2024 and 2027: https://eclipse.gsfc.nasa.gov/SEcat5/SE2001-2100.html
    ['2024-04-08T18:18:29Z', 74, 25, -104], ['2027-08-02T10:07:50Z', 76, 26, 33],
  ] as const)('finds the total solar eclipse of %s', (peak, deltaT, lat, lon) => {
    const [e] = findEclipses(Date.parse(peak) - 5 * DAY, 1);
    expect([e.type, e.kind, e.obscuration]).toEqual(['solar', 'total', 1]);
    expect(Math.abs(e.peakMs - (Date.parse(peak) - deltaT * SECOND))).toBeLessThan(15 * SECOND);
    expect(angleBetweenDeg(latLonToBody(e.greatest.latDeg, e.greatest.lonDeg), latLonToBody(lat, lon))).toBeLessThan(0.7);
  });

  it('searches backwards: same eclipses, reverse order', () => {
    const forwards = findEclipses(start, NASA.length).map((e) => e.peakMs);
    const backwards = findEclipses(end, NASA.length, -1).map((e) => e.peakMs);
    expect(backwards.reverse().map((t) => Math.round(t / SECOND))).toEqual(forwards.map((t) => Math.round(t / SECOND)));
  });

  it('steps from one eclipse to the next and back without repeating or skipping', () => {
    const all = findEclipses(start, 6);
    let t = start;
    for (const e of all) {
      t = findEclipses(t, 1)[0].peakMs;
      expect(Math.abs(t - e.peakMs)).toBeLessThan(SECOND);
    }
    for (const e of all.slice(0, -1).reverse()) {
      t = findEclipses(t, 1, -1)[0].peakMs;
      expect(Math.abs(t - e.peakMs)).toBeLessThan(SECOND);
    }
  });

  it('finds the 20th century\'s 228 solar and 229 lunar eclipses', () => {
    // Totals from the introductions of the same NASA catalogues (1901-2000).
    const all = findEclipses(Date.UTC(1901, 0, 1), 470).filter((e) => e.peakMs < Date.UTC(2001, 0, 1));
    expect(all.filter((e) => e.type === 'solar')).toHaveLength(228);
    expect(all.filter((e) => e.type === 'lunar')).toHaveLength(229);
  });

  it('gives a partial eclipse its best place: Sun on the horizon, mostly covered', () => {
    const [e] = findEclipses(Date.UTC(2025, 2, 20), 1);
    expect(e.kind).toBe('partial');
    expect(Math.abs(skyPosition('sun', { body: 'earth', ...e.greatest }, e.peakMs).altDeg)).toBeLessThan(0.5);
    // NASA gives magnitude 0.9376 (covered diameter); the covered area is always a little less.
    expect(e.obscuration).toBeGreaterThan(0.92);
    expect(e.obscuration).toBeLessThan(0.9376);
  });
});

describe('drawn geometry', () => {
  /** Angle between the shadow axis and the line that would hit the target dead centre. */
  const miss = (type: 'solar' | 'lunar', t: number): number => {
    const sun = bodyPosition('sun', t), earth = bodyPosition('earth', t), moon = bodyPosition('moon', t);
    const [near, far]: [Vec3, Vec3] = type === 'solar' ? [moon, earth] : [earth, moon];
    return angleBetweenDeg(sub(near, sun), sub(far, sun));
  };

  it('peaks less than a minute after the published time (documented in eclipses.ts)', () => {
    for (const e of findEclipses(Date.UTC(2024, 0, 1), 20)) {
      let best = 0;
      for (let s = -180; s <= 180; s++) if (miss(e.type, e.peakMs + s * SECOND) < miss(e.type, e.peakMs + best * SECOND)) best = s;
      expect(best).toBeGreaterThan(25);
      expect(best).toBeLessThan(55);
    }
  });
});

describe('localSolarEclipse', () => {
  /** US Naval Observatory, https://aa.usno.navy.mil/api/eclipses/solar/date?date=2026-08-12&coords=43.37,-8.40&height=0 */
  it.each([
    ['A Coruna', { latDeg: 43.37, lonDeg: -8.4 }, '2026-08-12', ['17:30:53.6', '18:27:35.8', '18:28:14.4', '18:28:54.8', '19:21:55.6'], 12.0],
    ['Dallas', { latDeg: 32.78, lonDeg: -96.8 }, '2024-04-08', ['17:23:14.7', '18:40:37.9', '18:42:32.9', '18:44:29.8', '20:02:35.5'], 64.6],
  ] as const)('%s', (_name, place, date, published, sunAlt) => {
    const e = localSolarEclipse(place, Date.parse(date) - 30 * DAY);
    expect(e.kind).toBe('total');
    expect(e.obscuration).toBe(1);
    expect(Math.abs(e.sunAltDeg - sunAlt)).toBeLessThan(0.2);
    [e.startMs, e.totalStartMs, e.peakMs, e.totalEndMs, e.endMs].forEach((t, i) => {
      expect(Math.abs((t ?? NaN) - Date.parse(`${date}T${published[i]}Z`))).toBeLessThan(12 * SECOND);
    });
  });

  it('is only partial in Zurich in 2026, and includes an eclipse that is under way', () => {
    const zurich = { latDeg: 47.37, lonDeg: 8.55 };
    const e = localSolarEclipse(zurich, Date.UTC(2026, 7, 1));
    expect(new Date(e.peakMs).toISOString().slice(0, 10)).toBe('2026-08-12');
    expect(e.kind).toBe('partial');
    expect(e.totalStartMs).toBeUndefined();
    expect(localSolarEclipse(zurich, e.endMs - MINUTE).peakMs).toBeCloseTo(e.peakMs, -3);
    expect(localSolarEclipse(zurich, e.endMs + MINUTE).peakMs).toBeGreaterThan(e.peakMs + 100 * DAY);
  });
});

describe('moon phases', () => {
  /** US Naval Observatory, https://aa.usno.navy.mil/api/moon/phases/year?year=2026 (UT, to the minute). */
  const USNO = {
    0: '01-18T19:52 02-17T12:01 03-19T01:23 04-17T11:52 05-16T20:01 06-15T02:54 07-14T09:43 08-12T17:37 09-11T03:27 10-10T15:50 11-09T07:02 12-09T00:52',
    90: '01-26T04:47 02-24T12:27 03-25T19:18 04-24T02:32 05-23T11:11 06-21T21:55 07-21T11:05 08-20T02:46 09-18T20:44 10-18T16:12 11-17T11:48 12-17T05:42',
    180: '01-03T10:03 02-01T22:09 03-03T11:38 04-02T02:12 05-01T17:23 05-31T08:45 06-29T23:56 07-29T14:36 08-28T04:18 09-26T16:49 10-26T04:12 11-24T14:53 12-24T01:28',
    270: '01-10T15:48 02-09T12:43 03-11T09:38 04-10T04:51 05-09T21:10 06-08T10:00 07-07T19:29 08-06T02:21 09-04T07:51 10-03T13:25 11-01T20:28 12-01T06:08 12-30T18:59',
  };

  // Ours come out 47 s late on average: like the drawn scene, the engine leaves aberration out of the phase
  // angle, while the almanac includes it. The rest is the almanac's rounding.
  const TOLERANCE = 90 * SECOND;

  it.each([0, 90, 180, 270] as const)('angle %d: every 2026 date matches the USNO, both ways', (angle) => {
    const published = USNO[angle].split(' ').map((s) => Date.parse(`2026-${s}Z`));
    let t = Date.UTC(2026, 0, 1);
    for (const p of published) {
      t = nextMoonPhase(angle, t);
      expect(Math.abs(t - p)).toBeLessThan(TOLERANCE);
      expect(Math.abs(Math.sin((moonPhase(t).angleDeg - angle) * Math.PI / 180))).toBeLessThan(1e-4);
    }
    t = Date.UTC(2027, 0, 1);
    for (const p of published.reverse()) {
      t = nextMoonPhase(angle, t, -1);
      expect(Math.abs(t - p)).toBeLessThan(TOLERANCE);
    }
  });

  it('describes the Moon at those moments', () => {
    const at = (s: string): ReturnType<typeof moonPhase> => moonPhase(Date.parse(`2026-${s}Z`));
    expect(at('08-12T17:37')).toMatchObject({ name: 'New Moon' });
    expect(at('08-12T17:37').illuminated).toBeLessThan(0.001);
    expect(at('08-28T04:18')).toMatchObject({ name: 'Full Moon' });
    expect(at('08-28T04:18').illuminated).toBeGreaterThan(0.999);
    expect(at('06-21T21:55').illuminated).toBeCloseTo(0.5, 1);
    // Counted from the real new moon, right up to the next one.
    expect(at('02-17T12:00').ageDays).toBeCloseTo((Date.parse('2026-02-17T12:00Z') - Date.parse('2026-01-18T19:52Z')) / DAY, 2);
    expect(at('02-17T12:03').ageDays).toBeCloseTo(0, 2);
    // The named phase covers the whole day around the instant (21 June, 21:55), not the day before.
    expect(at('06-21T10:00')).toMatchObject({ name: 'First Quarter' });
    expect(at('06-20T10:00')).toMatchObject({ name: 'Waxing Crescent' });
  });

  it('names the whole circle', () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315, 359.9].map(moonPhaseName)).toEqual([
      'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon',
      'Waning Gibbous', 'Last Quarter', 'Waning Crescent', 'New Moon',
    ]);
  });
});

describe('seasons', () => {
  it('match the US Naval Observatory for 2026', () => {
    // https://aa.usno.navy.mil/api/seasons?year=2026
    const s = seasons(2026);
    expect(Math.abs(s.marchEquinox - Date.UTC(2026, 2, 20, 14, 46))).toBeLessThan(MINUTE);
    expect(Math.abs(s.juneSolstice - Date.UTC(2026, 5, 21, 8, 24))).toBeLessThan(1.5 * MINUTE);
    expect(Math.abs(s.septemberEquinox - Date.UTC(2026, 8, 23, 0, 5))).toBeLessThan(MINUTE);
    expect(Math.abs(s.decemberSolstice - Date.UTC(2026, 11, 21, 20, 50))).toBeLessThan(MINUTE);
  });
});
