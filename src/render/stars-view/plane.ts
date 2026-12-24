/** The horizon of a place: a flat plane through the Earth that never ends. */
import { CircleGeometry, Color, DoubleSide, Matrix4, Mesh, ShaderMaterial, Vector3 } from 'three';
import type { Vec3 } from '../../core/types';
import { add, dot, scale } from '../../core/vec';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, VERTEX_HEAD } from '../solid/glsl';
import { S } from '../strings';
import { directionTo, stageOf, type Stage } from './stage';

export class PlaneLayer implements SceneLayer {
  readonly object: Mesh<CircleGeometry, ShaderMaterial>;

  constructor() {
    this.object = new Mesh(new CircleGeometry(1, 128), new ShaderMaterial({
      uniforms: {
        uRadius: { value: 1 }, uSpread: { value: 0 }, uFill: { value: 1 },
        uSkySide: { value: new Color('#8fb8c9').convertLinearToSRGB() },
        uGroundSide: { value: new Color('#a58a68').convertLinearToSRGB() },
      },
      vertexShader: `${VERTEX_HEAD}
        uniform float uRadius;
        varying vec2 p;
        void main() {
          p = position.xy * uRadius;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, side: DoubleSide,
    }));
    this.object.renderOrder = RENDER_ORDER.starStage;
    this.object.frustumCulled = false;
  }

  update(ctx: FrameContext): void {
    const stage = stageOf(ctx);
    this.object.visible = stage !== null;
    if (!stage) return;
    const { uniforms } = this.object.material;
    uniforms.uRadius.value = stage.plane;
    uniforms.uSpread.value = stage.spread;
    uniforms.uFill.value = 1 - 0.35 * stage.ever - 0.7 * stage.night;
    // Local x = east, y = north, z = up: the front of the disc is its upper side.
    const turn = new Matrix4().makeBasis(new Vector3(...stage.east), new Vector3(...stage.north), new Vector3(...stage.up));
    this.object.quaternion.setFromRotationMatrix(turn);
    this.object.position.set(...stage.earth);
    this.object.scale.setScalar(stage.plane);
  }

  labels(ctx: FrameContext): Label[] {
    const stage = stageOf(ctx);
    if (!stage) return [];
    const fromAbove = dot(stage.earth, stage.up) < 0;
    const rim = stage.plane * (stage.spread < 0.5 ? 1.05 : 0.9);
    const compass = ([['north', 1, 0], ['east', 0, 1], ['south', -1, 0], ['west', 0, -1]] as const).map(([key, n, e]): Label => {
      const at = add(scale(stage.north, n), scale(stage.east, e));
      return { text: S.compassLetters[key], direction: rimDirection(stage, at, rim, ctx), color: '#ffe9a8', priority: 88, sizePx: 15, align: 'center' };
    });
    return [...compass, ...this.rings(stage), {
      text: fromAbove ? S.horizonOf(stage.view.placeName) : S.horizonFromBelow(stage.view.placeName),
      direction: directionTo(stage, scale(towardsCamera(stage), 0.52 * stage.plane)),
      color: fromAbove ? '#c4e2ee' : '#dcc4a2', priority: 86, sizePx: 13, align: 'center',
    }];
  }

  /** Distances are written on the rings, off to the side of the camera. */
  private rings(stage: Stage): Label[] {
    if (stage.spread < 0.98) return [];
    const front = towardsCamera(stage), right = sideways(stage, front);
    const at = add(scale(front, 0.35), scale(right, 0.94));
    return ringRadii(stage.plane).map((ly) => ({
      text: S.lightYears(ly), direction: directionTo(stage, scale(at, ly)), color: '#9fc0cd', priority: 55, sizePx: 11, align: 'center' as const, offset: [0, -8],
    }));
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}

/** The two largest rings that fit well: 1, 2 or 5 times a power of ten. */
export function ringRadii(plane: number): number[] {
  const largest = 0.88 * plane, power = 10 ** Math.floor(Math.log10(largest));
  const steps = [5, 2, 1, 0.5, 0.2, 0.1].map((step) => step * power);
  return steps.filter((ly) => ly <= largest).slice(0, 2);
}

/** Unit vector in the plane towards the point below the camera. */
function towardsCamera(stage: Stage): Vec3 {
  const flat = add(scale(stage.earth, -1), scale(stage.up, dot(stage.earth, stage.up)));
  const size = Math.hypot(...flat);
  return size > 1e-3 * stage.distance ? scale(flat, 1 / size) : scale(stage.north, -1);
}
const sideways = (stage: Stage, front: Vec3): Vec3 => {
  // The screen's right-hand side, or close to it.
  const n = dot(front, stage.north), e = dot(front, stage.east);
  return add(scale(stage.north, e), scale(stage.east, -n));
};

/** Near the camera the rim leaves the picture; then the letter moves inwards along its direction until it is visible. */
function rimDirection(stage: Stage, at: Vec3, rim: number, ctx: FrameContext): Vec3 {
  let direction = directionTo(stage, scale(at, rim));
  for (let share = 1; share > 0.3; share -= 0.08) {
    direction = directionTo(stage, scale(at, share * rim));
    const seen = new Vector3(...direction).project(ctx.camera);
    const inFront = new Vector3(...direction).applyMatrix4(ctx.camera.matrixWorldInverse).z < 0;
    if (inFront && Math.abs(seen.x) < 0.95 && Math.abs(seen.y) < 0.92) break;
  }
  return direction;
}

const FRAGMENT = /* glsl */ `
${FRAGMENT_HEAD}
uniform float uRadius, uSpread, uFill;
uniform vec3 uSkySide, uGroundSide;
varying vec2 p;
/** A line of constant width on screen, 1 on it and 0 beside it. */
float line(float distance, float pixel) { return 1.0 - smoothstep(0.4, 1.4, abs(distance) / pixel); }
void main() {
  #include <logdepthbuf_fragment>
  float r = length(p), share = r / uRadius, pixel = max(fwidth(r), 1e-6);
  float spokes = 0.0;
  for (int i = 0; i < 6; i++) {
    float a = float(i) * PI / 6.0;
    float across = p.x * sin(a) - p.y * cos(a);
    spokes = max(spokes, line(across, max(fwidth(across), 1e-6)) * (i == 0 || i == 3 ? 1.0 : 0.45));
  }
  // Rings at 1, 2 and 5 times every power of ten light years tell the scale.
  float power = pow(10.0, floor(log(max(r, 1e-3)) / log(10.0)));
  float ring = max(max(line(r - power, pixel), line(r - 2.0 * power, pixel)), max(line(r - 5.0 * power, pixel), line(r - 10.0 * power, pixel)));
  float ball = max(line(r - 0.333 * uRadius, pixel), line(r - 0.667 * uRadius, pixel));
  ring = mix(ball * 0.6, ring, uSpread) * smoothstep(0.03, 0.12, share);
  float edge = line(r - uRadius * 0.997, pixel);

  // The ball cuts the plane off; in open space it goes on and on, and only our drawing of it fades.
  float reach = mix(1.0, 1.0 - smoothstep(0.55, 1.0, share), uSpread);
  float sheet = uFill * mix(0.17, 0.10 + 0.13 * exp(-share * 2.5), uSpread);
  float alpha = sheet * reach + max(spokes * 0.30, ring * 0.42) * reach + edge * mix(0.85, 0.10, uSpread);
  gl_FragColor = vec4(gl_FrontFacing ? uSkySide : uGroundSide, min(alpha, 1.0));
}`;
