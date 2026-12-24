/** The Sun: its disc, the glare around it, and the corona that shows when something covers the disc. */
import {
  AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type SphereGeometry,
} from 'three';
import { bodyOrientation } from '../../astro';
import { BODY_IDS, type Vec3 } from '../../core/types';
import { add, normalize, scale, sub } from '../../core/vec';
import { TEXTURES } from '../../data';
import { sunCoveredBy } from '../apparent';
import type { FrameContext, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, FRAGMENT_TAIL, VERTEX_HEAD, VERTEX_PROJECT } from './glsl';
import { ballGeometry } from './bodies';
import { bodiesInView, pixelsPerRadian, type BodyInView } from './in-view';
import { smoothstep } from './smoothstep';
import type { MapLoader } from './textures';

/** Reach of the glare beyond the edge of the disc, CSS pixels. */
const GLARE_PX = 260;
const CORONA_RADII = 7;

export class SunLayer implements SceneLayer {
  readonly object = new Group();
  private readonly disc: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly glare = halo(GLARE);
  private readonly corona = halo(CORONA);

  constructor(maps: MapLoader) {
    this.disc = new Mesh(ballGeometry(0), new ShaderMaterial({
      uniforms: { map: maps.uniform(TEXTURES.sun, '#ffcf6b') },
      vertexShader: DISC_VERTEX,
      fragmentShader: DISC_FRAGMENT,
    }));
    this.disc.renderOrder = RENDER_ORDER.bodies;
    this.disc.frustumCulled = false;
    this.object.add(this.disc, this.glare, this.corona);
  }

  update(ctx: FrameContext): void {
    const sun = bodiesInView(ctx).sun;
    this.object.visible = sun.drawn;
    if (!sun.drawn) return;
    this.disc.geometry = ballGeometry(sun.radiusPx);
    this.disc.position.set(...sun.offsetKm);
    this.disc.quaternion.set(...bodyOrientation('sun', ctx.timeMs));
    this.disc.scale.setScalar(sun.drawnRadiusKm);

    const sunKm = add(ctx.cameraKm, sun.offsetKm), all = bodiesInView(ctx);
    let covered = 0, cover: BodyInView | null = null;
    for (const id of BODY_IDS) {
      if (id === 'sun' || id === ctx.surface?.body) continue;
      const share = sunCoveredBy(id, ctx.cameraKm, sunKm, ctx.timeMs);
      if (share > covered) { covered = share; cover = all[id]; }
    }
    // Any sliver of the disc outshines the corona a million times.
    const corona = smoothstep(0.9975, 1, covered);
    this.updateGlare(ctx, sun, covered, cover, corona);

    this.corona.visible = corona > 0;
    placeHalo(this.corona, sun.offsetKm, sun.drawnRadiusKm * CORONA_RADII);
    this.corona.material.uniforms.strength.value = corona;
  }

  private updateGlare(ctx: FrameContext, sun: BodyInView, covered: number, cover: BodyInView | null, corona: number): void {
    const { uniforms } = this.glare.material;
    const discPx = Math.max(sun.radiusPx, 0.3);
    // The air of a daytime sky brings its own glare.
    const outdoors = ctx.surface?.body === 'earth' && ctx.layers.atmosphere ? 0.45 : 1;
    // Shortly before and after totality all light comes from one point of the edge: the "diamond ring".
    const diamond = cover && covered < 1 ? smoothstep(0.985, 0.998, covered) : 0;
    const direct = Math.min(1, 6 * Math.sqrt(1 - covered));
    const radiusPx = discPx * (1 - diamond);
    uniforms.radiusPx.value = radiusPx;
    uniforms.reachPx.value = GLARE_PX;
    uniforms.strength.value = Math.max(direct * (outdoors + diamond), 0.55 * corona);
    uniforms.whiteness.value = corona;

    let direction = sun.direction, distanceKm = sun.distanceKm;
    if (cover && diamond > 0) {
      const edge = normalize(sub(sun.direction, cover.direction));
      direction = normalize(add(sun.direction, scale(edge, diamond * sun.drawnRadiusKm / sun.distanceKm)));
      // This glare arises in the eye, so it also spills over the dark disc.
      distanceKm = cover.distanceKm - 1.1 * cover.drawnRadiusKm;
    }
    placeHalo(this.glare, scale(direction, distanceKm), (radiusPx + GLARE_PX) * distanceKm / pixelsPerRadian(ctx));
  }

