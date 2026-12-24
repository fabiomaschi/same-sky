/** The planets and the Moon: true size (unless enlarged on request), true tilt, lit by the Sun alone. */
import {
  AdditiveBlending, BackSide, DoubleSide, Group, Matrix4, Mesh, RingGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector3,
} from 'three';
import { BODIES, bodyOrientation, bodyPosition, FLATTENING } from '../../astro';
import { angleBetweenDeg, conjugate, DEG, dot, length, normalize, rotate, scale, sub } from '../../core/vec';
import { BODY_IDS, type BodyId } from '../../core/types';
import { SATURN_RING_KM, TEXTURES } from '../../data';
import { apparentSunPosition, discCoverage } from '../apparent';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, FRAGMENT_TAIL, SUNLIGHT, VERTEX_HEAD, VERTEX_PROJECT } from './glsl';
import { bodiesInView, isBehindAnother, type BodyInView } from './in-view';
import { createPlanetMaterial, type LitBody, type PlanetUniforms } from './planet-material';
import { planetVisibility } from './planet-light';
import type { MapLoader } from './textures';

const LIT_BODIES = BODY_IDS.filter((id): id is LitBody => id !== 'sun');

/**
 * The air adds to the Earth's shadow. Together with the solid Earth it blocks light as a ball of this
 * radius would; the same value is used for eclipse predictions.
 */
const EARTH_SHADOW_RADIUS_KM = 6459;
const ATMOSPHERE_HEIGHT = 0.03;

/** Fewer triangles for bodies that cover few pixels. */
const COARSE = new SphereGeometry(1, 48, 24), MEDIUM = new SphereGeometry(1, 128, 64), FINE = new SphereGeometry(1, 360, 180);
export const ballGeometry = (radiusPx: number): SphereGeometry =>
  (radiusPx < 24 ? COARSE : radiusPx < 160 ? MEDIUM : FINE);

/** Close together, the bigger name wins: Earth rather than the Moon. */
const LABEL_BONUS: Partial<Record<BodyId, number>> = { sun: 9, earth: 8, moon: 6 };

/** Balls smaller than this are left to the dots layer. */
const MIN_BALL_PX = 0.6;

type Ball = Mesh<SphereGeometry, ShaderMaterial & { uniforms: PlanetUniforms }>;

export class BodiesLayer implements SceneLayer {
  readonly object = new Group();
  private readonly balls = new Map<LitBody, Ball>();
  private readonly atmosphere: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly rings: Mesh<RingGeometry, ShaderMaterial>;

  constructor(private readonly maps: MapLoader) {
    for (const id of LIT_BODIES) {
      const ball: Ball = new Mesh(MEDIUM, createPlanetMaterial(id, maps));
      ball.renderOrder = RENDER_ORDER.bodies;
      ball.frustumCulled = false;
      this.balls.set(id, ball);
      this.object.add(ball);
    }
    this.atmosphere = createAtmosphere(this.balls.get('earth')!.material.uniforms);
    this.rings = createRings(maps, this.balls.get('saturn')!.material.uniforms);
    this.object.add(this.atmosphere, this.rings);
  }

  /** For all maps of the loader, also those that other layers asked for. */
  get ready(): Promise<void> { return this.maps.ready; }

  update(ctx: FrameContext): void {
    const all = bodiesInView(ctx);
    for (const [id, ball] of this.balls) {
      const body = all[id];
      ball.visible = body.drawn && body.radiusPx >= MIN_BALL_PX;
      if (ball.visible) placeBall(ball, body, ctx);
    }
    const earth = this.balls.get('earth')!, moon = this.balls.get('moon')!, saturn = this.balls.get('saturn')!;
    if (earth.visible) setOccluder(earth, 'earth', 'moon', ctx.timeMs);
    if (moon.visible) updateMoon(moon.material.uniforms, ctx.timeMs);

    this.atmosphere.visible = earth.visible && all.earth.radiusPx > 3;
    if (this.atmosphere.visible) {
      copyPlacement(earth, this.atmosphere, 1 + ATMOSPHERE_HEIGHT);
      this.atmosphere.geometry = earth.geometry;
      const squash = new Vector3(1, 1 - FLATTENING.earth, 1).multiplyScalar(all.earth.drawnRadiusKm);
      const eye = rotate(conjugate(bodyOrientation('earth', ctx.timeMs)), scale(all.earth.offsetKm, -1));
      this.atmosphere.material.uniforms.eye.value.set(...eye).divide(squash);
      this.atmosphere.material.uniforms.turn.value.makeRotationFromQuaternion(earth.quaternion);
    }

    this.rings.visible = saturn.visible;
    if (this.rings.visible) {
      const pole = rotate(bodyOrientation('saturn', ctx.timeMs), [0, 1, 0]);
      saturn.material.uniforms.pole.value.set(...pole);
      this.rings.position.copy(saturn.position);
      this.rings.quaternion.copy(saturn.quaternion);
      this.rings.scale.setScalar(all.saturn.scale);
      const uniforms = this.rings.material.uniforms;
      uniforms.pole.value.set(...pole);
      // Seen from the dark side only the light that filters through is left.
      const sunSide = -dot(bodyPosition('saturn', ctx.timeMs), pole), eyeSide = -dot(all.saturn.offsetKm, pole);
      uniforms.sameSide.value = sunSide * eyeSide > 0 ? 1 : 0;
    }
  }

