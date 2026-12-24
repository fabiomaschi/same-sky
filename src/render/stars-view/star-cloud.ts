/** All stars of the catalogue, on one ball or at their real distances, coloured by the horizon of a place. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three';
import type { StarCatalog } from '../../data';
import { DOME_RADIUS_LY, type Vec3 } from '../../core/types';
import { dot, scale } from '../../core/vec';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, VERTEX_HEAD } from '../solid/glsl';
import { STAR_SIDE } from './halves';
import { directionTo, drawnDistance, isBehindPlane, PLACE_STAR, setStageUniforms, stageOf, stageUniforms, type Stage } from './stage';

/** Star names give way to the galaxy beyond this, light years. */
const NAMES_UNTIL_LY = 2500;
/** The axis of the Earth points at it, so it always has its name. */
const POLARIS_HIP = 11767;

export class StarCloudLayer implements SceneLayer {
  readonly object: Points<BufferGeometry, ShaderMaterial>;

  constructor(private readonly catalog: StarCatalog) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(catalog.directions, 3));
    geometry.setAttribute('magnitude', new BufferAttribute(catalog.magnitudes, 1));
    geometry.setAttribute('distanceLy', new BufferAttribute(catalog.distancesLy, 1));
    this.object = new Points(geometry, new ShaderMaterial({
      uniforms: { ...stageUniforms(), uPixelRatio: { value: 1 }, uCameraLy: { value: 1 }, uCalm: { value: 1 } },
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, blending: AdditiveBlending, depthWrite: false,
    }));
    this.object.renderOrder = RENDER_ORDER.starCloud;
    this.object.frustumCulled = false;
  }

  update(ctx: FrameContext): void {
    const stage = stageOf(ctx);
    this.object.visible = stage !== null && ctx.layers.stars;
    if (!stage) return;
    const { uniforms } = this.object.material;
    setStageUniforms(uniforms, stage);
    uniforms.uPixelRatio.value = ctx.pixelRatio;
    uniforms.uCameraLy.value = stage.distance;
    // On a small ball the stars overlap, and their light would add up to white.
    const ballPx = DOME_RADIUS_LY / stage.perPx;
    uniforms.uCalm.value = 1 - (1 - stage.spread) * (1 - Math.min(1, Math.max(0.3, ballPx / 190)));
  }

  labels(ctx: FrameContext): Label[] {
    const stage = stageOf(ctx);
    if (!stage || !ctx.layers.starNames || !ctx.layers.stars || stage.distance > NAMES_UNTIL_LY) return [];
    const faintest = Math.min(ctx.width, ctx.height) < 420 ? 0.9 : 1.6;
    return this.catalog.names
      .filter(({ index }) => this.catalog.magnitudes[index] <= faintest || this.catalog.hip[index] === POLARIS_HIP)
      .map(({ index, name }) => {
        const point = starPoint(this.catalog, index, stage), veiled = isBehindPlane(stage, point) || isBackOfBall(stage, point);
        return {
          text: name, direction: directionTo(stage, point), color: veiled ? '#8d95a8' : '#e9e4d6',
          priority: (veiled ? 10 : 30) - this.catalog.magnitudes[index], sizePx: 11, star: this.catalog.hip[index],
        };
      });
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}

export const starDirection = ({ directions }: StarCatalog, i: number): Vec3 =>
  [directions[3 * i], directions[3 * i + 1], directions[3 * i + 2]];

/** Relative to the Earth, light years, as drawn. */
export const starPoint = (catalog: StarCatalog, index: number, stage: Stage): Vec3 =>
  scale(starDirection(catalog, index), drawnDistance(stage, catalog.distancesLy[index]));

/** On the far half of the ball, seen through it. */
const isBackOfBall = (stage: Stage, point: Vec3): boolean => stage.spread < 0.5 && dot(point, stage.earth) > 0;

const VERTEX = /* glsl */ `
${VERTEX_HEAD}
attribute float magnitude, distanceLy;
uniform float uPixelRatio, uCameraLy, uCalm;
varying vec3 vColor;
varying float vRadius, vHalfSize, vPeak;
${STAR_SIDE}
${PLACE_STAR}
void main() {
  vec3 point = placeStar(position, distanceLy), seen = uEarth + point;
  vec4 side = starSide(position);
  vColor = side.rgb;
  // As bright as the star looks from the Earth, a little larger on the near side of the cloud.
  float nearness = clamp(pow(uCameraLy / max(length(seen), 0.01), 0.45), 0.7, 1.7);
  float excess = 6.6 - magnitude;
  float radius = (0.95 + 0.42 * max(excess - 1.9, 0.0)) * nearness;
  // From very far away thousands of stars share a few pixels.
  float crowd = 1.0 / (1.0 + pow(uCameraLy / 4000.0, 1.5));
  vPeak = min(1.0, 0.40 * pow(10.0, 0.13 * excess)) * side.w * throughPlane(point) * min(nearness, 1.15) * mix(1.0, crowd, uSpread) * uCalm;
  vRadius = max(radius * uPixelRatio, 0.95);
  vHalfSize = vRadius * 2.4 + 0.5;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * seen, 1.0);
  gl_PointSize = 2.0 * vHalfSize;
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */ `
${FRAGMENT_HEAD}
varying vec3 vColor;
varying float vRadius, vHalfSize, vPeak;
void main() {
  #include <logdepthbuf_fragment>
  float x = length(gl_PointCoord - 0.5) * 2.0 * vHalfSize / vRadius;
  float core = exp(-x * x);
  // The colour carries the meaning here: only the very middle of a star may be white.
  gl_FragColor = vec4(mix(vColor, vec3(1.0), 0.45 * vPeak * core * core) * core * vPeak, 1.0);
}`;
