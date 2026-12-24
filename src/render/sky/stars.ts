import { BufferAttribute, BufferGeometry, Points, Vector3, type ShaderMaterial } from 'three';
import type { StarCatalog } from '../../data';
import { DEG, dot } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { skyConditions } from './conditions';
import { HORIZON_FADE, SKY_PROJECTION } from './glsl';
import { cameraDirection, isAboveGround } from './labels';
import { disposeAll, ORDER, place, skyMaterial } from './material';
import { colorTemperature, temperatureToRgb } from './photometry';

/**
 * Always named while visible, however wide the view: Polaris marks the north celestial pole, and
 * Acrux, the foot of the Southern Cross, shows the way to the southern one.
 */
const LANDMARKS: ReadonlySet<number> = new Set([11767, 60718]); // Hipparcos numbers
/** Above constellation names, below planets and compass points. */
const LANDMARK_PRIORITY = 60;

/** Real star colours are faint tints. Blend this much of them into white. */
const SATURATION = 0.75;

export function starColors(catalog: StarCatalog): Float32Array {
  const colors = new Float32Array(catalog.count * 3);
  for (let i = 0; i < catalog.count; i++) {
    const rgb = temperatureToRgb(colorTemperature(catalog.colorIndex[i]));
    colors.set(rgb.map((c) => 1 - SATURATION * (1 - c)), i * 3);
  }
  return colors;
}

/**
 * All stars in one draw call. A star is a point of light, so brightness first shows as intensity;
 * once that is at its maximum, as on a photograph, the image of the star grows instead.
 */
export class StarLayer implements SceneLayer {
  readonly object: Points<BufferGeometry, ShaderMaterial>;
  private names: { text: string; hip: number; direction: Vec3; magnitude: number }[];

  constructor(catalog: StarCatalog) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(catalog.directions, 3));
    geometry.setAttribute('magnitude', new BufferAttribute(catalog.magnitudes, 1));
    geometry.setAttribute('color', new BufferAttribute(starColors(catalog), 3));
    this.object = place(new Points(geometry, starMaterial()), ORDER.stars);
    this.names = catalog.names.map(({ index, name }) => ({
      text: name,
      hip: catalog.hip[index],
      direction: [...catalog.directions.subarray(index * 3, index * 3 + 3)] as unknown as Vec3,
      magnitude: catalog.magnitudes[index],
    }));
  }

  update(ctx: FrameContext): void {
    const sky = skyConditions(ctx);
    this.object.visible = sky.visible && ctx.layers.stars && sky.limitingMagnitude > -2;
    const u = this.object.material.uniforms;
    u.uLimit.value = sky.limitingMagnitude;
    u.uPixelRatio.value = ctx.pixelRatio;
    u.uExtinction.value = sky.air ? 0.14 : 0;
    (u.uUp.value as Vector3).set(...sky.up);
    u.uBelowHorizon.value = sky.belowHorizon;
  }

  labels(ctx: FrameContext): Label[] {
    if (!this.object.visible || !ctx.layers.starNames) return [];
    const sky = skyConditions(ctx);
    // About a dozen names in a wide view; every named star through a telescope.
    const faintest = Math.min(1.5 + 2.4 * Math.log2(60 / ctx.camera.fov), sky.limitingMagnitude - 1.2);
    const forward = cameraDirection(ctx);
    const halfDiagonal = Math.atan(Math.tan((ctx.camera.fov / 2) * DEG) * Math.hypot(1, ctx.width / ctx.height));
    const minDot = Math.cos(halfDiagonal);
    return this.names
      .filter((star) => star.magnitude <= (LANDMARKS.has(star.hip) ? sky.limitingMagnitude : faintest) && dot(star.direction, forward) > minDot
        && isAboveGround(star.direction, ctx))
      .map((star) => ({
        text: star.text,
        direction: star.direction,
        color: '#aebbd6',
        priority: LANDMARKS.has(star.hip) ? LANDMARK_PRIORITY : 12 - star.magnitude,
        sizePx: 11,
        star: star.hip,
      }));
  }

  dispose(): void { disposeAll(this.object); }
}

const starMaterial = (): ShaderMaterial => skyMaterial({
  blend: 'add',
  uniforms: {
    uLimit: { value: 6 }, uPixelRatio: { value: 1 }, uExtinction: { value: 0 },
    uUp: { value: new Vector3(0, 1, 0) }, uBelowHorizon: { value: 1 },
  },
  vertexShader: /* glsl */ `
    ${SKY_PROJECTION}
    ${HORIZON_FADE}
    attribute float magnitude;
    attribute vec3 color;
    uniform float uLimit, uPixelRatio, uExtinction;
    varying vec3 vColor;
    varying float vRadius, vHalfSize, vPeak, vHalo;
    void main() {
      float sinAlt = max(dot(position, uUp), 0.0);
      // Light crosses 38 times more air at the horizon than at the zenith (Kasten & Young).
      float airMass = 1.0 / (sinAlt + 0.50572 * pow(degrees(asin(sinAlt)) + 6.07995, -1.6364));
      float excess = uLimit - magnitude - uExtinction * (min(airMass, 38.0) - 1.0);
      if (excess <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      float radius = 0.85 + 0.40 * max(excess - 2.3, 0.0);          // CSS pixels
      vPeak = smoothstep(0.0, 0.8, excess) * min(1.0, 0.36 * pow(10.0, 0.16 * excess));
      vPeak *= horizonFade(position);
      vHalo = 0.16 * smoothstep(4.5, 8.0, excess);
      vRadius = max(radius * uPixelRatio, 0.95);
      vHalfSize = vRadius * (vHalo > 0.0 ? 6.0 : 2.4) + 0.5;
      vColor = color;
      gl_Position = projectSky(position);
      gl_PointSize = 2.0 * vHalfSize;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vRadius, vHalfSize, vPeak, vHalo;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0 * vHalfSize;
      float x = d / vRadius;
      float core = exp(-x * x);
      float halo = vHalo * exp(-0.9 * x) * smoothstep(vHalfSize, 0.0, d);
      // The middle of a bright star is over-exposed; its colour shows around it.
      vec3 color = mix(vColor, vec3(1.0), core * vPeak * 0.5) * core + vColor * halo;
      gl_FragColor = vec4(color * vPeak, 1.0);
    }`,
});
