/** How large bodies are drawn. */
import { BODIES } from '../../astro';
import type { BodyId } from '../../core/types';

/**
 * Largest enlargement per body. The Sun stays inside Mercury's orbit. Earth and Moon together stay
 * well below their closest distance of 356,000 km, so the Moon can never end up inside the Earth.
 */
const MAX_SCALE: Partial<Record<BodyId, number>> = { sun: 20, earth: 25, moon: 25 };
const MAX_SCALE_PLANETS = 1500;

/**
 * Enlargement of a body seen from `distanceKm`. Far away it is the requested scale; it fades to 1
 * near the body, which keeps the camera outside the ball and lets a landing end at true scale. The
 * apparent size still grows steadily on the way in.
 */
export function drawnScale(body: BodyId, requested: number, distanceKm: number): number {
  const max = Math.min(Math.max(1, requested), MAX_SCALE[body] ?? MAX_SCALE_PLANETS);
  const altitude = Math.max(0, distanceKm / BODIES[body].radiusKm - 1);
  return 1 + (max - 1) * altitude / (altitude + 3 * max);
}
