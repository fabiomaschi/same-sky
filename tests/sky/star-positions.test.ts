import { Body, DefineStar, Equator, Horizon, Observer } from 'astronomy-engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { directionToAzAlt, surfaceFrame } from '../../src/astro';
import type { Vec3 } from '../../src/core/types';
import { loadStars, type StarCatalog } from '../../src/data';
import { fetchFromDisk } from '../data/public-fetch';

/** The catalogue that is drawn, checked against an independent calculation of azimuth and altitude. */
let catalog: StarCatalog;
beforeAll(async () => {
  fetchFromDisk();
  catalog = await loadStars();
});
const starDirection = (name: string): Vec3 => {
  const index = catalog.names.find((star) => star.name === name)?.index;
  if (index === undefined) throw new Error(`no star called ${name}`);
  const [x, y, z] = catalog.directions.subarray(index * 3, index * 3 + 3);
  return [x, y, z];
};
/** J2000, degrees. From the Hipparcos catalogue, not from our own file. */
const J2000: Record<string, [ra: number, dec: number]> = {
  Sirius: [101.2872, -16.7161], Rigel: [78.6345, -8.2016], Polaris: [37.9546, 89.2641], Vega: [279.2347, 38.7837],
  Canopus: [95.988, -52.6957], Acrux: [186.6496, -63.0991], Betelgeuse: [88.7929, 7.4071],
  Antares: [247.3519, -26.432], Arcturus: [213.9153, 19.1824],
};

const SKIES = [
  { place: 'Zurich', lat: 47.3769, lon: 8.5417, time: '2026-01-15T21:00:00Z', stars: ['Sirius', 'Rigel', 'Polaris', 'Vega'] },
  { place: 'Sydney', lat: -33.8688, lon: 151.2093, time: '2026-01-15T12:00:00Z', stars: ['Canopus', 'Acrux', 'Betelgeuse'] },
  { place: 'Quito', lat: -0.1807, lon: -78.4678, time: '2026-07-15T03:00:00Z', stars: ['Polaris', 'Antares', 'Arcturus'] },
];

describe('stars above a city', () => {
  for (const { place, lat, lon, time, stars } of SKIES) {
    it.each(stars)(`${place}: %s`, (name) => {
      const date = new Date(time), [ra, dec] = J2000[name];
      DefineStar(Body.Star1, ra / 15, dec, 1000);
      const observer = new Observer(lat, lon, 0);
      const equator = Equator(Body.Star1, date, observer, true, true);
      const expected = Horizon(date, observer, equator.ra, equator.dec);
      const actual = directionToAzAlt(surfaceFrame('earth', lat, lon, date.getTime()), starDirection(name));
      // 0.02 degrees: the light's aberration (20 arc seconds) is left out on purpose.
      expect(Math.abs(actual.altDeg - expected.altitude)).toBeLessThan(0.02);
      const azimuthGap = ((actual.azDeg - expected.azimuth + 540) % 360) - 180;
      expect(Math.abs(azimuthGap) * Math.cos((expected.altitude * Math.PI) / 180)).toBeLessThan(0.02);
    });
  }
});
