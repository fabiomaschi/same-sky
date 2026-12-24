/** Where the Sun appears, and how much of it is covered. */
import { BODIES, bodyPosition, discCoverage } from '../astro';
import { add, AU_KM, angleBetweenDeg, cross, DEG, length, normalize, scale, sub } from '../core/vec';
import type { BodyId, Vec3 } from '../core/types';

/**
 * Sunlight takes about eight minutes to arrive, while the Earth moves on by more than its own
 * diameter. Seen from the moving Earth the Sun therefore stands 20 arc seconds off its geometric
 * place (aberration). That is invisible, except in eclipses: ignoring it would put the Moon's shadow
 * 40 seconds off the almanac.
 */
export function apparentSunPosition(observer: BodyId, timeMs: number): Vec3 {
  if (observer === 'sun') return [0, 0, 0];
  // The Moon shares the Earth's motion around the Sun; its own 1 km/s does not matter here.
  const mover = observer === 'moon' ? 'earth' : observer;
  const here = bodyPosition(mover, timeMs);
  const lightTimeMs = length(here) / AU_KM * 499_004.8;
  return sub(here, bodyPosition(mover, timeMs - lightTimeMs));
}

/** Fraction of the Sun's disc hidden by one body, seen from a point in space. */
export function sunCoveredBy(
  body: BodyId, fromKm: Vec3, sunKm: Vec3, timeMs: number, radiusKm = BODIES[body].radiusKm,
): number {
  const toSun = sub(sunKm, fromKm), toBody = sub(bodyPosition(body, timeMs), fromKm);
  const sunDistance = length(toSun), bodyDistance = length(toBody);
  if (bodyDistance <= radiusKm || bodyDistance >= sunDistance) return 0;
  return discCoverage(
    Math.asin(Math.min(1, BODIES.sun.radiusKm / sunDistance)),
    Math.asin(radiusKm / bodyDistance),
    angleBetweenDeg(toSun, toBody) * DEG,
  );
}

/**
 * The air adds to the Earth's shadow. Together with the solid Earth it blocks light as a ball of this
 * radius would; the same value is used for eclipse predictions.
 */
export const EARTH_SHADOW_RADIUS_KM = 6459;

/** Sunlight that reaches the near side of the Moon: 1 = normal, 0 = total lunar eclipse. */
export function moonSunlight(timeMs: number): number {
  const moon = bodyPosition('moon', timeMs), sun = apparentSunPosition('moon', timeMs);
  const toSun = normalize(sub(sun, moon));
  const side = normalize(cross(toSun, [0, 1, 0])), up = cross(side, toSun);
  // The centre and four points half-way (by area) to the edge stand for the whole disc.
  const reach = BODIES.moon.radiusKm * Math.SQRT1_2;
  const spots = [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach]]
    .map(([x, y]) => add(moon, add(scale(side, x), scale(up, y))));
  const lit = spots.map((spot) => 1 - sunCoveredBy('earth', spot, sun, timeMs, EARTH_SHADOW_RADIUS_KM));
  return lit.reduce((sum, share) => sum + share, 0) / spots.length;
}
