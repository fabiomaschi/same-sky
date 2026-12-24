import { describe, expect, it } from 'vitest';
import { BODIES, bodyPosition, orbitPath } from '../../src/astro';
import { BODY_IDS, type BodyId, type Vec3 } from '../../src/core/types';
import { angleBetweenDeg, length, sub } from '../../src/core/vec';

/**
 * JPL Horizons (DE441), geometric vectors in km, J2000 ecliptic, fetched 2026-12-24:
 *   https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND='399'&OBJ_DATA='NO'&MAKE_EPHEM='YES'
 *   &EPHEM_TYPE='VECTORS'&CENTER='500@10'&TLIST='2461041.5 2415020.5'&TIME_TYPE='UT'&REF_PLANE='ECLIPTIC'
 *   &REF_SYSTEM='ICRF'&OUT_UNITS='KM-S'&VEC_TABLE='1'&CSV_FORMAT='YES'
 * COMMAND = 199, 299, ... 899 for the planets; for the Moon COMMAND='301' and CENTER='500@399' (geocentric).
 */
const Y1900 = Date.UTC(1900, 0, 1), Y2026 = Date.UTC(2026, 0, 1);
const HORIZONS: [BodyId, number, Vec3][] = [
  ['mercury', Y1900, [-5.795103211328162e7, -2.43327058932111e7, 3.349529335128987e6]],
  ['mercury', Y2026, [-3.219135311208331e7, -6.121799396248826e7, -2.050306154663865e6]],
  ['venus', Y1900, [1.046966845889991e8, -2.897425743631173e7, -6.439748331785303e6]],
  ['venus', Y2026, [1.32982357126326e7, -1.079738279820139e8, -2.250692690562688e6]],
  ['earth', Y1900, [-2.945389818144775e7, 1.441154727612689e8, 3.2005315754354e4]],
  ['earth', Y2026, [-2.607419936057027e7, 1.447743004715054e8, -8.892833485603333e3]],
  ['moon', Y1900, [2.446287028081091e4, -3.675091885663017e5, 7.042378406579839e3]],
  ['moon', Y2026, [1.442562421110369e5, 3.294249412957883e5, 3.175336209523128e4]],
  ['mars', Y1900, [6.512996897562951e7, -2.023328787112211e8, -5.846243025951818e6]],
  ['mars', Y2026, [5.095168581046936e7, -2.074920043689934e8, -5.597567532014057e6]],
  ['jupiter', Y1900, [-4.511930972057288e8, -6.672353399603654e8, 1.283616600986439e7]],
  ['jupiter', Y2026, [-2.534202115541985e8, 7.373500539443026e8, 2.606945919411898e6]],
  ['saturn', Y1900, [-5.489747416767156e7, -1.504707984716317e9, 2.866054849779648e7]],
  ['saturn', Y2026, [1.422278011694111e9, 3.855787809347793e7, -5.728637197805391e7]],
  ['uranus', Y1900, [-9.692872241056355e8, -2.670835411893137e9, 2.657477430227757e6]],
  ['uranus', Y2026, [1.478073066594377e9, 2.513246258297269e9, -9.831512031961799e6]],
  ['neptune', Y1900, [2.266214175252002e8, 4.461842398548584e9, -9.710613899033976e7]],
  ['neptune', Y2026, [4.468805888374437e9, 7.763244939858925e7, -1.045790151751738e8]],
];

const relativeToParent = (body: BodyId, timeMs: number): Vec3 =>
  sub(bodyPosition(body, timeMs), bodyPosition(BODIES[body].parent ?? 'sun', timeMs));

describe('bodyPosition', () => {
  it.each(HORIZONS)('%s at %d agrees with JPL Horizons', (body, timeMs, [x, y, z]) => {
    const jpl: Vec3 = [x, z, -y];
    const ours = relativeToParent(body, timeMs);
    // One arcminute is the accuracy the engine promises, a thirtieth of the Moon's width.
    expect(angleBetweenDeg(ours, jpl)).toBeLessThan(1 / 60);
    expect(Math.abs(length(ours) / length(jpl) - 1)).toBeLessThan(2e-4);
  });

  it('gives the same answer whatever was asked before', () => {
    const first = bodyPosition('moon', Y2026);
    for (let i = 1; i < 100; i++) bodyPosition('moon', Y2026 + i * 1000);
    expect(bodyPosition('moon', Y2026)).toEqual(first);
  });
});

describe('orbitPath', () => {
  const orbiting = BODY_IDS.filter((id) => BODIES[id].parent);

  it.each(orbiting)('%s: is closed and passes through the current position', (body) => {
    for (const samples of [181, 256]) {
      const path = orbitPath(body, Y2026, samples);
      const now = relativeToParent(body, Y2026);
      expect(path).toHaveLength(samples);
      // The parent moves too, so subtracting two heliocentric positions costs a few digits.
      expect(length(sub(path[Math.floor(samples / 2)], now)) / length(now)).toBeLessThan(1e-9);
      expect(length(sub(path[0], path[samples - 1])) / length(now)).toBeLessThan(1e-9);
    }
  });

  it.each(orbiting)('%s: stays on the real track nearby, with even steps and no kink', (body) => {
    const path = orbitPath(body, Y2026, 361);
    const step = (BODIES[body].orbitalPeriodDays * 86_400_000) / 360;
    const later = relativeToParent(body, Y2026 + 20 * step);
    expect(length(sub(path[200], later)) / length(later)).toBeLessThan(1e-3);
    for (let i = 1; i < path.length; i++) {
      const turn = angleBetweenDeg(path[i - 1], path[i]);
      expect(turn).toBeGreaterThan(0.5);
      expect(turn).toBeLessThan(1.8);
    }
  });

  it('has no path for the Sun', () => expect(orbitPath('sun', Y2026, 100)).toEqual([]));
});