  labels(ctx: FrameContext): Label[] {
    if (!ctx.layers.bodyLabels) return [];
    const all = bodiesInView(ctx);
    return Object.values(all).filter((body) => isLabelled(body, all, ctx)).map((body) => ({
      text: BODIES[body.id].name,
      direction: body.direction,
      color: BODIES[body.id].color,
      priority: 100 + (LABEL_BONUS[body.id] ?? 0),
      sizePx: 13,
      offset: [Math.max(body.radiusPx, 2) + 7, 0],
    }));
  }

  dispose(): void {
    for (const ball of this.balls.values()) ball.material.dispose();
    this.atmosphere.material.dispose();
    this.rings.material.dispose();
    this.rings.geometry.dispose();
  }
}

function isLabelled(body: BodyInView, all: Record<BodyId, BodyInView>, ctx: FrameContext): boolean {
  if (!body.drawn || isBehindAnother(body, all)) return false;
  // A body that fills the picture needs no name tag.
  if (body.radiusPx > 0.42 * Math.min(ctx.width, ctx.height)) return false;
  if (!ctx.surface) return true;
  if (ctx.layers.ground && dot(body.direction, ctx.surface.up) < 0) return false;
  return body.id === 'sun' || body.id === 'moon' || planetVisibility(body.id, ctx).opacity > 0.25;
}

function placeBall(ball: Ball, body: BodyInView, ctx: FrameContext): void {
  const { uniforms } = ball.material, squash = 1 - FLATTENING[body.id];
  const radius = body.drawnRadiusKm;
  ball.geometry = ballGeometry(body.radiusPx);
  ball.position.set(...body.offsetKm);
  ball.quaternion.set(...bodyOrientation(body.id, ctx.timeMs));
  ball.scale.set(radius, radius * squash, radius);
  uniforms.squash.value = squash;
  uniforms.sunKm.value.set(...scale(bodyPosition(body.id, ctx.timeMs), -1));
  // Light is computed on the true-size ball, so the eye moves in proportion.
  uniforms.eyeKm.value.set(...scale(body.offsetKm, -1 / body.scale));
}

/** Sun and shadow-caster as seen from one body, including the aberration that eclipses depend on. */
function setOccluder(ball: Ball, id: 'earth' | 'moon', occluder: 'earth' | 'moon', timeMs: number): void {
  const here = bodyPosition(id, timeMs), { uniforms } = ball.material;
  uniforms.sunKm.value.set(...sub(apparentSunPosition(id, timeMs), here));
  uniforms.occluderKm.value.set(...sub(bodyPosition(occluder, timeMs), here));
  uniforms.occluderRadiusKm.value = occluder === 'earth' ? EARTH_SHADOW_RADIUS_KM : BODIES[occluder].radiusKm;
}

function updateMoon(uniforms: PlanetUniforms, timeMs: number): void {
  const moon = bodyPosition('moon', timeMs), sunKm = apparentSunPosition('moon', timeMs);
  const toEarth = sub(bodyPosition('earth', timeMs), moon), toSun = sub(sunKm, moon);
  uniforms.sunKm.value.set(...toSun);
  uniforms.occluderKm.value.set(...toEarth);
  uniforms.occluderRadiusKm.value = EARTH_SHADOW_RADIUS_KM;
  uniforms.earthDirection.value.set(...normalize(toEarth));
  const elongation = angleBetweenDeg(toEarth, toSun) * DEG;
  uniforms.earthPhase.value = (1 - Math.cos(elongation)) / 2;

  const distance = length(toEarth), sunRadius = BODIES.sun.radiusKm / length(toSun);
  const umbraKm = EARTH_SHADOW_RADIUS_KM - sunRadius * distance;
  const immersed = elongation < 0.1 ? discCoverage(BODIES.moon.radiusKm, umbraKm, Math.sin(elongation) * distance) : 0;
  const adapted = Math.min(1, Math.max(0, (immersed - 0.5) / 0.5));
  uniforms.umbraExposure.value = 0.035 + 0.33 * adapted * adapted * (3 - 2 * adapted);
}

function copyPlacement(from: Mesh, to: Mesh, factor: number): void {
  to.position.copy(from.position);
  to.quaternion.copy(from.quaternion);
  to.scale.copy(from.scale).multiplyScalar(factor);
}

