/** Which shadows may be shown without suggesting an eclipse that does not happen. Pure. */
import { BODIES } from '../../astro';
import { dot, length, scale, sub } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import { smoothstep } from './smoothstep';

export type Caster = 'earth' | 'moon';
export type ShadowPart = 'umbra' | 'penumbra';

/** Radius gained per km behind the caster: the full shadow narrows to a point, the half-shadow opens. */
export const shadowWidening = (caster: Caster, part: ShadowPart, sunDistanceKm: number): number =>
  (part === 'umbra' ? BODIES[caster].radiusKm - BODIES.sun.radiusKm : BODIES.sun.radiusKm + BODIES[caster].radiusKm) / sunDistanceKm;

/**
 * Free space between the axis-aligned shadow and a ball of `radiusKm` at `offsetKm` from the caster.
 * Negative when they touch. `axis` is the unit vector away from the Sun.
 */
export function shadowGapKm(
  caster: Caster, part: ShadowPart, axis: Vec3, sunDistanceKm: number, offsetKm: Vec3, radiusKm: number,
): number {
  const along = dot(offsetKm, axis);
  if (along <= 0) return Infinity;
  const shadowRadius = BODIES[caster].radiusKm + shadowWidening(caster, part, sunDistanceKm) * along;
  if (shadowRadius <= 0) return Infinity; // beyond the tip
  return length(sub(offsetKm, scale(axis, along))) - radiusKm - shadowRadius;
}

/** Over this distance a real contact brings a hidden shadow back. */
const RETURN_KM = 400;

/**
 * Opacity (0..1) of a shadow, given the gap to the other body at its true size and as drawn.
 * Most Full and New Moons pass clear of the shadow, but a Moon or Earth enlarged for visibility would
 * seem to touch it. The shadow then steps aside, unless there really is an eclipse.
 */
export function honestOpacity(trueGapKm: number, drawnGapKm: number): number {
  const enlargement = trueGapKm - drawnGapKm;
  if (!Number.isFinite(trueGapKm) || enlargement <= 0) return 1;
  return Math.max(smoothstep(0, 0.6 * enlargement, drawnGapKm), smoothstep(RETURN_KM, 0, trueGapKm));
}
