import { BufferAttribute, BufferGeometry, Group, Matrix3, Mesh, Vector3, type IUniform, type ShaderMaterial } from 'three';
import { DEG, dot } from '../../core/vec';
import type { FrameContext, SceneLayer } from '../layer';
import { skyConditions } from './conditions';
import { NOISE, SKY_PROJECTION } from './glsl';
import { setAxes } from './lines';
import { disposeAll, ORDER, place, skyMaterial } from './material';
import { interpolate } from './photometry';

/** Height of one ridge, degrees: base + sum of waves. Low, so that rising and setting stay honest. */
interface Ridge { base: number; waves: readonly (readonly [frequency: number, amplitude: number, phase: number])[] }

/** From far to near. Whole-number frequencies make the profile close on itself. */
const EARTH_RIDGES: readonly Ridge[] = [
  { base: 0.95, waves: [[3, 0.35, 0.4], [7, 0.28, 2.1], [17, 0.16, 5.0], [41, 0.07, 1.2], [97, 0.03, 3.3]] },
  { base: 0.42, waves: [[4, 0.22, 3.6], [11, 0.15, 0.7], [23, 0.08, 4.1], [61, 0.03, 2.2]] },
  { base: 0.02, waves: [[2, 0.12, 1.1], [9, 0.09, 5.2], [31, 0.03, 0.3]] },
];
const MOON_RIDGES: readonly Ridge[] = [
  { base: 0.45, waves: [[3, 0.3, 1.9], [5, 0.22, 4.4], [13, 0.07, 0.8]] },
  { base: 0.0, waves: [[5, 0.05, 2.0], [19, 0.03, 3.1]] },
];

export const ridgeHeight = (ridge: Ridge, az: number): number =>
  Math.max(-0.2, ridge.waves.reduce((h, [f, a, p]) => h + a * Math.sin(f * az + p), ridge.base));

/** How bright the landscape looks to the adapted eye, by effective altitude of the Sun. */
const LANDSCAPE_BRIGHTNESS: readonly (readonly [number, number])[] = [
  [-18, 0.035], [-12, 0.06], [-6, 0.17], [-2, 0.36], [2, 0.62], [15, 0.92], [40, 1],
];

const COLUMNS = 720;

/** The landscape around the observer. Opaque: it hides everything below the horizon. */
export class GroundLayer implements SceneLayer {
  readonly object = new Group();
  private readonly axes = new Matrix3();
  private readonly uniforms: Record<string, IUniform> = {
    uAxes: { value: this.axes },
    uSun: { value: new Vector3() },   // local frame
    uBrightness: { value: 1 },
  };
  private readonly earth = this.landscape(EARTH_RIDGES, EARTH_FRAGMENT);
  private readonly moon = this.landscape(MOON_RIDGES, MOON_FRAGMENT);

  private landscape(ridges: readonly Ridge[], fragmentShader: string): Mesh<BufferGeometry, ShaderMaterial> {
    const material = skyMaterial({
      blend: 'opaque', front: true, uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader,
    });
    const mesh = place(new Mesh(ridgeGeometry(ridges), material), ORDER.ground);
    this.object.add(mesh);
    return mesh;
  }

  update(ctx: FrameContext): void {
    const { surface } = ctx;
    this.object.visible = surface !== null && ctx.layers.ground;
    if (!surface || !this.object.visible) return;
    this.earth.visible = surface.body === 'earth';
    this.moon.visible = surface.body === 'moon';
    const sky = skyConditions(ctx);
    setAxes(this.axes, surface.north, surface.up, surface.east);
    const sun = sky.sunDirection;
    const u = this.uniforms;
    (u.uSun.value as Vector3).set(dot(sun, surface.north), dot(sun, surface.up), dot(sun, surface.east));
    const alt = sky.air ? sky.effectiveAltDeg : sky.sunAltDeg;
    u.uBrightness.value = surface.body === 'earth'
      ? interpolate(LANDSCAPE_BRIGHTNESS, alt) + 0.05 * sky.moonlight * sky.darkness
      // No air, no twilight: the regolith is lit, or it is not. A little earthshine at night.
      : 0.05 + 0.95 * Math.min(1, Math.max(0, (surface.sunAltDeg + 0.3) / 0.6));
  }

  dispose(): void { disposeAll(this.object); }
}

