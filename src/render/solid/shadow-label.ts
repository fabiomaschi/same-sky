/** Where to write the name of a shadow: on a stretch that is in the picture and clear of the bodies. */
import { BODIES } from '../../astro';
import { add, length, normalize, scale } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import { project, type Projection } from '../labels';
import type { FrameContext, Label } from '../layer';
import { bodiesInView, pixelsPerRadian } from './in-view';
import { shadowWidening, type Caster, type ShadowPart } from './shadow-geometry';

/** A shadow in the pane being drawn. */
export interface Shadow {
  caster: Caster;
  /** Unit vector away from the Sun. */
  axis: Vec3;
  sunKm: number;
  /** Camera to the centre of the caster. */
  originKm: Vec3;
  /** Caster to the body that the shadow may fall on, and its drawn radius. */
  toReceiver: Vec3;
  receiverKm: number;
  /** From the centre of the caster to the tip. */
  umbraKm: number;
  /** 0..1; `extraKm` widens the receiver. */
  visibility(part: ShadowPart, extraKm?: number): number;
}

const pointAt = (shadow: Shadow, alongKm: number): Vec3 => add(shadow.originKm, scale(shadow.axis, alongKm));

/** Width of the full shadow on screen at a distance behind the caster, CSS pixels. */
export function shadowWidthPx(shadow: Shadow, alongKm: number, ctx: FrameContext): number {
  const radiusKm = BODIES[shadow.caster].radiusKm + shadowWidening(shadow.caster, 'umbra', shadow.sunKm) * alongKm;
  return 2 * Math.max(0, radiusKm) / length(pointAt(shadow, alongKm)) * pixelsPerRadian(ctx);
}

const SAMPLES = 150;
/** Space wanted around the anchor, px. More does not count, so that the name does not wander about. */
const ENOUGH_PX = 90, TOO_CLOSE_PX = 26;
/** A shadow shorter than this on screen, or seen along its length, stays without a name. */
const MIN_LENGTH_PX = 90;
/** Wider shadows carry the name inside, narrower ones beside them. */
const ROOMY_PX = 70;
const HALF_NAME_PX = 60;

type Spot = readonly [x: number, y: number];
const apart = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function shadowLabelPlace(shadow: Shadow, ctx: FrameContext): Pick<Label, 'direction' | 'align' | 'offset'> | null {
  const { width, height, camera } = ctx;
  const { x, y, z, w } = camera.quaternion;
  const pane: Projection = { rect: { x: 0, y: 0, width, height }, orientation: [x, y, z, w], fovDeg: camera.fov };
  const bodies = Object.values(bodiesInView(ctx)).filter((b) => b.drawn && b.radiusPx > 2)
    .map((b) => ({ ...b, at: project(pane, b.direction) }));

  let best: { alongKm: number; at: Spot; score: number } | null = null;
  const seen: { at: Spot; widthPx: number }[] = [];
  for (let i = 1; i < SAMPLES; i++) {
    const alongKm = shadow.umbraKm * i / SAMPLES, point = pointAt(shadow, alongKm);
    const at = project(pane, normalize(point));
    if (!at) continue;
    const toEdge = Math.min(at[0], at[1], width - at[0], height - at[1]);
    // From inside the shadow, or nearly so, it is all around and has no place on screen.
    const widthPx = shadowWidthPx(shadow, alongKm, ctx);
    if (toEdge < 0 || widthPx > height) continue;
    seen.push({ at, widthPx });
    const toBodies = bodies.map((b) => (b.at ? apart(b.at, at) - b.radiusPx : Infinity));
    const room = Math.min(toEdge, ...toBodies);
    if (room < TOO_CLOSE_PX) continue;
    // Between the caster and the other body is where the action is.
    const score = Math.min(room, ENOUGH_PX) - 30 * Math.abs(alongKm / length(shadow.toReceiver) - 0.5);
    if (!best || score > best.score) best = { alongKm, at, score };
  }
  if (!best) return null;
  const { alongKm, at } = best, first = seen[0].at, last = seen[seen.length - 1].at;
  if (apart(first, last) < MIN_LENGTH_PX) return null;

  const direction = normalize(pointAt(shadow, alongKm));
  const near = seen.filter((spot) => apart(spot.at, at) < HALF_NAME_PX);
  if (Math.min(...near.map((spot) => spot.widthPx)) > ROOMY_PX) return { direction, align: 'center', offset: [0, 0] };
  const [dx, dy] = [last[0] - first[0], last[1] - first[1]], long = Math.hypot(dx, dy);
  // To the right of a shadow that stands up, below or above one that lies flat.
  if (Math.abs(dy) >= Math.abs(dx)) return { direction, align: 'left', offset: [shadowWidthPx(shadow, alongKm, ctx) / 2 * long / Math.abs(dy) + 10, 0] };
  const clear = Math.max(...near.map((spot) => spot.widthPx)) / 2 * long / Math.abs(dx) + 12 + HALF_NAME_PX / 2 * Math.abs(dy / dx);
  // Not on the side of the other body, where its own shadow and name are.
  const other = project(pane, normalize(add(shadow.originKm, shadow.toReceiver)));
  const otherIsBelow = other !== null && other[1] - (at[1] + (other[0] - at[0]) * dy / dx) > 10;
  return { direction, align: 'center', offset: [0, otherIsBelow ? -clear : clear] };
}
