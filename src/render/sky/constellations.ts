import type { Constellation } from '../../data';
import { DEG, add, angleBetweenDeg, dot, normalize, scale } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { skyConditions } from './conditions';
import { cameraDirection, isAboveGround } from './labels';
import { SkyLines } from './lines';
import { disposeAll, ORDER } from './material';

/** Lines stop this far from the stars they join, so that the stars themselves stay clear. */
const GAP_DEG = 0.7;

/** Shortens a line at both ends. Very short lines keep at least half of their length. */
export function withGaps(a: Vec3, b: Vec3, gapDeg = GAP_DEG): [Vec3, Vec3] {
  const t = Math.min(0.25, gapDeg / angleBetweenDeg(a, b));
  const at = (s: number): Vec3 => normalize(add(scale(a, 1 - s), scale(b, s)));
  return [at(t), at(1 - t)];
}

export class ConstellationLayer implements SceneLayer {
  private lines: SkyLines;
  readonly object;

  constructor(private constellations: readonly Constellation[]) {
    const segments = constellations.flatMap((c) =>
      c.lines.flatMap((line) => line.slice(1).map((b, i) => withGaps(line[i], b))));
    this.lines = new SkyLines(segments, { color: '#7f9fd8', widthPx: 1.1, renderOrder: ORDER.constellations });
    this.object = this.lines.mesh;
  }

  update(ctx: FrameContext): void {
    const sky = skyConditions(ctx);
    const on = sky.visible && ctx.layers.constellationLines;
    this.lines.update(ctx, sky, on ? 0.42 * sky.darkness ** 0.8 : 0);
  }

  labels(ctx: FrameContext): Label[] {
    const sky = skyConditions(ctx);
    if (!sky.visible || !ctx.layers.constellationNames || sky.darkness < 0.1) return [];
    const forward = cameraDirection(ctx);
    const minDot = Math.cos(Math.min(89, ctx.camera.fov) * DEG);
    return this.constellations
      .filter((c) => dot(c.center, forward) > minDot && isAboveGround(c.center, ctx))
      .map((c) => {
        const text = ctx.camera.fov < 50 && c.englishName !== c.name ? `${c.name} (${c.englishName})` : c.name;
        return { text, direction: c.center, color: '#86a0d0', priority: 40, sizePx: 12, align: 'center' as const };
      });
  }

  dispose(): void { disposeAll(this.object); }
}
