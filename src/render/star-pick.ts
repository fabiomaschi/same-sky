/** Finding stars in the picture: what is under the pointer, and where is the selected one? */
import type { StarCatalog } from '../data';
import type { Vec3 } from '../core/types';
import { isHidden } from './labels';
import type { FrameContext } from './layer';
import { skyConditions } from './sky';
import { isAboveGround } from './sky/labels';
import { solidDiscs } from './solid';
import { directionTo, starPoint, stageOf } from './stars-view';
import { starDirection } from './stars-view/star-cloud';

/** Unit vector from the camera, or null where that star makes no sense. */
export function starDirectionIn(ctx: FrameContext, catalog: StarCatalog, index: number): Vec3 | null {
  const stage = stageOf(ctx);
  if (stage) return directionTo(stage, starPoint(catalog, index, stage));
  return ctx.pane.view.kind === 'galaxy' ? null : starDirection(catalog, index);
}

/** Can this star be seen in the pane: bright enough for the sky of the moment, and nothing in front of it? */
function starSight(ctx: FrameContext, catalog: StarCatalog): (index: number) => Vec3 | null {
  if (!ctx.layers.stars) return () => null;
  if (stageOf(ctx)) return (index) => starDirectionIn(ctx, catalog, index);
  const sky = skyConditions(ctx), discs = solidDiscs(ctx);
  return (index) => {
    if (!sky.visible || catalog.magnitudes[index] > sky.limitingMagnitude) return null;
    const direction = starDirection(catalog, index);
    return isAboveGround(direction, ctx) && !isHidden(direction, discs) ? direction : null;
  };
}

export const visibleStar = (ctx: FrameContext, catalog: StarCatalog, index: number): Vec3 | null =>
  (index < 0 ? null : starSight(ctx, catalog)(index));

/** The brightest visible star within `reachPx` of a point. The catalogue runs from bright to faint. */
export function starUnder(
  ctx: FrameContext, catalog: StarCatalog, x: number, y: number, reachPx: number,
  toScreen: (direction: Vec3) => readonly [number, number] | null, faintest = Infinity,
): number {
  const sight = starSight(ctx, catalog);
  for (let i = 0; i < catalog.count && catalog.magnitudes[i] <= faintest; i++) {
    const direction = sight(i), at = direction && toScreen(direction);
    if (at && Math.hypot(at[0] - x, at[1] - y) <= reachPx) return i;
  }
  return -1;
}
