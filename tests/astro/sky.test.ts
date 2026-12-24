import { describe, expect, it } from 'vitest';
import { directionToAzAlt, riseSet, skyPosition, surfaceFrame } from '../../src/astro';
import { angleBetweenDeg, latLonToBody, raDecToWorld } from '../../src/core/vec';

const ZURICH = { latDeg: 47.37, lonDeg: 8.55 };
const SYDNEY = { latDeg: -33.87, lonDeg: 151.21 };
const QUITO = { latDeg: -0.18, lonDeg: -78.47 };
const LONGYEARBYEN = { latDeg: 78.22, lonDeg: 15.65 };
const AU_KM = 149_597_870.7;

describe('skyPosition', () => {
  const NEW_YEAR = Date.UTC(2026, 0, 1), JUNE = Date.UTC(2026, 5, 8, 18);
  /**
   * Airless apparent azimuth, elevation, angular diameter (arcsec) and distance (au), JPL Horizons, fetched 2026-12-24:
   *   https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND='301'&OBJ_DATA='NO'&MAKE_EPHEM='YES'
   *   &EPHEM_TYPE='OBSERVER'&CENTER='coord@399'&COORD_TYPE='GEODETIC'&SITE_COORD='8.55,47.37,0'
   *   &TLIST='2461041.5 2461200.25'&TIME_TYPE='UT'&APPARENT='AIRLESS'&QUANTITIES='4,13,20'&CSV_FORMAT='YES'
   */
  it.each([
    ['sun', ZURICH, NEW_YEAR, 16.924103, -64.875177, 1950.916, 0.98336525178512],
    ['sun', ZURICH, JUNE, 291.945314, 11.011457, 1890.13, 1.01498943847247],
    ['sun', SYDNEY, NEW_YEAR, 75.076589, 61.912081, 1951.067, 0.98328907336342],
    ['sun', SYDNEY, JUNE, 84.529478, -35.632886, 1890.069, 1.01502232426441],
    ['moon', ZURICH, NEW_YEAR, 255.691251, 48.259479, 2011.787, 0.00238149301292],
    ['moon', ZURICH, JUNE, 5.166315, -44.851041, 1846.35, 0.00259487869781],
    ['moon', SYDNEY, NEW_YEAR, 135.294476, -80.029382, 1951.238, 0.00245539226096],
    ['moon', SYDNEY, JUNE, 51.547369, 44.325762, 1890.002, 0.00253494708232],
    ['jupiter', ZURICH, NEW_YEAR, 171.576574, 64.414076, 46.46782, 4.24262726851479],
    ['jupiter', SYDNEY, JUNE, 118.880454, -67.901755, 32.66109, 6.03610082248691],
  ] as const)('%s from %o at %d agrees with JPL Horizons', (body, place, timeMs, az, alt, arcsec, au) => {
    const ours = skyPosition(body, { body: 'earth', ...place }, timeMs);
    // Horizons includes light time and aberration, about 20" or 0.006 degrees.
    expect(angleBetweenDeg(latLonToBody(ours.altDeg, ours.azDeg), latLonToBody(alt, az))).toBeLessThan(0.01);
    expect(Math.abs(ours.angularDiameterDeg * 3600 / arcsec - 1)).toBeLessThan(1e-3);
    expect(Math.abs(ours.distanceKm / (au * AU_KM) - 1)).toBeLessThan(2e-4);
  });

  it('shows a nearly motionless Earth, four Moons wide, from the near side of the Moon', () => {
    for (let day = 0; day < 30; day += 3) {
      const earth = skyPosition('earth', { body: 'moon', latDeg: 0.67, lonDeg: 23.47 }, NEW_YEAR + day * 86_400_000);
      expect(earth.altDeg).toBeGreaterThan(55);
      expect(earth.angularDiameterDeg).toBeGreaterThan(1.75);
      expect(earth.angularDiameterDeg).toBeLessThan(2.1);
    }
  });

  it('never shows the Earth from the far side', () => {
    expect(skyPosition('earth', { body: 'moon', latDeg: 0, lonDeg: 180 }, NEW_YEAR).altDeg).toBeLessThan(-80);
  });
});

