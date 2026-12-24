/**
 * What the turning Earth does to the horizon: around each celestial pole there is a cap of the sky that the
 * horizon never crosses. On the ball the caps have a circle as border, in space they are cones.
 */
import { AdditiveBlending, Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { STAR_COLORS } from '../../core/palette';
import type { Vec3 } from '../../core/types';
import { add, cross, DEG, dot, normalize, scale, sub } from '../../core/vec';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, VERTEX_HEAD } from '../solid/glsl';
import { SpaceLine } from '../solid/space-line';
import { S } from '../strings';
import { directionTo, stageOf, type Stage } from './stage';

const POINTS = 121;
/** Closer to the equator than this the caps are too small to mention. */
const MIN_LATITUDE = 4;

interface Cap { side: 1 | -1; circle: SpaceLine; cone: Mesh<PlaneGeometry, ShaderMaterial> }

export class CapsLayer implements SceneLayer {
  readonly object = new Group();
  private readonly caps: Cap[];

  constructor() {
    this.caps = ([[1, STAR_COLORS.ever.always], [-1, STAR_COLORS.ever.never]] as const).map(([side, color]) => {
      const cap = { side, circle: new SpaceLine(POINTS, color, 2), cone: coneMesh(color) };
      this.object.add(cap.circle.mesh, cap.cone);
      return cap;
    });
  }

  update(ctx: FrameContext): void {
    const stage = stageOf(ctx);
    this.object.visible = stage !== null && stage.ever > 0.01 && Math.abs(stage.view.latDeg) > 0.1;
    if (!stage || !this.object.visible) return;
    this.object.position.set(...stage.earth);
    const angle = Math.abs(stage.view.latDeg) * DEG;
    for (const { side, circle, cone } of this.caps) {
      const pole = scale(stage.nearPole, side), x = normalize(cross(pole, stage.up)), y = cross(pole, x);
      const reach = capReach(stage);
      circle.setPoints((i) => {
        const turn = 2 * Math.PI * i / (POINTS - 1);
        const across = add(scale(x, Math.cos(turn)), scale(y, Math.sin(turn)));
        return scale(add(scale(pole, Math.cos(angle)), scale(across, Math.sin(angle))), reach);
      });
      circle.update(ctx, stage.ever * (0.9 - 0.45 * stage.spread));
      const { uniforms } = cone.material;
      uniforms.pole.value.set(...pole);
      uniforms.side.value.set(...x);
      uniforms.angle.value = angle;
      uniforms.reach.value = reach;
      uniforms.opacity.value = stage.ever * (0.05 + 0.07 * stage.spread);
    }
  }

  labels(ctx: FrameContext): Label[] {
    const stage = stageOf(ctx);
    if (!stage || stage.ever < 0.9 || Math.abs(stage.view.latDeg) < MIN_LATITUDE || stage.distance > 20_000) return [];
    // Just inside the border, where it is closest to the camera.
    const angle = 0.72 * Math.abs(stage.view.latDeg) * DEG;
    const toEye = scale(stage.earth, -1);
    return this.caps.map(({ side }) => ({
      text: side > 0 ? S.alwaysUp : S.neverUp,
      direction: directionTo(stage, scale(leaning(scale(stage.nearPole, side), toEye, angle), capReach(stage))),
      color: side > 0 ? STAR_COLORS.ever.always : '#b4b9c6', priority: 85, sizePx: 13, align: 'center',
    }));
  }

  dispose(): void {
    for (const { circle, cone } of this.caps) {
      circle.dispose();
      cone.geometry.dispose();
      cone.material.dispose();
    }
  }
}

/** A unit vector at an angle from the pole, on the side of something else. */
function leaning(pole: Vec3, towards: Vec3, angle: number): Vec3 {
  const across = normalize(sub(towards, scale(pole, dot(towards, pole))));
  return add(scale(pole, Math.cos(angle)), scale(across, Math.sin(angle)));
}

const capReach = (stage: Stage): number => stage.plane * (1 - 0.25 * stage.spread);

/** x of the plane runs from the tip to the rim, y once around. */
function coneMesh(color: string): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(1, 1, 1, 96).translate(0.5, 0.5, 0), new ShaderMaterial({
    uniforms: {
      pole: { value: new Vector3() }, side: { value: new Vector3() }, angle: { value: 1 }, reach: { value: 1 },
      opacity: { value: 1 }, color: { value: new Color(color).convertLinearToSRGB() },
    },
    vertexShader: `${VERTEX_HEAD}
      uniform vec3 pole, side;
      uniform float angle, reach;
      varying float along;
      void main() {
        along = position.x;
        float turn = position.y * PI2;
        vec3 across = cos(turn) * side + sin(turn) * cross(pole, side);
        vec3 point = (cos(angle) * pole + sin(angle) * across) * reach * along;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `${FRAGMENT_HEAD}
      uniform vec3 color;
      uniform float opacity;
      varying float along;
      void main() {
        #include <logdepthbuf_fragment>
        gl_FragColor = vec4(color * opacity * (0.35 + 0.65 * along), 1.0);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  mesh.renderOrder = RENDER_ORDER.starStage + 1;
  mesh.frustumCulled = false;
  return mesh;
}