/** One band per ridge, from its skyline down to the point below our feet; near ones painted last. */
function ridgeGeometry(ridges: readonly Ridge[]): BufferGeometry {
  const positions: number[] = [], nearness: number[] = [], index: number[] = [];
  ridges.forEach((ridge, r) => {
    const start = positions.length / 3;
    const near = ridges.length === 1 ? 1 : r / (ridges.length - 1);
    for (let c = 0; c <= COLUMNS; c++) {
      const az = (c / COLUMNS) * 2 * Math.PI;
      const skyline = ridgeHeight(ridge, az) * DEG;
      for (const alt of [skyline, -4 * DEG, -30 * DEG, -89.9 * DEG]) {
        positions.push(Math.cos(alt) * Math.cos(az), Math.sin(alt), Math.cos(alt) * Math.sin(az));
        nearness.push(near);
      }
      if (c === COLUMNS) continue;
      for (let row = 0; row < 3; row++) {
        const i = start + c * 4 + row;
        index.push(i, i + 1, i + 4, i + 1, i + 5, i + 4);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('nearness', new BufferAttribute(new Float32Array(nearness), 1));
  geometry.setIndex(index);
  return geometry;
}

const VERTEX = /* glsl */ `
  ${SKY_PROJECTION}
  attribute float nearness;
  uniform mat3 uAxes;
  varying vec3 vLocal;
  varying float vNearness;
  void main() {
    vLocal = position;
    vNearness = nearness;
    gl_Position = projectSky(uAxes * position);
  }`;

const EARTH_FRAGMENT = /* glsl */ `
  ${NOISE}
  uniform float uBrightness;
  varying vec3 vLocal;
  varying float vNearness;
  void main() {
    vec3 d = normalize(vLocal);
    vec3 far = vec3(0.36, 0.45, 0.54), near = vec3(0.20, 0.25, 0.15);
    vec3 color = mix(far, near, pow(vNearness, 0.7));
    // Meadow: broad patches that shrink towards the horizon as they would on a plain.
    vec2 plain = d.xz / max(-d.y, 0.012);
    float detail = smoothstep(0.012, 0.08, -d.y);
    color *= mix(1.0, 0.78 + 0.45 * fbm(plain * 1.7), detail * vNearness);
    color *= mix(1.0, 0.62, smoothstep(0.0, -0.9, d.y));
    // At night colours fade: the eye sees dim landscapes in blue-grey.
    float grey = dot(color, vec3(0.3, 0.5, 0.2));
    color = mix(vec3(grey) * vec3(0.72, 0.9, 1.25), color, smoothstep(0.05, 0.55, uBrightness));
    gl_FragColor = vec4(dither(color * uBrightness), 1.0);
  }`;

const MOON_FRAGMENT = /* glsl */ `
  ${NOISE}
  uniform vec3 uSun;
  uniform float uBrightness;
  varying vec3 vLocal;
  varying float vNearness;

  /** Bowls with raised rims, one per cell of a grid. */
  float craters(vec2 p) {
    vec2 cell = floor(p);
    float height = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = cell + vec2(x, y);
      float size = 0.08 + 0.34 * pow(hash(c + 7.7), 3.0);
      float r = length(p - c - 0.2 - 0.6 * vec2(hash(c), hash(c + 3.1))) / size;
      height += size * (smoothstep(1.0, 0.2, r) * -0.5 + 0.22 * exp(-14.0 * (r - 1.0) * (r - 1.0)));
    }
    return height;
  }
  float relief(vec2 p) {
    return craters(p * 0.22) * 3.0 + 0.85 * craters(p * 0.9 + 40.0) + 0.2 * craters(p * 3.1 + 9.0) + 0.12 * fbm(p * 5.0);
  }
  void main() {
    vec3 d = normalize(vLocal);
    float down = max(-d.y, 0.004);
    vec2 p = d.xz / down * 1.7;                         // metres, seen from eye height
    float detail = smoothstep(0.01, 0.22, -d.y);
    const float E = 0.03;
    float here = relief(p);
    vec2 slope = vec2(relief(p + vec2(E, 0)) - here, relief(p + vec2(0, E)) - here) / E;
    vec3 normal = normalize(vec3(-slope.x * detail * 0.8, 1.0, -slope.y * detail * 0.8));
    float sunHeight = max(uSun.y, 0.0);
    // Lunar soil shines back towards the Sun and, unlike a matt surface, stays bright at low Sun.
    float lambert = max(dot(normal, uSun), 0.0) / (max(dot(normal, uSun), 0.0) + 0.35);
    float flatGround = sunHeight / (sunHeight + 0.35);
    float shade = mix(flatGround, lambert, 0.85) * 1.25 + 0.12;
    float albedo = 0.52 + 0.14 * fbm(p * 0.4 + 11.0);
    vec3 color = vec3(1.0, 0.985, 0.955) * albedo * mix(0.62, shade, step(0.0, uSun.y));
    color *= mix(0.82, 1.0, vNearness);
    gl_FragColor = vec4(dither(color * uBrightness), 1.0);
  }`;
