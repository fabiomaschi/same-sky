/** Where the Sun appears, and how much of it is covered. */
import { BODIES, bodyPosition } from '../astro';
import { AU_KM, angleBetweenDeg, DEG, length, sub } from '../core/vec';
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

/** Fraction (0..1) of a disc of angular radius `a` hidden by a disc of radius `b`, centres `d` apart. */
export function discCoverage(a: number, b: number, d: number): number {
  if (d >= a + b) return 0;
  if (d <= b - a) return 1;
  if (d <= a - b) return (b / a) ** 2;
  const alpha = Math.acos((d * d + a * a - b * b) / (2 * d * a));
  const beta = Math.acos((d * d + b * b - a * a) / (2 * d * b));
  const lens = a * a * (alpha - Math.sin(2 * alpha) / 2) + b * b * (beta - Math.sin(2 * beta) / 2);
  return lens / (Math.PI * a * a);
}

/** Fraction of the Sun's disc hidden by one body, seen from a point in space. */
export function sunCoveredBy(body: BodyId, fromKm: Vec3, sunKm: Vec3, timeMs: number): number {
  const toSun = sub(sunKm, fromKm), toBody = sub(bodyPosition(body, timeMs), fromKm);
  const sunDistance = length(toSun), bodyDistance = length(toBody);
  const { radiusKm } = BODIES[body];
  if (bodyDistance <= radiusKm || bodyDistance >= sunDistance) return 0;
  return discCoverage(
    Math.asin(Math.min(1, BODIES.sun.radiusKm / sunDistance)),
    Math.asin(radiusKm / bodyDistance),
    angleBetweenDeg(toSun, toBody) * DEG,
  );
}
