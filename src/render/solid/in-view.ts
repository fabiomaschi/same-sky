/** Where and how large every body appears in the pane being drawn. Shared by all solid layers. */
import { BODIES, bodyPosition } from '../../astro';
import { DEG, dot, length, scale, sub } from '../../core/vec';
import { BODY_IDS, type BodyId, type Vec3 } from '../../core/types';
import { apparentSunPosition } from '../apparent';
import type { SkyDisc } from '../labels';
import { isBeyondSolarSystem } from '../camera';
import type { FrameContext } from '../layer';
import { drawnScale } from './scale';

export interface BodyInView {
  id: BodyId;
  /** False in galaxy views, and for the ground one stands on. */
  drawn: boolean;
  /** Camera to centre, km, world axes. */
  offsetKm: Vec3;
  direction: Vec3;
  distanceKm: number;
  /** Drawn size / true size. In surface views 1, except for discs that would be too small to see. */
  scale: number;
  drawnRadiusKm: number;
  /** Angular radius on screen, CSS pixels. */
  radiusPx: number;
}

/**
 * Sun, Moon and Earth never shrink below this in a surface view, CSS pixels. In a small or wide-angle
 * pane half a degree of sky is less than a pixel, and the Moon would vanish.
 */
const MIN_DISC_PX = 1.7;
const ALWAYS_DISCS: readonly BodyId[] = ['sun', 'moon', 'earth'];

const cache = new WeakMap<FrameContext, Record<BodyId, BodyInView>>();

export function bodiesInView(ctx: FrameContext): Record<BodyId, BodyInView> {
  let all = cache.get(ctx);
  if (!all) {
    all = Object.fromEntries(BODY_IDS.map((id) => [id, bodyInView(id, ctx)])) as Record<BodyId, BodyInView>;
    cache.set(ctx, all);
  }
  return all;
}

function bodyInView(id: BodyId, ctx: FrameContext): BodyInView {
  const position = id === 'sun' && ctx.surface ? apparentSunPosition(ctx.surface.body, ctx.timeMs) : bodyPosition(id, ctx.timeMs);
  const offsetKm = sub(position, ctx.cameraKm), distanceKm = length(offsetKm);
  const { radiusKm } = BODIES[id];
  const factor = !ctx.surface ? drawnScale(id, ctx.bodyScale, distanceKm)
    : ALWAYS_DISCS.includes(id) ? Math.max(1, MIN_DISC_PX * distanceKm / (radiusKm * pixelsPerRadian(ctx))) : 1;
  const drawnRadiusKm = radiusKm * factor;
  return {
    id,
    drawn: !isBeyondSolarSystem(ctx.pane.view) && ctx.surface?.body !== id,
    offsetKm,
    direction: scale(offsetKm, 1 / distanceKm),
    distanceKm,
    scale: factor,
    drawnRadiusKm,
    radiusPx: Math.asin(Math.min(1, drawnRadiusKm / distanceKm)) * pixelsPerRadian(ctx),
  };
}

/** At the centre of the picture, CSS pixels. */
export const pixelsPerRadian = (ctx: FrameContext): number =>
  ctx.height / 2 / Math.tan(ctx.camera.fov * DEG / 2);

/** Hidden behind another ball? */
export function isBehindAnother(body: BodyInView, all: Record<BodyId, BodyInView>): boolean {
  return BODY_IDS.some((id) => {
    const other = all[id];
    return id !== body.id && other.drawn && other.distanceKm < body.distanceKm
      && dot(other.direction, body.direction) > Math.sqrt(Math.max(0, 1 - (other.drawnRadiusKm / other.distanceKm) ** 2));
  });
}

/** Everything that covers the sky behind it. */
export const solidDiscs = (ctx: FrameContext): SkyDisc[] =>
  Object.values(bodiesInView(ctx)).filter((b) => b.drawn).map((b) => ({
    direction: b.direction, angularRadius: Math.asin(Math.min(1, b.drawnRadiusKm / b.distanceKm)),
  }));