  dispose(): void {
    for (const mesh of [this.disc, this.glare, this.corona]) mesh.material.dispose();
    this.glare.geometry.dispose();
    this.corona.geometry.dispose();
  }
}

const DISC_VERTEX = /* glsl */`
${VERTEX_HEAD}
varying vec2 vMapUv;
varying vec3 vNormalWorld, vRay;
void main() {
  vMapUv = uv;
  vNormalWorld = mat3(modelMatrix) * position;
  vRay = (modelMatrix * vec4(position, 1.0)).xyz;
  ${VERTEX_PROJECT}
}`;

const DISC_FRAGMENT = /* glsl */`
${FRAGMENT_HEAD}
uniform sampler2D map;
varying vec2 vMapUv;
varying vec3 vNormalWorld, vRay;
void main() {
  // Darker towards the edge, where we look into higher and cooler layers.
  float mu = max(dot(normalize(vNormalWorld), -normalize(vRay)), 0.0);
  vec3 granules = texture2D(map, vMapUv).rgb;
  vec3 color = mix(vec3(1.0, 0.86, 0.55), granules * 1.5, 0.55) * mix(0.7, 1.25, pow(mu, 0.55));
  gl_FragColor = vec4(color, 1.0);
  ${FRAGMENT_TAIL}
}`;

const GLARE = /* glsl */`
uniform float radiusPx, reachPx, strength, whiteness;
vec3 light(vec2 p) {
  float px = length(p) * (radiusPx + reachPx) - radiusPx;
  if (px < 0.0) return vec3(0.0);
  // Around a large disc, as in a telescope with a filter, the glare is only a thin rim.
  float wide = 1.0 / (1.0 + radiusPx / 18.0);
  float glow = 0.75 * exp(-px / mix(5.0, 9.0, wide)) + wide * (0.32 * exp(-px / 34.0) + 0.10 * exp(-px / 95.0));
  glow *= smoothstep(reachPx, reachPx * 0.4, px);
  return mix(vec3(1.0, 0.86, 0.62), vec3(0.85, 0.9, 1.0), whiteness) * glow * strength;
}`;

const CORONA = /* glsl */`
uniform float strength;
vec3 light(vec2 p) {
  float r = length(p) * ${CORONA_RADII.toFixed(1)};
  if (r < 0.97) return vec3(0.0);
  float angle = atan(p.y, p.x);
  // Long streamers near the equator, short plumes at the poles, and fine rays everywhere.
  float streamers = 0.55 + 0.45 * pow(abs(cos(angle + 0.25)), 1.5) + 0.16 * sin(angle * 3.0 + 1.0) + 0.10 * sin(angle * 7.0 + 2.3);
  float rays = 1.0 + 0.10 * sin(angle * 31.0 + r * 1.3) + 0.07 * sin(angle * 57.0 - r * 2.0);
  float inner = 1.25 * exp(-(r - 1.0) * 5.5);
  float outer = 0.55 * pow(1.0 / r, 2.6) * streamers * rays;
  float glow = (inner + outer) * smoothstep(${CORONA_RADII.toFixed(1)}, 2.0, r);
  // The chromosphere, a thin pink line at the very edge.
  vec3 pink = vec3(1.0, 0.25, 0.35) * 0.6 * exp(-abs(r - 1.005) * 120.0);
  return (vec3(0.92, 0.95, 1.0) * glow + pink) * strength;
}`;

/** A square that faces the camera; `light` returns the glow at a point of the square, -1..1. */
function halo(light: string): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { radiusPx: { value: 1 }, reachPx: { value: 1 }, strength: { value: 1 }, whiteness: { value: 0 } },
    vertexShader: `${VERTEX_HEAD} varying vec2 p; void main() { p = position.xy; ${VERTEX_PROJECT} }`,
    // Written in display colours: glare fades evenly to the eye.
    fragmentShader: `${FRAGMENT_HEAD} varying vec2 p; ${light}
      void main() {
        #include <logdepthbuf_fragment>
        gl_FragColor = vec4(light(p), 1.0);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false,
  }));
  mesh.renderOrder = RENDER_ORDER.sunGlow;
  mesh.frustumCulled = false;
  return mesh;
}

const CAMERA = new Vector3();
function placeHalo(mesh: Mesh, offsetKm: Vec3, halfSizeKm: number): void {
  mesh.position.set(...offsetKm);
  mesh.scale.setScalar(halfSizeKm);
  mesh.up.set(0, 1, 0);
  mesh.lookAt(CAMERA);
}
