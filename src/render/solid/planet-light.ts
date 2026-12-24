/** How bright the planets look, on the same magnitude scale as the stars. */
import { bodyPosition } from '../../astro';
import { AU_KM, angleBetweenDeg, dot, length, scale, sub } from '../../core/vec';
import type { BodyId, Vec3 } from '../../core/types';
import type { FrameContext } from '../layer';
import { skyConditions } from '../sky';
import { bodiesInView } from './in-view';

type Planet = Exclude<BodyId, 'sun' | 'moon'>;

/**
 * Magnitude at 1 AU from both Sun and observer, as a polynomial of the phase angle in degrees.
 * Rounded from Mallama & Hilton (2018); Saturn with half-open rings.
 */
const MAGNITUDE: Readonly<Record<Planet, readonly number[]>> = {
  mercury: [-0.613, 6.328e-2, -1.6336e-3, 3.3644e-5, -3.4265e-7, 1.6893e-9, -3.0334e-12],
  venus: [-4.384, -1.044e-3, 3.687e-4, -2.814e-6, 8.938e-9],
  earth: [-3.99, -1.06e-3, 2.054e-4],
  mars: [-1.601, 2.267e-2, -1.302e-4],
  jupiter: [-9.395, -3.7e-4, 6.16e-4],
  saturn: [-9.3, 2.6e-2],
  uranus: [-7.11, 6.587e-3],
  neptune: [-7],
};

export function planetMagnitude(planet: Planet, fromKm: Vec3, timeMs: number): number {
  const position = bodyPosition(planet, timeMs), toEye = sub(fromKm, position);
  const phase = angleBetweenDeg(toEye, scale(position, -1));
  const atOneAu = MAGNITUDE[planet].reduceRight((sum, c) => sum * phase + c, 0);
  return atOneAu + 5 * Math.log10(length(position) * length(toEye) / AU_KM ** 2);
}

/** A point of light as the star layer would draw it: radius in CSS pixels. */
export interface PointImage { radius: number; opacity: number }

/** Naked-eye (or telescope) appearance of a planet in a surface view. */
export function planetVisibility(id: BodyId, ctx: FrameContext): PointImage {
  if (id === 'sun' || id === 'moon' || !ctx.surface) return { radius: 0, opacity: 0 };
  const sky = skyConditions(ctx), { direction } = bodiesInView(ctx)[id];
  const sinAlt = Math.max(0.02, dot(direction, ctx.surface.up));
  const dimmedByAir = sky.air ? 0.14 * (1 / sinAlt - 1) : 0;
  const excess = sky.limitingMagnitude - planetMagnitude(id, ctx.cameraKm, ctx.timeMs) - dimmedByAir;
  return {
    radius: 0.8 + 0.36 * Math.max(excess - 2.8, 0),
    opacity: Math.min(1, Math.max(0, excess / 0.8)) * Math.min(1, 0.3 * 10 ** (0.17 * excess)),
  };
}
