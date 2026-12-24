/** The two tidal bulges around the globe, hugely exaggerated, and the pulls that raise them. */
import { Color, Group, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { add, cross, DEG, dot, length, normalize, scale } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { S } from '../strings';
import { FRAGMENT_HEAD, VERTEX_HEAD } from './glsl';
import { bodiesInView } from './in-view';
import { isBehindGlobe } from './sight';
import { smoothstep } from './smoothstep';
import { SpaceLine } from './space-line';
import { EXAGGERATION, tideShape, waterHeight, type Pull, type TideShape } from './tide-shape';

/** The sea without any tide floats this far out, in radii of the globe, so that low water does not dive below the ground. */
const SEA_LEVEL = 1.18;
/** Length of an arrow, compared with the height of the water that its pull raises. */
const ARROW = 4.5;
const COLORS = { moon: '#e6e9f2', sun: '#ffd27a' } as const;
const PULLS = ['moon', 'sun'] as const;

export class TidesLayer implements SceneLayer {
  readonly object = new Group();
  private readonly water: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly arrows = { moon: new SpaceLine(5, COLORS.moon, 2.6), sun: new SpaceLine(5, COLORS.sun, 2.6) };

  constructor() {
    this.water = new Mesh(new SphereGeometry(1, 128, 64), waterMaterial());
    this.water.renderOrder = RENDER_ORDER.overlaysInSpace - 1;
    this.water.frustumCulled = false;
    this.object.add(this.water, ...PULLS.map((id) => this.arrows[id].mesh));
  }

  update(ctx: FrameContext): void {
    const { earth } = bodiesInView(ctx), opacity = visibility(ctx);
    this.object.visible = opacity > 0.01;
    if (!this.object.visible) return;
    this.object.position.set(...earth.offsetKm);
    this.object.scale.setScalar(earth.drawnRadiusKm);

    const shape = tideShape(ctx.timeMs), eye = eyeOf(ctx), { uniforms } = this.water.material;
    uniforms.opacity.value = opacity;
    for (const id of PULLS) {
      const { towards, crest } = shape[id];
      uniforms[id].value.set(...towards);
      uniforms[`${id}Crest`].value = crest;
      const points = arrow(shape, id, eye);
      this.arrows[id].setPoints((i) => points[i]);
      this.arrows[id].update(ctx, 0.95 * opacity);
    }
  }

  labels(ctx: FrameContext): Label[] {
    if (visibility(ctx) < 0.5) return [];
    const { earth } = bodiesInView(ctx), shape = tideShape(ctx.timeMs);
    const eye = scale(earth.offsetKm, -1 / earth.drawnRadiusKm);
    const say = (text: string, at: Vec3, look: Omit<Label, 'text' | 'direction'>): Label[] =>
      (isBehindGlobe(at, eye) ? [] : [{ text, direction: normalize(add(at, scale(eye, -1))), ...look }]);
    // In the middle of the water above the ground.
    const water = (text: string, towards: Vec3): Label[] => [1, -1].flatMap((side) =>
      say(text, scale(towards, side * (1.01 + surface(shape, towards)) / 2), { color: '#a8e4ff', priority: 125, sizePx: 12, align: 'center' }));

    const { x, y, z } = new Vector3(0, -1.75, 0).applyQuaternion(ctx.camera.quaternion);
    return [
      // Above and below their arrows: at new Moon both point the same way.
      ...PULLS.flatMap((id) => say(S.pullOf[id], tip(shape, id, eyeOf(ctx)), {
        color: COLORS[id], priority: 126, sizePx: 12, align: 'center', offset: [0, id === 'moon' ? -17 : 17],
      })),
      ...water(S.highTide, shape.high), ...water(S.lowTide, shape.low),
      ...say(S.tideNote(EXAGGERATION), [x, y, z], { color: '#9fb6c9', priority: 96, sizePx: 11, align: 'center' }),
    ];
  }

  dispose(): void {
    this.water.geometry.dispose();
    this.water.material.dispose();
    for (const id of PULLS) this.arrows[id].dispose();
  }
}

/** Only where the globe is large enough to see something, and not from inside the water. */
function visibility(ctx: FrameContext): number {
  const { earth } = bodiesInView(ctx);
  if (!ctx.layers.tides || !earth.drawn || ctx.surface) return 0;
  return smoothstep(12, 30, earth.radiusPx) * smoothstep(1.6, 2, earth.distanceKm / earth.drawnRadiusKm);
}

/** Distance of the drawn water from the centre, in radii of the globe. */
const surface = (shape: TideShape, place: Vec3): number => SEA_LEVEL + waterHeight(shape, place);
/** Across an arrow, flat to the eye. */
function acrossOf({ towards }: Pull, earthOffset: Vec3): Vec3 {
  const across = cross(towards, normalize(earthOffset)), size = length(across);
  return size > 1e-3 ? scale(across, 1 / size) : normalize(cross(towards, [0, 1, 0]));
}
/** What the arrows need to know about the picture: where the globe is, and which way is up. */
interface Eye { earthOffset: Vec3; up: Vec3 }
const eyeOf = (ctx: FrameContext): Eye => {
  const { x, y, z } = new Vector3(0, 1, 0).applyQuaternion(ctx.camera.quaternion);
  return { earthOffset: bodiesInView(ctx).earth.offsetKm, up: [x, y, z] };
};
/** At new Moon both pull the same way. Then the arrows stand next to each other, the Moon's above, like its label. */
function sidestep({ moon, sun }: TideShape, id: 'moon' | 'sun', { earthOffset, up }: Eye): Vec3 {
  const together = smoothstep(Math.cos(14 * DEG), Math.cos(5 * DEG), dot(moon.towards, sun.towards));
  const across = acrossOf(moon, earthOffset), upwards = dot(across, up) < 0 ? -1 : 1;
  return scale(across, (id === 'moon' ? 0.09 : -0.09) * upwards * together);
}
const tip = (shape: TideShape, id: 'moon' | 'sun', eye: Eye): Vec3 => {
  const { towards, crest } = shape[id];
  return add(sidestep(shape, id, eye), scale(towards, surface(shape, towards) + 0.08 + ARROW * crest));
};

/** Shaft, tip, and two barbs drawn in one go. The head lies flat to the eye. */
function arrow(shape: TideShape, id: 'moon' | 'sun', eye: Eye): Vec3[] {
  const { towards } = shape[id], end = tip(shape, id, eye), side = acrossOf(shape[id], eye.earthOffset);
  const barb = (s: 1 | -1): Vec3 => add(end, scale(add(scale(towards, -1), scale(side, 0.55 * s)), 0.13));
  return [add(sidestep(shape, id, eye), scale(towards, surface(shape, towards) + 0.08)), end, barb(1), end, barb(-1)];
}

const waterMaterial = (): ShaderMaterial => new ShaderMaterial({
  uniforms: {
    moon: { value: new Vector3() }, sun: { value: new Vector3() }, moonCrest: { value: 0 }, sunCrest: { value: 0 },
    opacity: { value: 1 },
    deep: { value: new Color('#2a6fd0').convertLinearToSRGB() }, high: { value: new Color('#8ff0ff').convertLinearToSRGB() },
  },
  // The same formula as waterHeight, and its slope for the normal.
  vertexShader: /* glsl */`
    ${VERTEX_HEAD}
    uniform vec3 moon, sun;
    uniform float moonCrest, sunCrest;
    varying float vHeight;
    varying vec3 vNormalView, vPointView;
    void main() {
      vec3 place = normalize(position);
      float m = dot(moon, place), s = dot(sun, place);
      vHeight = moonCrest * (3.0 * m * m - 1.0) / 2.0 + sunCrest * (3.0 * s * s - 1.0) / 2.0;
      vec3 slope = 3.0 * (moonCrest * m * (moon - m * place) + sunCrest * s * (sun - s * place));
      float radius = ${SEA_LEVEL.toFixed(3)} + vHeight;
      vNormalView = normalMatrix * normalize(place * radius - slope);
      vec4 view = modelViewMatrix * vec4(place * radius, 1.0);
      vPointView = view.xyz;
      gl_Position = projectionMatrix * view;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */`
    ${FRAGMENT_HEAD}
    uniform vec3 deep, high;
    uniform float opacity;
    varying float vHeight;
    varying vec3 vNormalView, vPointView;
    void main() {
      #include <logdepthbuf_fragment>
      // Lit from the eye, not by the Sun: the whole shape matters, by day and by night.
      float grazing = 1.0 - max(dot(normalize(vNormalView), -normalize(vPointView)), 0.0);
      float risen = smoothstep(-0.12, 0.28, vHeight);
      gl_FragColor = vec4(mix(deep, high, risen), opacity * (0.20 + 0.14 * risen + 0.55 * grazing * grazing * grazing));
    }`,
  transparent: true, depthWrite: false,
});
