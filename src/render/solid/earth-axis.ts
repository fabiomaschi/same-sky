/** Rotation axis, equator, tropics and polar circles on the globe. */
import { Group } from 'three';
import { bodyOrientation, FLATTENING } from '../../astro';
import { add, conjugate, DEG, dot, latLonToBody, normalize, rotate, scale, sub } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { bodiesInView } from './in-view';
import { SpaceLine } from './space-line';

/** Tilt of the axis: the Sun can stand overhead up to this latitude. */
const TILT = 23.44;
const CIRCLES = [
  { name: 'Equator', latDeg: 0, color: '#ffd166', widthPx: 1.8 },
  { name: 'Tropic of Cancer', latDeg: TILT, color: '#f4a261', widthPx: 1.2 },
  { name: 'Tropic of Capricorn', latDeg: -TILT, color: '#f4a261', widthPx: 1.2 },
  { name: 'Arctic Circle', latDeg: 90 - TILT, color: '#9bd5ff', widthPx: 1.2 },
  { name: 'Antarctic Circle', latDeg: TILT - 90, color: '#9bd5ff', widthPx: 1.2 },
] as const;
const AXIS_COLOR = '#ffffff';
/** Half length of the axis and height of the circles, in radii. */
const AXIS_REACH = 1.35;
const LIFT = 1.004;
const POINTS = 181;

export class EarthAxisLayer implements SceneLayer {
  readonly object = new Group();
  private readonly lines: SpaceLine[];

  constructor() {
    const axis = new SpaceLine(2, AXIS_COLOR, 1.6);
    axis.setPoints((i) => [0, i === 0 ? -AXIS_REACH : AXIS_REACH, 0]);
    const circles = CIRCLES.map(({ latDeg, color, widthPx }) => {
      const line = new SpaceLine(POINTS, color, widthPx);
      line.setPoints((i) => scale(latLonToBody(latDeg, 360 * i / (POINTS - 1)), LIFT));
      return line;
    });
    this.lines = [axis, ...circles];
    this.object.add(...this.lines.map((l) => l.mesh));
  }

  update(ctx: FrameContext): void {
    const { earth } = bodiesInView(ctx);
    this.object.visible = isShown(ctx) && earth.radiusPx > 8;
    if (!this.object.visible) return;
    this.object.position.set(...earth.offsetKm);
    this.object.quaternion.set(...bodyOrientation('earth', ctx.timeMs));
    this.object.scale.set(earth.drawnRadiusKm, earth.drawnRadiusKm * (1 - FLATTENING.earth), earth.drawnRadiusKm);
    for (const line of this.lines) line.update(ctx, 0.85);
  }

  labels(ctx: FrameContext): Label[] {
    const { earth } = bodiesInView(ctx);
    if (!isShown(ctx) || earth.radiusPx < 90) return [];
    const turn = bodyOrientation('earth', ctx.timeMs);
    const toEye = scale(earth.offsetKm, -1 / earth.drawnRadiusKm);
    const eye = rotate(conjugate(turn), toEye);
    const eyeLon = Math.atan2(-eye[2], eye[0]) / DEG;
    const at = (p: Vec3): Vec3 => normalize(add(earth.offsetKm, scale(rotate(turn, p), earth.drawnRadiusKm)));

    const labels: Label[] = [];
    for (const { name, latDeg, color } of CIRCLES) {
      const point = scale(latLonToBody(latDeg, eyeLon - 38), LIFT);
      if (!isHiddenByGlobe(point, eye)) labels.push({ text: name, direction: at(point), color, priority: 80, sizePx: 11, offset: [4, -9] });
    }
    for (const [name, y] of [['North Pole', 1], ['South Pole', -1]] as const) {
      const tip: Vec3 = [0, y * AXIS_REACH, 0];
      if (!isHiddenByGlobe(tip, eye)) labels.push({ text: name, direction: at(tip), color: AXIS_COLOR, priority: 82, sizePx: 11 });
    }
    return labels;
  }

  dispose(): void { for (const line of this.lines) line.dispose(); }
}

/** Does the unit ball come between a point and the eye? */
function isHiddenByGlobe(point: Vec3, eye: Vec3): boolean {
  const ray = normalize(sub(eye, point)), along = -dot(point, ray);
  return along > 0 && dot(point, point) - along * along < 1;
}

const isShown = (ctx: FrameContext): boolean => ctx.layers.earthAxis && bodiesInView(ctx).earth.drawn && !ctx.surface;
