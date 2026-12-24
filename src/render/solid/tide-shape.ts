/**
 * The shape that the Moon and the Sun would give to an ocean that covers the whole Earth: the textbook picture.
 * Real tides also depend on coasts and on the depth of the sea, and they come later.
 */
import { BODIES, bodyPosition, MEAN_MOON_DISTANCE_KM, tideState } from '../../astro';
import { add, dot, normalize, scale, sub } from '../../core/vec';
import type { Vec3 } from '../../core/types';

const MOON_MASS = 0.0123; // Earth masses
/** How high the Moon at its mean distance lifts such an ocean right below it, in Earth radii: 36 cm. */
export const MOON_CREST = MOON_MASS * (BODIES.earth.radiusKm / MEAN_MOON_DISTANCE_KM) ** 3;

/** Heights are drawn this many times too large. The label in the picture says so. */
export const EXAGGERATION = 3_000_000;

export interface Pull {
  /** Unit vector from the Earth. */
  towards: Vec3;
  /** Height of the water below the body, in Earth radii, exaggerated. */
  crest: number;
}

export interface TideShape {
  moon: Pull;
  sun: Pull;
  /** Unit vector to the top of one bulge; the other one is opposite. */
  high: Vec3;
  /** Halfway between the two bulges, in the plane of the Moon and the Sun. */
  low: Vec3;
}

/** Height of the sea around the globe: high below the body and on the far side, low in between. */
export const waterHeight = ({ moon, sun }: Pick<TideShape, 'moon' | 'sun'>, place: Vec3): number =>
  [moon, sun].reduce((sum, { towards, crest }) => sum + crest * (3 * dot(towards, place) ** 2 - 1) / 2, 0);

export function tideShape(timeMs: number): TideShape {
  const earth = bodyPosition('earth', timeMs), strength = tideState(timeMs);
  const pull = (id: 'moon' | 'sun'): Pull => ({
    towards: normalize(sub(bodyPosition(id, timeMs), earth)), crest: strength[id] * MOON_CREST * EXAGGERATION,
  });
  const moon = pull('moon'), sun = pull('sun');

  // Two waves around the same circle add up to a third one, whose top lies in between, closer to the stronger.
  const cos = dot(moon.towards, sun.towards), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
  const across = sin > 1e-6 ? scale(sub(sun.towards, scale(moon.towards, cos)), 1 / sin) : anyAcross(moon.towards);
  const angle = Math.atan2(sun.crest * 2 * sin * cos, moon.crest + sun.crest * (cos * cos - sin * sin)) / 2;
  const at = (a: number): Vec3 => add(scale(moon.towards, Math.cos(a)), scale(across, Math.sin(a)));
  return { moon, sun, high: at(angle), low: at(angle + Math.PI / 2) };
}

const anyAcross = ([x, , z]: Vec3): Vec3 => normalize([z, 0, -x]);
