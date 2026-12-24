/** Where the Earth is nearest to the Sun and the Moon nearest to the Earth, where they are farthest, and how far they are now. */
import { BufferAttribute, BufferGeometry, Color, Group, Points, ShaderMaterial } from 'three';
import { BODIES, bodyPosition, orbitState, type OrbitingBody } from '../../astro';
import { add, normalize, scale, sub } from '../../core/vec';
import type { BodyId, Vec3 } from '../../core/types';
import { isBeyondSolarSystem } from '../camera';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { S } from '../strings';
import { FRAGMENT_HEAD, VERTEX_HEAD } from './glsl';
import { bodiesInView, isBehindAnother, pixelsPerRadian } from './in-view';
import { smoothstep } from './smoothstep';
import { SpaceLine } from './space-line';

const NEAREST_COLOR = '#ffb36b', FARTHEST_COLOR = '#8fc7ff', NOW_COLOR = '#ffffff';
/** Narrow panes have no room for the dates. */
const DATES_FROM_PX = 480;

interface Marked { id: OrbitingBody; around: BodyId; spokes: SpaceLine[]; dots: Points<BufferGeometry, ShaderMaterial> }
/** Vectors from the camera. */
interface Marks { centre: Vec3; nearest: Vec3; farthest: Vec3; now: Vec3; opacity: number }

export class OrbitMarksLayer implements SceneLayer {
  readonly object = new Group();
  private readonly orbits: Marked[] = (['earth', 'moon'] as const).map((id) => ({
    id, around: BODIES[id].parent!,
    spokes: [NEAREST_COLOR, FARTHEST_COLOR, NOW_COLOR].map((color) => new SpaceLine(2, color, 1.3)),
    dots: dots([NEAREST_COLOR, FARTHEST_COLOR]),
  }));

  constructor() {
    for (const { spokes, dots: points } of this.orbits) this.object.add(...spokes.map((s) => s.mesh), points);
  }

  update(ctx: FrameContext): void {
    this.object.visible = isShown(ctx);
    if (!this.object.visible) return;
    for (const { id, around, spokes, dots: points } of this.orbits) {
      const marks = marksOf(id, around, ctx), ends = [marks.nearest, marks.farthest, marks.now];
      spokes.forEach((spoke, i) => {
        spoke.setPoints((end) => (end === 0 ? marks.centre : ends[i]));
        spoke.update(ctx, 0.55 * marks.opacity);
      });
      points.visible = marks.opacity > 0.01;
      const position = points.geometry.getAttribute('position');
      position.setXYZ(0, ...marks.nearest);
      position.setXYZ(1, ...marks.farthest);
      position.needsUpdate = true;
      points.material.uniforms.opacity.value = marks.opacity;
      points.material.uniforms.pixelRatio.value = ctx.pixelRatio;
    }
  }

  labels(ctx: FrameContext): Label[] {
    if (!isShown(ctx)) return [];
    return this.orbits.flatMap(({ id, around }): Label[] => {
      const marks = marksOf(id, around, ctx);
      if (marks.opacity < 0.5) return [];
      const { nearest, farthest, distanceKm } = orbitState(id, ctx.timeMs), dated = ctx.width >= DATES_FROM_PX;
      const middle = scale(add(marks.centre, marks.now), 0.5);
      return [
        { text: S.nearest(id, nearest.km, dated ? nearest.ms : null), direction: normalize(marks.nearest), color: NEAREST_COLOR, priority: 92, sizePx: 12, offset: [6, -13] },
        { text: S.farthest(id, farthest.km, dated ? farthest.ms : null), direction: normalize(marks.farthest), color: FARTHEST_COLOR, priority: 92, sizePx: 12, offset: [6, -13] },
        { text: S.distanceNow(id, distanceKm), direction: normalize(middle), color: NOW_COLOR, priority: 91, sizePx: 12, align: 'center', offset: [0, 13] },
      ];
    });
  }

  dispose(): void {
    for (const { spokes, dots: points } of this.orbits) {
      for (const spoke of spokes) spoke.dispose();
      points.geometry.dispose();
      points.material.dispose();
    }
  }
}

const isShown = (ctx: FrameContext): boolean => ctx.layers.orbitMarks && !ctx.surface && !isBeyondSolarSystem(ctx.pane.view);

function marksOf(id: OrbitingBody, around: BodyId, ctx: FrameContext): Marks {
  const all = bodiesInView(ctx), centre = all[around].offsetKm;
  const { nearest, farthest, distanceKm } = orbitState(id, ctx.timeMs);
  // A point of the path around the centre, drawn around the place where the centre is now.
  const at = (ms: number): Vec3 => add(centre, sub(bodyPosition(id, ms), bodyPosition(around, ms)));
  const orbitPx = distanceKm / all[around].distanceKm * pixelsPerRadian(ctx);
  return {
    centre, nearest: at(nearest.ms), farthest: at(farthest.ms), now: all[id].offsetKm,
    // Not when the whole orbit is a speck, nor so close that the lines only cross the picture.
    opacity: isBehindAnother(all[around], all) ? 0
      : smoothstep(30, 70, orbitPx) * smoothstep(0.15, 0.5, all[around].distanceKm / distanceKm)
        * smoothstep(0.03, 0.1, all[id].distanceKm / distanceKm),
  };
}

function dots(colors: string[]): Points<BufferGeometry, ShaderMaterial> {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(3 * colors.length), 3));
  geometry.setAttribute('tint', new BufferAttribute(new Float32Array(colors.flatMap((c) => new Color(c).convertLinearToSRGB().toArray())), 3));
  const points = new Points(geometry, new ShaderMaterial({
    uniforms: { opacity: { value: 1 }, pixelRatio: { value: 1 } },
    vertexShader: `${VERTEX_HEAD}
      attribute vec3 tint;
      uniform float pixelRatio;
      varying vec3 vTint;
      void main() {
        vTint = tint;
        gl_PointSize = 9.0 * pixelRatio;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `${FRAGMENT_HEAD}
      uniform float opacity;
      varying vec3 vTint;
      void main() {
        #include <logdepthbuf_fragment>
        float r = 2.0 * length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vTint, opacity * smoothstep(1.0, 0.75, r));
      }`,
    transparent: true, depthWrite: false,
  }));
  points.renderOrder = RENDER_ORDER.overlaysInSpace;
  points.frustumCulled = false;
  return points;
}
