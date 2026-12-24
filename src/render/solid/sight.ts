/** What can the user actually see, and therefore read the name of or click on? */
import { dot } from '../../core/vec';
import { BODY_IDS, type BodyId } from '../../core/types';
import type { FrameContext } from '../layer';
import { bodiesInView, isBehindAnother, type BodyInView } from './in-view';
import { planetVisibility } from './planet-light';

export function isInSight(body: BodyInView, all: Record<BodyId, BodyInView>, ctx: FrameContext): boolean {
  if (!body.drawn || isBehindAnother(body, all)) return false;
  if (!ctx.surface) return true;
  if (ctx.layers.ground && dot(body.direction, ctx.surface.up) < 0) return false;
  return body.id === 'sun' || body.id === 'moon' || planetVisibility(body.id, ctx).opacity > 0.25;
}

/** Small bodies are easier to hit than they are to see, CSS pixels. */
const MIN_REACH_PX = 12;

/** The nearest visible body under a point; `toScreen` gives the pixel of a direction, or null behind the camera. */
export function bodyUnder(
  ctx: FrameContext, x: number, y: number, toScreen: (body: BodyInView) => readonly [number, number] | null,
): BodyId | null {
  const all = bodiesInView(ctx);
  let best: BodyInView | null = null;
  for (const id of BODY_IDS) {
    const body = all[id], at = toScreen(body);
    if (!at || Math.hypot(at[0] - x, at[1] - y) > Math.max(MIN_REACH_PX, body.radiusPx)) continue;
    if ((!best || body.distanceKm < best.distanceKm) && isInSight(body, all, ctx)) best = body;
  }
  return best?.id ?? null;
}