/** The thin blue line around the Earth. Drawn on the far side of a slightly larger ball. */
function createAtmosphere(earth: PlanetUniforms): Mesh<SphereGeometry, ShaderMaterial> {
  const material = new ShaderMaterial({
    uniforms: {
      sunKm: earth.sunKm, sunRadiusKm: earth.sunRadiusKm, radiusKm: earth.radiusKm,
      occluderKm: earth.occluderKm, occluderRadiusKm: earth.occluderRadiusKm,
      /** Camera in the frame of the ball, where the ground is a unit sphere. */
      eye: { value: new Vector3() },
      turn: { value: new Matrix4() },
    },
    vertexShader: /* glsl */`
      ${VERTEX_HEAD}
      uniform vec3 eye;
      varying vec3 vRay;
      void main() {
        vRay = position * ${(1 + ATMOSPHERE_HEIGHT).toFixed(4)} - eye;
        ${VERTEX_PROJECT}
      }`,
    fragmentShader: /* glsl */`
      ${FRAGMENT_HEAD}
      ${SUNLIGHT}
      uniform vec3 eye;
      uniform mat4 turn;
      uniform float radiusKm;
      varying vec3 vRay;
      void main() {
        vec3 ray = normalize(vRay);
        vec3 closest = eye - ray * min(dot(eye, ray), 0.0);
        float height = max(length(closest) - 1.0, 0.0);
        vec3 up = normalize(mat3(turn) * closest);
        float sunHeight = dot(up, normalize(sunKm));
        float light = smoothstep(-0.22, 0.3, sunHeight) * sunlightAt(up * radiusKm).x;
        float air = exp(-height / 0.0065) * smoothstep(${ATMOSPHERE_HEIGHT.toFixed(4)}, 0.018, height);
        vec3 tint = mix(vec3(1.0, 0.45, 0.18), vec3(0.25, 0.55, 1.0), smoothstep(-0.12, 0.16, sunHeight));
        gl_FragColor = vec4(tint * air * light * 0.95, 1.0);
        ${FRAGMENT_TAIL}
      }`,
    side: BackSide, transparent: true, blending: AdditiveBlending, depthWrite: false,
  });
  const mesh = new Mesh<SphereGeometry, ShaderMaterial>(MEDIUM, material);
  mesh.renderOrder = RENDER_ORDER.atmosphereRim;
  mesh.frustumCulled = false;
  return mesh;
}

function createRings(maps: MapLoader, saturn: PlanetUniforms): Mesh<RingGeometry, ShaderMaterial> {
  const ringMap = maps.uniform(TEXTURES.saturnRing, null);
  const ringRadiiKm = { value: new Vector2(SATURN_RING_KM.inner, SATURN_RING_KM.outer) };
  Object.assign(saturn, { ringMap, ringRadiiKm });
  // A ring lies in the XY plane; the equator of a body in XZ.
  const geometry = new RingGeometry(SATURN_RING_KM.inner, SATURN_RING_KM.outer, 256, 1).rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    uniforms: {
      ringMap, ringRadiiKm, pole: { value: new Vector3() }, sameSide: { value: 1 },
      sunKm: saturn.sunKm, radiusKm: saturn.radiusKm, squash: saturn.squash,
    },
    vertexShader: /* glsl */`
      ${VERTEX_HEAD}
      varying vec3 vPointKm;
      void main() {
        vPointKm = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz)) * position;
        ${VERTEX_PROJECT}
      }`,
    fragmentShader: /* glsl */`
      ${FRAGMENT_HEAD}
      uniform sampler2D ringMap;
      uniform vec2 ringRadiiKm;
      uniform vec3 sunKm, pole;
      uniform float radiusKm, squash, sameSide;
      varying vec3 vPointKm;
      /** Stretch along the pole so that the flattened planet becomes a ball. */
      vec3 unsquash(vec3 v) { return v + pole * dot(v, pole) * (1.0 / squash - 1.0); }
      void main() {
        float u = (length(vPointKm) - ringRadiiKm.x) / (ringRadiiKm.y - ringRadiiKm.x);
        vec4 ring = texture2D(ringMap, vec2(clamp(u, 0.0, 1.0), 0.5));
        vec3 point = unsquash(vPointKm), ray = normalize(unsquash(sunKm - vPointKm));
        float along = -dot(point, ray);
        float miss = length(point + ray * along) - radiusKm;
        float shadow = along > 0.0 ? smoothstep(-250.0, 250.0, miss) : 1.0;
        float light = mix(0.35 * (1.0 - 0.6 * ring.a), 1.15, sameSide) * shadow;
        gl_FragColor = vec4(ring.rgb * light, ring.a);
        ${FRAGMENT_TAIL}
      }`,
    side: DoubleSide, transparent: true,
  });
  const mesh = new Mesh<RingGeometry, ShaderMaterial>(geometry, material);
  mesh.renderOrder = RENDER_ORDER.atmosphereRim;
  mesh.frustumCulled = false;
  return mesh;
}