describe('stars from different latitudes', () => {
  it.each([[ZURICH], [QUITO], [{ latDeg: 78.22, lonDeg: 15.65 }], [SYDNEY]])(
    'Polaris stands as high as your latitude (%o)', (place) => {
      for (let hour = 0; hour < 24; hour += 3) {
        const frame = surfaceFrame('earth', place.latDeg, place.lonDeg, Date.UTC(2026, 3, 5, hour));
        const { azDeg, altDeg } = directionToAzAlt(frame, raDecToWorld(37.954, 89.264));
        expect(Math.abs(altDeg - place.latDeg)).toBeLessThan(0.7);
        if (place.latDeg < 70) expect(Math.min(azDeg, 360 - azDeg)).toBeLessThan(1);
      }
    });
});

describe('riseSet', () => {
  /** Published to the minute. US Naval Observatory, https://aa.usno.navy.mil/api/rstt/oneday?date=2026-06-21&coords=47.37,8.55&tz=0 */
  it.each([
    ['sun', ZURICH, '2026-06-21T12:00Z', '2026-06-21T03:29Z', '2026-06-21T11:28Z', '2026-06-21T19:26Z'],
    ['moon', ZURICH, '2026-06-21T12:00Z', '2026-06-21T11:04Z', '2026-06-21T17:15Z', '2026-06-21T23:13Z'],
    ['sun', SYDNEY, '2026-06-21T12:00+10:00', '2026-06-21T07:00+10:00', '2026-06-21T11:57+10:00', '2026-06-21T16:54+10:00'],
    ['moon', SYDNEY, '2026-06-21T12:00+10:00', '2026-06-21T11:25+10:00', '2026-06-21T17:28+10:00', '2026-06-21T23:39+10:00'],
    ['sun', QUITO, '2026-12-21T12:00-05:00', '2026-12-21T06:08-05:00', '2026-12-21T12:12-05:00', '2026-12-21T18:16-05:00'],
  ] as const)('%s %o around %s', (body, place, around, rise, transit, set) => {
    const r = riseSet(body, place, Date.parse(around));
    const minutesOff = (ms: number | null, published: string): number => Math.abs((ms ?? NaN) - Date.parse(published)) / 60_000;
    expect(minutesOff(r.riseMs, rise)).toBeLessThan(1.1);
    expect(minutesOff(r.transitMs, transit)).toBeLessThan(1.1);
    expect(minutesOff(r.setMs, set)).toBeLessThan(1.1);
  });

  it('describes one passage: every moment of a solar day gives the same sunrise and sunset', () => {
    const noon = riseSet('sun', ZURICH, Date.UTC(2026, 5, 21, 11, 28));
    for (const hour of [0, 3, 6, 15, 20, 23]) {
      const r = riseSet('sun', ZURICH, Date.UTC(2026, 5, 21, hour));
      expect(Math.abs(r.riseMs! - noon.riseMs!)).toBeLessThan(1000);
      expect(Math.abs(r.setMs! - noon.setMs!)).toBeLessThan(1000);
    }
  });

  it('always pairs rise, transit and set of the Moon', () => {
    for (let hour = 0; hour < 24 * 30; hour += 7) {
      const r = riseSet('moon', ZURICH, Date.UTC(2026, 0, 1, hour));
      expect(r.riseMs!).toBeLessThan(r.transitMs!);
      expect(r.transitMs!).toBeLessThan(r.setMs!);
      expect(r.setMs! - r.riseMs!).toBeLessThan(18 * 3_600_000);
    }
  });

  it('has no sunrise or sunset in polar day and polar night', () => {
    // USNO lists the Sun and the Moon in Longyearbyen as continuously above / below the horizon on these dates.
    const summer = riseSet('sun', LONGYEARBYEN, Date.UTC(2026, 5, 15, 12));
    expect([summer.riseMs, summer.setMs]).toEqual([null, null]);
    expect(summer.transitAltDeg).toBeGreaterThan(30);
    expect(Math.abs(summer.transitMs! - Date.UTC(2026, 5, 15, 10, 58))).toBeLessThan(66_000);

    for (const body of ['sun', 'moon'] as const) {
      const winter = riseSet(body, LONGYEARBYEN, Date.UTC(2026, 0, 15, 11));
      expect([winter.riseMs, winter.setMs]).toEqual([null, null]);
      expect(winter.transitAltDeg).toBeLessThan(-1);
    }
  });

  it('works at the poles and has nothing to say about the ground you stand on', () => {
    expect(riseSet('sun', { latDeg: 90, lonDeg: 0 }, Date.UTC(2026, 5, 21)).transitAltDeg).toBeCloseTo(23.44, 1);
    expect(riseSet('earth', ZURICH, 0)).toEqual({ riseMs: null, transitMs: null, setMs: null, transitAltDeg: null });
  });
});
