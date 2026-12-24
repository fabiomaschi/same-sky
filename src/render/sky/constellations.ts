import { Group } from 'three';
import type { Constellation } from '../../data';
import { language } from '../../core/i18n';
import { DEG, add, angleBetweenDeg, dot, normalize, scale } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import type { Highlight } from '../highlight';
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

const segmentsOf = (c: Constellation): [Vec3, Vec3][] =>
  c.lines.flatMap((line) => line.slice(1).map((b, i) => withGaps(line[i], b)));

export class ConstellationLayer implements SceneLayer {
  readonly object = new Group();
  private lines: SkyLines;
  private highlighted = new SkyLines([], { color: '#dfe8ff', widthPx: 2.4, renderOrder: ORDER.constellations });
  private highlightedId: string | null = null;

  constructor(private constellations: readonly Constellation[], private highlight: Highlight) {
    this.lines = new SkyLines(constellations.flatMap(segmentsOf), { color: '#7f9fd8', widthPx: 1.1, renderOrder: ORDER.constellations });
    this.object.add(this.lines.mesh, this.highlighted.mesh);
  }

  update(ctx: FrameContext): void {
    const sky = skyConditions(ctx);
    const on = sky.visible && ctx.layers.constellationLines;
    this.lines.update(ctx, sky, on ? 0.42 * sky.darkness ** 0.8 : 0);

    const { id } = this.highlight;
    if (id !== this.highlightedId) {
      this.highlightedId = id;
      this.highlighted.setLines(this.constellations.filter((c) => c.id === id).flatMap(segmentsOf));
    }
    // Somebody is looking for it, so it shows even by day.
    this.highlighted.update(ctx, sky, id !== null && sky.visible ? 0.9 : 0);
  }

  labels(ctx: FrameContext): Label[] {
    const sky = skyConditions(ctx);
    if (!sky.visible) return [];
    const named = ctx.layers.constellationNames && sky.darkness >= 0.1;
    const forward = cameraDirection(ctx);
    const minDot = Math.cos(Math.min(89, ctx.camera.fov) * DEG);
    return this.constellations
      .filter((c) => (named || c.id === this.highlight.id) && dot(c.center, forward) > minDot && isAboveGround(c.center, ctx))
      .map((c) => {
        // English speakers use the Latin names, French speakers their own.
        const [usual, other] = language === 'fr' ? [c.localName, c.name] : [c.name, c.localName];
        const both = usual !== other && (ctx.camera.fov < 50 || c.id === this.highlight.id);
        const text = both ? `${usual} (${other})` : usual;
        return {
          text, direction: c.center, align: 'center' as const,
          ...(c.id === this.highlight.id ? { color: '#ffffff', priority: 110, sizePx: 15 } : { color: '#86a0d0', priority: 40, sizePx: 12 }),
        };
      });
  }

  dispose(): void { disposeAll(this.object); }
}
