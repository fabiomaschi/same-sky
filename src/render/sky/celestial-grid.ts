import { Group } from 'three';
import { DEG, cross, dot, normalize } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { S } from '../strings';
import { nearestOnCircle, skyConditions } from './conditions';
import { cameraDirection, isAboveGround } from './labels';
import { setAxes, SkyLines } from './lines';
import { disposeAll, ORDER } from './material';

const ECLIPTIC_NORTH: Vec3 = [0, 1, 0];

/** Circle of constant latitude around +Y, as a closed polyline. */
export function parallel(latDeg: number, stepDeg = 3): Vec3[] {
  const points: Vec3[] = [];
  for (let lon = 0; lon <= 360; lon += stepDeg) points.push(onSphere(latDeg, lon));
  return points;
}
function meridian(lonDeg: number, fromLat: number, toLat: number, stepDeg = 3): Vec3[] {
  const points: Vec3[] = [];
  for (let lat = fromLat; lat <= toLat; lat += stepDeg) points.push(onSphere(lat, lonDeg));
  return points;
}
const onSphere = (latDeg: number, lonDeg: number): Vec3 => [
  Math.cos(latDeg * DEG) * Math.cos(lonDeg * DEG), Math.sin(latDeg * DEG),
  -Math.cos(latDeg * DEG) * Math.sin(lonDeg * DEG),
];

/** Declination circles every 15 degrees and an hour circle every 2 hours of right ascension. */
const NET = [
  ...[-75, -60, -45, -30, -15, 15, 30, 45, 60, 75].map((dec) => parallel(dec)),
  ...Array.from({ length: 12 }, (_, i) => meridian(i * 30, -75, 75)),
];
/** A small cross and ring on each pole. */
const POLES = [1, -1].flatMap((side) => [
  parallel(side * 88.6, 15),
  ...[0, 90].map((lon): Vec3[] => [onSphere(side * 86.5, lon), [0, side, 0], onSphere(side * 86.5, lon + 180)]),
]);

/** The celestial equator and poles are the Earth's own, projected onto the sky. */
export class CelestialGridLayer implements SceneLayer {
  readonly object = new Group();
  private net = this.lines(NET, '#5b82bd', 1);
  private equator = this.lines([parallel(0)], '#5ec8f0', 2);
  private poles = this.lines(POLES, '#5ec8f0', 1.8);
  private ecliptic = this.lines([parallel(0)], '#f2c14e', 1.8, 2);

  private lines(polylines: Vec3[][], color: string, widthPx: number, dashDeg = 0): SkyLines {
    const lines = new SkyLines(polylines, { color, widthPx, dashDeg, renderOrder: ORDER.grid, front: true });
    this.object.add(lines.mesh);
    return lines;
  }

  update(ctx: FrameContext): void {
    const sky = skyConditions(ctx);
    const grid = sky.visible && ctx.layers.equatorialGrid ? 1 : 0;
    this.net.update(ctx, sky, grid * 0.35);
    this.equator.update(ctx, sky, grid * 0.85);
    this.poles.update(ctx, sky, grid * 0.95);
    this.ecliptic.update(ctx, sky, sky.visible && ctx.layers.ecliptic ? 0.85 : 0);
    // The axis of the Earth wobbles slowly (precession); right ascension 0 is where the two planes cross.
    const x = normalize(cross(sky.pole, ECLIPTIC_NORTH));
    for (const lines of [this.net, this.equator, this.poles]) {
      setAxes(lines.rotation, x, sky.pole, cross(x, sky.pole));
    }
  }

  labels(ctx: FrameContext): Label[] {
    const sky = skyConditions(ctx);
    if (!sky.visible) return [];
    const forward = cameraDirection(ctx);
    const labels: Label[] = [];
    const add = (text: string, direction: Vec3, color: string, offset?: [number, number]): void => {
      if (dot(direction, forward) > 0.2 && isAboveGround(direction, ctx)) {
        labels.push({ text, direction, color, priority: 70, sizePx: 12, ...(offset && { offset }) });
      }
    };
    if (ctx.layers.equatorialGrid) {
      add(S.northCelestialPole, sky.pole, '#8fdcf7');
      add(S.southCelestialPole, [-sky.pole[0], -sky.pole[1], -sky.pole[2]], '#8fdcf7');
      // Written where the line passes closest to the middle of the picture, so it is always in view.
      add(S.celestialEquator, nearestOnCircle(sky.pole, forward), '#8fdcf7', [10, -10]);
    }
    if (ctx.layers.ecliptic) {
      const right = normalize(cross(forward, sky.up));
      const aside: Vec3 = [forward[0] + 0.3 * right[0], forward[1] + 0.3 * right[1], forward[2] + 0.3 * right[2]];
      add(S.ecliptic, nearestOnCircle(ECLIPTIC_NORTH, aside), '#f6d27c', [10, 24]);
    }
    return labels;
  }

  dispose(): void { disposeAll(this.object); }
}
