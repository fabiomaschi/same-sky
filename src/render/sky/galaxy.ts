import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, Group, Matrix3, OneFactor, OneMinusSrcAlphaFactor,
  Points, Vector3, type ShaderMaterial,
} from 'three';
import { DEG, LY_KM, add, dot, length, normalize, rotate, scale, sub } from '../../core/vec';
import type { Vec3 } from '../../core/types';
import { GALACTIC_CENTRE_KM, GALAXY_ORIENTATION } from '../galaxy-frame';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { ARMS, armPoint, buildGalaxy, ORION_SPUR, SUN_RADIUS, type Particles } from './galaxy-model';
import { cameraDirection } from './labels';
import { setAxes, SkyLines } from './lines';
import { disposeAll, ORDER, place, skyMaterial } from './material';
import { skyConditions } from './conditions';

const KLY_KM = 1000 * LY_KM;
const toWorld = (v: Vec3): Vec3 => rotate(GALAXY_ORIENTATION, v);
const MODEL_NOTE = 'Artist-style model, not a photo: nobody has seen our galaxy from outside';
const SUN: Vec3 = [SUN_RADIUS, 0, 0];
const RING_POINTS = 33;

/** The Milky Way from outside, with a "you are here". Built when first needed: most visits never do. */
export class GalaxyLayer implements SceneLayer {
  readonly object = new Group();
  private readonly axes = setAxes(new Matrix3(), toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1]));
  private cloud: Points<BufferGeometry, ShaderMaterial> | null = null;
  private marker = new SkyLines([Array.from({ length: RING_POINTS }, () => SUN)], { color: '#ffd76a', widthPx: 1.8, renderOrder: ORDER.horizonLine, front: true });

  constructor() { this.object.add(this.marker.mesh); }

  update(ctx: FrameContext): void {
    this.object.visible = ctx.pane.view.kind === 'galaxy';
    if (!this.object.visible) return;
    if (!this.cloud) {
      this.cloud = place(new Points(particleGeometry(buildGalaxy()), particleMaterial(this.axes)), ORDER.milkyWay);
      this.object.add(this.cloud);
    }
    const offset = scale(sub(GALACTIC_CENTRE_KM, ctx.cameraKm), 1 / KLY_KM);
    const u = this.cloud.material.uniforms;
    (u.uCentre.value as Vector3).set(...offset);
    u.uPixelRatio.value = ctx.pixelRatio;
    u.uPixelsPerUnit.value = (ctx.height * ctx.pixelRatio) / (2 * Math.tan((ctx.camera.fov / 2) * DEG));
    // From afar more stars share a pixel, so each one has to give less light.
    u.uPointLight.value = Math.min(1.6, Math.max(0.35, 110 / length(offset)));

    // Seen from the side, the same light comes from a much smaller patch of the picture.
    const height = Math.abs(dot(normalize(offset), toWorld([0, 1, 0])));
    u.uGlow.value = 0.3 + 0.7 * Math.min(1, 1.8 * height);

    this.marker.setLines([ring(fromCamera(ctx, SUN), ctx)]);
    this.marker.update(ctx, skyConditions(ctx), 0.95);
  }

  labels(ctx: FrameContext): Label[] {
    if (!this.object.visible) return [];
    const forward = cameraDirection(ctx);
    const label = (text: string, at: Vec3, color: string, priority: number, sizePx: number, place: Pick<Label, 'offset' | 'align'>): Label =>
      ({ text, direction: normalize(fromCamera(ctx, at)), color, priority, sizePx, ...place });
    const labels: Label[] = [
      label('You are here (the Sun)', SUN, '#ffe08a', 100, 14, { offset: [14, 0] }),
      label('Sagittarius A* (central black hole)', [0, 0, 0], '#ffd9b0', 90, 12, { offset: [10, 0] }),
      ...ARMS.map((a) => label(a.name, armPoint(a, a.labelAngle), '#b9ccf5', 70, 12, { align: 'center' })),
      label(ORION_SPUR.name, armPoint(ORION_SPUR, ORION_SPUR.labelAngle), '#cfdcff', 60, 11, { align: 'center' }),
      {
        text: MODEL_NOTE,
        direction: nearBottom(ctx), color: '#8e9bb8', priority: 120, sizePx: 11, align: 'center',
      },
    ];
    return labels.filter((l) => dot(l.direction, forward) > 0);
  }

  dispose(): void { disposeAll(this.object); }
}

