import {
  InstancedBufferAttribute, Mesh, Vector3, type InstancedBufferGeometry, type ShaderMaterial,
} from 'three';
import { bodyOrientation } from '../../astro';
import type { StarCatalog } from '../../data';
import { DEG, rotate } from '../../core/vec';
import type { FrameContext, SceneLayer } from '../layer';
import { segmentGeometry, THICK_LINE_FRAGMENT, thickLineUniforms } from '../thick-line';
import { skyConditions } from './conditions';
import { HORIZON_FADE } from './glsl';
import { LINE_VERTEX, setLineUniforms } from './lines';
import { disposeAll, ORDER, place, skyMaterial } from './material';
import { starColors } from './stars';

/** Long enough to see the circles, short enough to see which way the stars move. */
const TRAIL_HOURS = 6;
const FAINTEST = 3.6;
const SEGMENTS = 40;
/** Turn per hour relative to the ground, from one rotation relative to the stars. */
const DEG_PER_HOUR = { earth: 360 / 23.9345, moon: 360 / (27.32166 * 24) } as const;

/**
 * Where each bright star has been during the last hours, as seen from this spot on the ground.
 * The ground turns eastwards, so in the past every star stood further east: the same star turned
 * forward around the celestial north pole. The shader does that turn; the CPU only sets the pole.
 */
export class TrailLayer implements SceneLayer {
  readonly object: Mesh<InstancedBufferGeometry, ShaderMaterial>;

  constructor(catalog: StarCatalog) {
    const colors = starColors(catalog);
    const directions: number[] = [], tints: number[] = [], times: number[] = [];
    for (let i = 0; i < catalog.count && catalog.magnitudes[i] <= FAINTEST; i++) {
      for (let s = 0; s < SEGMENTS; s++) {
        directions.push(...catalog.directions.subarray(i * 3, i * 3 + 3));
        tints.push(...colors.subarray(i * 3, i * 3 + 3), catalog.magnitudes[i]);
        times.push(s / SEGMENTS, (s + 1) / SEGMENTS);
      }
    }
    const geometry = segmentGeometry();
    geometry.setAttribute('star', new InstancedBufferAttribute(new Float32Array(directions), 3));
    geometry.setAttribute('tint', new InstancedBufferAttribute(new Float32Array(tints), 4));
    geometry.setAttribute('time', new InstancedBufferAttribute(new Float32Array(times), 2));
    geometry.instanceCount = times.length / 2;
    this.object = place(new Mesh(geometry, trailMaterial()), ORDER.trails);
  }

  update(ctx: FrameContext): void {
    const sky = skyConditions(ctx);
    this.object.visible = ctx.surface !== null && ctx.layers.starTrails && sky.limitingMagnitude > 0;
    if (!this.object.visible || !ctx.surface) return;
    const { body } = ctx.surface;
    const u = this.object.material.uniforms;
    (u.uPole.value as Vector3).set(...rotate(bodyOrientation(body, ctx.timeMs), [0, 1, 0]));
    u.uSweep.value = TRAIL_HOURS * DEG_PER_HOUR[body] * DEG;
    u.uLimit.value = sky.limitingMagnitude;
    setLineUniforms(this.object.material, ctx, sky, 1.3);
  }

  dispose(): void { disposeAll(this.object); }
}

const trailMaterial = (): ShaderMaterial => skyMaterial({
  blend: 'over',
  uniforms: {
    uPole: { value: new Vector3() }, uSweep: { value: 0 }, uLimit: { value: 6 },
    ...thickLineUniforms(),
    uUp: { value: new Vector3() }, uBelowHorizon: { value: 1 },
  },
  vertexShader: /* glsl */ `
    ${LINE_VERTEX}
    attribute vec3 star;
    attribute vec4 tint;   // colour, magnitude
    attribute vec2 time;   // start and end of the segment: 0 = now, 1 = oldest
    uniform vec3 uPole;
    uniform float uSweep, uLimit;
    varying vec3 vDirection, vTint;
    varying float vAlpha;
    vec3 turned(float angle) {
      return star * cos(angle) + cross(uPole, star) * sin(angle) + uPole * dot(uPole, star) * (1.0 - cos(angle));
    }
    void main() {
      vec3 a = turned(time.x * uSweep), b = turned(time.y * uSweep);
      float t = corner.x < 0.5 ? time.x : time.y;
      vDirection = corner.x < 0.5 ? a : b;
      vTint = tint.rgb;
      float brightness = clamp(0.95 - 0.17 * tint.a, 0.3, 1.0);
      vAlpha = brightness * pow(1.0 - t, 0.8) * 0.85 * smoothstep(0.0, 2.0, uLimit - tint.a);
      drawSegment(a, b);
    }`,
  fragmentShader: /* glsl */ `
    ${THICK_LINE_FRAGMENT}
    ${HORIZON_FADE}
    varying vec3 vDirection, vTint;
    varying float vAlpha;
    void main() {
      gl_FragColor = vec4(vTint, vAlpha * lineCoverage() * horizonFade(normalize(vDirection)));
    }`,
});
