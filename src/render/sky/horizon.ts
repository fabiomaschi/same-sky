import { Group } from 'three';
import { DEG, add, dot, scale } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { parallel } from './celestial-grid';
import { skyConditions } from './conditions';
import { cameraDirection } from './labels';
import { setAxes, SkyLines } from './lines';
import { disposeAll, ORDER } from './material';

/** Local frame: +Y = up, +X = north, +Z = east. */
const at = (azDeg: number, altDeg: number): Vec3 => [
  Math.cos(altDeg * DEG) * Math.cos(azDeg * DEG), Math.sin(altDeg * DEG), Math.cos(altDeg * DEG) * Math.sin(azDeg * DEG),
];
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].map((text, i) => ({ text, azDeg: i * 45 }));

const RINGS = [
  parallel(30), parallel(60),
  // A small cross on the zenith.
  [at(0, 88.8), at(180, 88.8)], [at(90, 88.8), at(270, 88.8)],
];
const HORIZON = [parallel(0)];
/** Ticks every 15 degrees, longer on the eight named directions. */
const TICKS = Array.from({ length: 24 }, (_, i) => [at(i * 15, 0), at(i * 15, i % 3 === 0 ? 1.6 : 0.7)]);

export class HorizonLayer implements SceneLayer {
  readonly object = new Group();
  private rings = new SkyLines(RINGS, { color: '#a8c0b0', widthPx: 1, dashDeg: 2, renderOrder: ORDER.grid, front: true });
  private horizon = new SkyLines([...HORIZON, ...TICKS], { color: '#d8cfa8', widthPx: 1.3, renderOrder: ORDER.horizonLine, front: true });

  constructor() { this.object.add(this.rings.mesh, this.horizon.mesh); }

  update(ctx: FrameContext): void {
    const sky = skyConditions(ctx);
    const { surface, layers } = ctx;
    const on = surface !== null && layers.horizonGrid;
    this.rings.update(ctx, sky, on ? 0.28 : 0);
    // Without ground this line is the only thing that tells up from down: never hide it.
    this.horizon.update(ctx, { ...sky, belowHorizon: 1 }, on ? 0.6 : surface && !layers.ground ? 0.45 : 0);
    if (!surface) return;
    for (const lines of [this.rings, this.horizon]) setAxes(lines.rotation, surface.north, surface.up, surface.east);
  }

  labels(ctx: FrameContext): Label[] {
    const { surface } = ctx;
    if (!surface || !ctx.layers.horizonGrid) return [];
    const toWorld = ([n, u, e]: Vec3): Vec3 =>
      add(add(scale(surface.north, n), scale(surface.up, u)), scale(surface.east, e));
    const forward = cameraDirection(ctx);
    const labels: Label[] = COMPASS.map(({ text, azDeg }) => ({
      text, direction: toWorld(at(azDeg, 0)), priority: text.length === 1 ? 92 : 88,
      color: text.length === 1 ? '#ffe9a8' : '#cfc6a0', sizePx: text.length === 1 ? 17 : 12,
      offset: [0, 14], align: 'center',
    }));
    labels.push({ text: 'Zenith', direction: surface.up, color: '#b9cdbf', priority: 60, sizePx: 11 });
    // Altitudes are written where the ring crosses the direction we look in.
    const azDeg = Math.atan2(dot(forward, surface.east), dot(forward, surface.north)) / DEG;
    for (const alt of [30, 60]) {
      labels.push({
        text: `${alt}°`, direction: toWorld(at(azDeg, alt)), color: '#a8c0b0', priority: 30, sizePx: 10, offset: [0, -8], align: 'center',
      });
    }
    return labels.filter((label) => dot(label.direction, forward) > 0);
  }

  dispose(): void { disposeAll(this.object); }
}