/** Vector from the camera to a point of the model, world axes, thousands of light years. */
const fromCamera = (ctx: FrameContext, p: Vec3): Vec3 =>
  add(scale(sub(GALACTIC_CENTRE_KM, ctx.cameraKm), 1 / KLY_KM), toWorld(p));

const cameraAxis = (ctx: FrameContext, axis: Vec3): Vec3 => {
  const v = new Vector3(...axis).applyQuaternion(ctx.camera.quaternion);
  return [v.x, v.y, v.z];
};

/** A circle around a point, always 9 pixels in radius. */
function ring(at: Vec3, ctx: FrameContext): Vec3[] {
  const right = cameraAxis(ctx, [1, 0, 0]), up = cameraAxis(ctx, [0, 1, 0]);
  const direction = normalize(at);
  const radius = (9 / ctx.height) * 2 * Math.tan((ctx.camera.fov / 2) * DEG);
  return Array.from({ length: RING_POINTS }, (_, i) => {
    const t = (i / (RING_POINTS - 1)) * 2 * Math.PI;
    return add(direction, add(scale(right, radius * Math.cos(t)), scale(up, radius * Math.sin(t))));
  });
}

const nearBottom = (ctx: FrameContext): Vec3 =>
  normalize(add(cameraDirection(ctx), scale(cameraAxis(ctx, [0, 1, 0]), -0.68 * Math.tan((ctx.camera.fov / 2) * DEG))));

function particleGeometry(particles: Particles): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(particles.positions, 3));
  geometry.setAttribute('tint', new BufferAttribute(particles.colors, 4));
  geometry.setAttribute('size', new BufferAttribute(particles.sizes, 1));
  return geometry;
}

function particleMaterial(axes: Matrix3): ShaderMaterial {
  const material = skyMaterial({
    blend: 'add',
    front: true,
    uniforms: {
      uAxes: { value: axes }, uCentre: { value: new Vector3() }, uPixelRatio: { value: 1 },
      uPixelsPerUnit: { value: 1 }, uPointLight: { value: 1 }, uGlow: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 tint;
      attribute float size;
      uniform mat3 uAxes;
      uniform vec3 uCentre;
      uniform float uPixelRatio, uPixelsPerUnit, uPointLight, uGlow;
      varying vec4 vTint;
      varying float vSoft;
      void main() {
        vec3 v = mat3(viewMatrix) * (uCentre + uAxes * position);
        gl_Position = projectionMatrix * vec4(v, 1.0);
        gl_Position.z = gl_Position.w * 0.999999;
        vTint = vec4(tint.rgb * uGlow, tint.a);
        vSoft = size > 0.0 ? 1.0 : 0.0;
        if (size > 0.0) {
          float pixels = size * uPixelsPerUnit / max(-v.z, 0.01);
          // Flying through a cloud must not fill the screen with one huge sprite.
          vTint *= smoothstep(1400.0, 500.0, pixels);
          gl_PointSize = min(pixels, 1400.0);
        } else {
          vTint.rgb *= uPointLight;
          gl_PointSize = 1.6 * uPixelRatio;
        }
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vTint;
      varying float vSoft;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float shape = vSoft > 0.5 ? exp(-4.5 * d * d) * smoothstep(1.0, 0.6, d) : smoothstep(1.0, 0.2, d);
        gl_FragColor = vTint * shape;
      }`,
  });
  // Premultiplied: light adds up, and dust also hides part of what was painted before it.
  material.blending = CustomBlending;
  material.blendEquation = AddEquation;
  material.blendSrc = OneFactor;
  material.blendDst = OneMinusSrcAlphaFactor;
  return material;
}
