import { EquatorFromVector, Horizon, MakeTime, Observer, RotateVector, Rotation_EQJ_EQD, Vector } from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { FLATTENING, bodyOrientation, bodyPosition, directionToAzAlt, surfaceFrame } from '../../src/astro';
import type { BodyId, Vec3 } from '../../src/core/types';
import { DEG, angleBetweenDeg, conjugate, cross, dot, latLonToBody, length, raDecToWorld, rotate, sub } from '../../src/core/vec';

const CITIES = [
  ['Zurich', 47.37, 8.55], ['Quito', -0.18, -78.47], ['Sydney', -33.87, 151.21],
  ['Longyearbyen', 78.22, 15.65], ['Suva', -18.14, 178.44], ['South Pole', -90, 0],
] as const;
const DATES = [
  Date.UTC(1700, 5, 1, 3), Date.UTC(2000, 0, 1, 12), Date.UTC(2026, 7, 12, 17, 46), Date.UTC(2300, 10, 30, 22, 7),
];
const STARS = [
  ['Polaris', 37.95, 89.26], ['Sirius', 101.29, -16.72], ['Acrux', 186.65, -63.1], ['Vega', 279.23, 38.78],
] as const;

/** Latitude (from the body's centre) and longitude of the spot below a world direction. */
function subPoint(body: BodyId, direction: Vec3, timeMs: number): { latDeg: number; lonDeg: number } {
  const [x, y, z] = rotate(conjugate(bodyOrientation(body, timeMs)), direction);
  return { latDeg: Math.atan2(y, Math.hypot(x, z)) / DEG, lonDeg: Math.atan2(-z, x) / DEG };
}
const wrap = (deg: number): number => ((deg % 360) + 540) % 360 - 180;

/** Direction of an az/alt pair in a throwaway local frame, to compare two of them near the zenith too. */
const skyVector = (azDeg: number, altDeg: number): Vec3 => latLonToBody(altDeg, azDeg);

describe('surfaceFrame', () => {
  it.each(CITIES)('%s: directionToAzAlt agrees with the engine\'s Horizon()', (_name, lat, lon) => {
    for (const timeMs of DATES) {
      const time = MakeTime(new Date(timeMs));
      const frame = surfaceFrame('earth', lat, lon, timeMs);
      for (const [, ra, dec] of STARS) {
        const eqj = new Vector(
          Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG), time,
        );
        const ofDate = EquatorFromVector(RotateVector(Rotation_EQJ_EQD(time), eqj));
        const expected = Horizon(time, new Observer(lat, lon, 0), ofDate.ra, ofDate.dec);
        const { azDeg, altDeg } = directionToAzAlt(frame, raDecToWorld(ra, dec));
        expect(angleBetweenDeg(skyVector(azDeg, altDeg), skyVector(expected.azimuth, expected.altitude))).toBeLessThan(1e-4);
      }
    }
  });

  it.each(CITIES)('%s: east, north, up is a right-handed orthonormal set', (_name, lat, lon) => {
    for (const body of ['earth', 'moon'] as const) {
      const { east, north, up } = surfaceFrame(body, lat, lon, DATES[2]);
      for (const axis of [east, north, up]) expect(length(axis)).toBeCloseTo(1, 12);
      expect(dot(east, north)).toBeCloseTo(0, 12);
      expect(length(sub(cross(east, north), up))).toBeLessThan(1e-12);
    }
  });

  it('puts a city on the matching spot of the rendered globe', () => {
    for (const [, lat, lon] of CITIES) {
      for (const body of ['earth', 'moon'] as const) {
        const { positionKm } = surfaceFrame(body, lat, lon, DATES[2]);
        const fromCentre = sub(positionKm, bodyPosition(body, DATES[2]));
        const onGlobe = rotate(bodyOrientation(body, DATES[2]), latLonToBody(lat, lon));
        // Geodetic and geocentric latitude differ by up to 0.1925° on the Earth, not at all on the Moon.
        expect(angleBetweenDeg(fromCentre, onGlobe)).toBeLessThan(body === 'earth' ? 0.193 : 1e-5);
      }
    }
  });

  it('has the WGS84 radii', () => {
    const radius = (lat: number): number =>
      length(sub(surfaceFrame('earth', lat, 0, DATES[1]).positionKm, bodyPosition('earth', DATES[1])));
    expect(radius(0)).toBeCloseTo(6378.137, 3);
    expect(radius(90)).toBeCloseTo(6356.752, 3);
    expect(radius(45)).toBeCloseTo(6367.49, 2);
  });
});

