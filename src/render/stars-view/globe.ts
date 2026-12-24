/** The middle of the stars view: a symbolic Earth, somebody standing on it, and the way up from there. */
import { CapsuleGeometry, Group, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { bodyOrientation } from '../../astro';
import type { Vec3 } from '../../core/types';
import { add, normalize, scale, sub } from '../../core/vec';
import { TEXTURES } from '../../data';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, FRAGMENT_TAIL, VERTEX_HEAD, VERTEX_PROJECT } from '../solid/glsl';
import { SpaceLine } from '../solid/space-line';
import type { MapLoader } from '../solid/textures';
import { S } from '../strings';
import { directionTo, stageOf, type Stage } from './stage';

/** In radii of the globe. */
const PERSON = 0.62, ARROW_FROM = 1.8, ARROW_TO = 4.2, HEAD = 0.42;
const AXIS_POINTS = 2;

export class GlobeLayer implements SceneLayer {
  readonly object = new Group();
  private readonly globe: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly person = new Group();
  private readonly arrow = new SpaceLine(5, '#ffffff', 2.4);
  private readonly axis = new SpaceLine(AXIS_POINTS, '#8fdcf7', 1.4);
  private readonly equator = new SpaceLine(121, '#5ec8f0', 1.6);
  private readonly ecliptic = new SpaceLine(121, '#f2c14e', 1.6);

  constructor(maps: MapLoader) {
    this.globe = new Mesh(new SphereGeometry(1, 64, 32), new ShaderMaterial({
      uniforms: { map: maps.uniform(TEXTURES.earthDay, '#3b6fb5'), uSun: { value: new Vector3(1, 0, 0) } },
      vertexShader: `${VERTEX_HEAD}
        varying vec2 vMapUv;
        varying vec3 vNormalView, vPointView;
        void main() {
          vMapUv = uv;
          vNormalView = mat3(modelViewMatrix) * normal;
          vPointView = (modelViewMatrix * vec4(position, 1.0)).xyz;
          ${VERTEX_PROJECT}
        }`,
      // A sign for "the Earth", so mostly lit from the eye, but its night side is dark enough to be told apart.
      fragmentShader: `${FRAGMENT_HEAD}
        uniform sampler2D map;
        uniform vec3 uSun;
        varying vec2 vMapUv;
        varying vec3 vNormalView, vPointView;
        void main() {
          float lit = mix(0.22, 1.0, smoothstep(-0.12, 0.12, dot(normalize(vNormalView), normalize(mat3(viewMatrix) * uSun))));
          float facing = max(dot(normalize(vNormalView), -normalize(vPointView)), 0.0);
          vec3 color = texture2D(map, vMapUv).rgb * 1.5 + vec3(0.01, 0.025, 0.05);
          gl_FragColor = vec4(color * lit * (0.25 + 0.75 * facing) + vec3(0.10, 0.25, 0.55) * pow(1.0 - facing, 3.0), 1.0);
          ${FRAGMENT_TAIL}
        }`,
    }));
    const body = plain('#ff5d73');
    const legs = new Mesh(new CapsuleGeometry(0.16, 0.42, 6, 16).translate(0, 0.37, 0), body);
    const head = new Mesh(new SphereGeometry(0.17, 20, 14).translate(0, 0.92, 0), body);
    this.person.add(legs, head);
    this.object.add(this.globe, this.person, this.arrow.mesh, this.axis.mesh, this.equator.mesh, this.ecliptic.mesh);
    this.object.traverse((o) => { o.frustumCulled = false; });
    for (const mesh of [this.globe, legs, head]) mesh.renderOrder = RENDER_ORDER.bodies;
  }