describe('bodyOrientation', () => {
  it('has the Sun above the right longitude at 12:00 UTC', () => {
    // Equation of time (published almanac extremes): Sun 16.4 min early on 3 November, 14.2 min late on 11 February.
    const cases = [
      [Date.UTC(2026, 10, 3, 12), -16.4], [Date.UTC(2026, 1, 11, 12), 14.2],
      [Date.UTC(2026, 3, 15, 12), 0], [Date.UTC(2026, 8, 1, 12), 0],
    ];
    for (const [timeMs, minutesLate] of cases) {
      const toSun = sub(bodyPosition('sun', timeMs), bodyPosition('earth', timeMs));
      // The Sun moves one degree of longitude west every four minutes.
      expect(Math.abs(subPoint('earth', toSun, timeMs).lonDeg - minutesLate / 4)).toBeLessThan(0.1);
    }
  });

  it('has the Sun above the tropics at the solstices and the equator at the equinoxes', () => {
    const latitude = (timeMs: number): number =>
      subPoint('earth', sub(bodyPosition('sun', timeMs), bodyPosition('earth', timeMs)), timeMs).latDeg;
    expect(latitude(Date.UTC(2026, 5, 21, 8, 24))).toBeCloseTo(23.436, 2);
    expect(latitude(Date.UTC(2026, 11, 21, 20, 50))).toBeCloseTo(-23.436, 2);
    expect(latitude(Date.UTC(2026, 2, 20, 14, 46))).toBeCloseTo(0, 1);
  });

  it('keeps the near side of the Moon (lon 0) towards the Earth, within libration', () => {
    let maxLat = 0, maxLon = 0;
    for (let day = 0; day < 365 * 9; day += 1.7) {
      const timeMs = Date.UTC(2020, 0, 1) + day * 86_400_000;
      const { latDeg, lonDeg } = subPoint('moon', sub(bodyPosition('earth', timeMs), bodyPosition('moon', timeMs)), timeMs);
      maxLat = Math.max(maxLat, Math.abs(latDeg));
      maxLon = Math.max(maxLon, Math.abs(lonDeg));
    }
    // Known extremes of the Moon's libration as seen from the centre of the Earth: 6.9° and 8.1°.
    expect(maxLat).toBeGreaterThan(6.3);
    expect(maxLat).toBeLessThan(7);
    expect(maxLon).toBeGreaterThan(7);
    expect(maxLon).toBeLessThan(8.3);
  });

  /**
   * Point of each body facing the centre of the Earth, JPL Horizons, fetched 2026-12-24:
   *   ...horizons.api?format=text&COMMAND='499'&OBJ_DATA='NO'&MAKE_EPHEM='YES'&EPHEM_TYPE='OBSERVER'
   *   &CENTER='500@399'&TLIST='2461041.5 2461200.25'&TIME_TYPE='UT'&APPARENT='AIRLESS'
   *   &QUANTITIES='14,15,20,21'&CSV_FORMAT='YES'
   * Columns: ObsSub-LON (counted west for planets, east for the Moon), ObsSub-LAT, one-way light time in minutes.
   */
  it.each([
    ['moon', Date.UTC(2026, 0, 1), 358.716549, -6.556142, 0.02007195],
    ['moon', Date.UTC(2026, 5, 8, 18), 352.18019, -2.100273, 0.02133198],
    ['mars', Date.UTC(2026, 0, 1), 198.991842, -7.909951, 20.04917029],
    ['mars', Date.UTC(2026, 5, 8, 18), 336.376774, -15.638528, 18.01535725],
    ['jupiter', Date.UTC(2026, 0, 1), 336.671764, 1.577203, 35.28517479],
    ['jupiter', Date.UTC(2026, 5, 8, 18), 281.040607, 1.240274, 50.20039136],
    ['saturn', Date.UTC(2026, 0, 1), 331.775376, -1.170209, 80.79912138],
    ['saturn', Date.UTC(2026, 5, 8, 18), 149.743024, -10.428387, 81.9348056],
  ] as const)('turns the same side of %s to us as JPL says (%d)', (body, seenMs, lon, lat, lightMinutes) => {
    // We see the planet as it was when the light left it: by then Jupiter has turned some 20°.
    const leftMs = seenMs - lightMinutes * 60_000;
    const point = subPoint(body, sub(bodyPosition('earth', seenMs), bodyPosition(body, leftMs)), leftMs);
    const geodeticLat = Math.atan(Math.tan(point.latDeg * DEG) / (1 - FLATTENING[body]) ** 2) / DEG;
    const eastLon = body === 'moon' ? lon : -lon;
    expect(Math.abs(wrap(point.lonDeg - eastLon))).toBeLessThan(0.1);
    expect(Math.abs(geodeticLat - lat)).toBeLessThan(0.03);
  });
});