  update(ctx: FrameContext): void {
    const stage = stageOf(ctx);
    this.object.visible = stage !== null;
    if (!stage) return;
    const { globe, up } = stage;
    this.object.position.set(...stage.earth);
    this.globe.visible = this.person.visible = globe / stage.perPx > 1;
    this.globe.quaternion.set(...bodyOrientation('earth', ctx.timeMs));
    this.globe.material.uniforms.uSun.value.set(...stage.sun);
    this.globe.scale.setScalar(Math.max(globe, 1e-6));
    this.person.position.set(...scale(up, 0.98 * globe));
    this.person.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...up));
    this.person.scale.setScalar(Math.max(PERSON * globe, 1e-6));

    const tip = scale(up, ARROW_TO * globe), side = arrowSide(stage);
    const barb = (s: 1 | -1): Vec3 => add(tip, scale(add(scale(up, -1), scale(side, 0.55 * s)), HEAD * globe));
    const points = [scale(up, ARROW_FROM * globe), tip, barb(1), tip, barb(-1)];
    this.arrow.setPoints((i) => points[i]);
    this.arrow.update(ctx, this.globe.visible ? 0.95 : 0);

    const reach = poleReach(stage);
    this.axis.setPoints((i) => scale(stage.pole, i === 0 ? -reach : reach));
    this.axis.update(ctx, 0.75 * (1 - stage.galaxy));

    // Circles of the sky belong on the ball. In open space there is nothing to draw them on.
    const onBall = 1 - stage.spread;
    this.equator.setPoints(circle(stage.pole, stage.plane));
    this.equator.update(ctx, ctx.layers.equatorialGrid ? 0.8 * onBall : 0);
    this.ecliptic.setPoints(circle([0, 1, 0], stage.plane));
    this.ecliptic.update(ctx, ctx.layers.ecliptic ? 0.8 * onBall : 0);
  }

  labels(ctx: FrameContext): Label[] {
    const stage = stageOf(ctx);
    if (!stage) return [];
    const labels: Label[] = [];
    const say = (text: string, point: Vec3, look: Omit<Label, 'text' | 'direction'>): void => {
      labels.push({ text, direction: directionTo(stage, point), ...look });
    };
    const globePx = stage.globe / stage.perPx;
    if (globePx > 5) {
      say(S.upIn(stage.view.placeName), scale(stage.up, ARROW_TO * stage.globe), { color: '#ffffff', priority: 105, sizePx: 13, offset: [10, -4] });
      say(S.symbolicEarth, [0, 0, 0], { color: '#9ec5ff', priority: 95, sizePx: 11, offset: [globePx + 8, 8] });
    }
    if (stage.galaxy < 0.5) {
      const reach = 1.03 * poleReach(stage);
      say(S.axisNorth, scale(stage.pole, reach), { color: '#8fdcf7', priority: 72, sizePx: 11, align: 'center' });
      say(S.axisSouth, scale(stage.pole, -reach), { color: '#8fdcf7', priority: 72, sizePx: 11, align: 'center' });
    }
    return labels;
  }

  dispose(): void {
    this.object.traverse((o) => {
      if (o instanceof Mesh) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); }
    });
  }
}

const poleReach = (stage: Stage): number => stage.plane * (1.12 - 0.42 * stage.spread);

/** Across the arrow and across the line of sight, so that its head is always seen flat. */
function arrowSide(stage: Stage): Vec3 {
  const toEye = normalize(sub(scale(stage.earth, -1), scale(stage.up, ARROW_TO * stage.globe)));
  const side = new Vector3(...stage.up).cross(new Vector3(...toEye));
  return side.lengthSq() < 1e-6 ? stage.east : normalize([side.x, side.y, side.z]);
}

function circle(pole: Vec3, radius: number): (i: number) => Vec3 {
  const p = new Vector3(...pole), x = new Vector3(1, 0, 0).cross(p).normalize(), y = p.clone().cross(x);
  return (i) => {
    const turn = 2 * Math.PI * i / 120, a = radius * Math.cos(turn), b = radius * Math.sin(turn);
    return [x.x * a + y.x * b, x.y * a + y.y * b, x.z * a + y.z * b];
  };
}

/** Flat colour with a little shape, lit from the eye. */
const plain = (color: string): ShaderMaterial => new ShaderMaterial({
  vertexShader: `${VERTEX_HEAD} varying vec3 vNormalView; void main() { vNormalView = mat3(modelViewMatrix) * normal; ${VERTEX_PROJECT} }`,
  fragmentShader: `${FRAGMENT_HEAD} varying vec3 vNormalView; uniform vec3 color;
    void main() {
      #include <logdepthbuf_fragment>
      gl_FragColor = vec4(color * (0.55 + 0.45 * max(normalize(vNormalView).z, 0.0)), 1.0);
    }`,
  uniforms: { color: { value: new Vector3(...hexToRgb(color)) } },
});
const hexToRgb = (hex: string): Vec3 => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Vec3;
