/** The shadows of the Earth and the Moon in space: full shadow (umbra) and half-shadow (penumbra). */
import { AdditiveBlending, Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { BODIES, bodyPosition } from '../../astro';
import { add, cross, length, normalize, scale, sub } from '../../core/vec';
import { apparentSunPosition } from '../apparent';
import { isBeyondSolarSystem } from '../camera';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { S } from '../strings';
import { FRAGMENT_HEAD, VERTEX_HEAD } from './glsl';
import { bodiesInView, pixelsPerRadian } from './in-view';
import {
  entryKm, honestOpacity, shadowGapKm, shadowWidening, umbraLengthKm, type Caster, type ShadowPart,
} from './shadow-geometry';
import { shadowLabelPlace, shadowWidthPx, type Shadow } from './shadow-label';
import { smoothstep } from './smoothstep';
import { SpaceLine } from './space-line';

interface ConeLook {
  color: string; opacity: number;
  /** Extra opacity right at the outline, for shadows seen from afar. */
  outline: number;
  /** The shadow thins out from this share of its length on, down to `atEnd` of its opacity. */
  fadeFrom: number; atEnd: number;
}

const LOOK: Record<ShadowPart, ConeLook> = {
  // The very tip of the Moon's full shadow is what brushes the Earth, so it must stay visible.
  umbra: { color: '#ff8a4a', opacity: 0.34, outline: 0, fadeFrom: 0.25, atEnd: 0.5 },
  penumbra: { color: '#7fa0ff', opacity: 0.11, outline: 0.3, fadeFrom: 0.65, atEnd: 0 },
};

/** Length of the half-shadow, which has no end of its own, compared with the full shadow. */
const PENUMBRA_LENGTH = 1.3;

/** Seen from afar the full shadow is thinner than a pixel; a line along its axis keeps it visible. */
const CORE_PX = 1.5;
const CORE_POINTS = 65;
const CORE_OPACITY = 0.75;

interface CastShadow { caster: Caster; penumbra: ConeMesh; umbra: ConeMesh; core: SpaceLine }
type ConeMesh = Mesh<PlaneGeometry, ShaderMaterial>;

export class ShadowConesLayer implements SceneLayer {
  readonly object = new Group();
  private readonly shadows: CastShadow[];
  /** x: 0..1 along the axis, y: 0..1 around it. */
  private readonly geometry = new PlaneGeometry(1, 1, 48, 96).translate(0.5, 0.5, 0);

  constructor() {
    this.shadows = (['earth', 'moon'] as const).map((caster) => ({
      caster, penumbra: this.cone('penumbra'), umbra: this.cone('umbra'), core: new SpaceLine(CORE_POINTS, LOOK.umbra.color, CORE_PX),
    }));
    for (const { penumbra, umbra, core } of this.shadows) this.object.add(penumbra, umbra, core.mesh);
  }

  private cone(part: ShadowPart): ConeMesh {
    const mesh = new Mesh(this.geometry, coneMaterial(LOOK[part]));
    mesh.renderOrder = RENDER_ORDER.overlaysInSpace;
    mesh.frustumCulled = false;
    return mesh;
  }

  update(ctx: FrameContext): void {
    this.object.visible = isShown(ctx);
    if (!this.object.visible) return;
    for (const { caster, penumbra, umbra, core } of this.shadows) {
      const shadow = shadowOf(caster, ctx);
      // Shadows keep their true size when bodies are enlarged: thickness decides whether they hit.
      place(penumbra, 'penumbra', shadow, shadow.umbraKm * PENUMBRA_LENGTH);
      place(umbra, 'umbra', shadow, shadow.umbraKm);
      drawCore(core, shadow, ctx);
    }
  }

  labels(ctx: FrameContext): Label[] {
    if (!isShown(ctx) || !ctx.layers.bodyLabels) return [];
    return this.shadows.flatMap(({ caster }) => {
      const shadow = shadowOf(caster, ctx);
      const place = shadow.visibility('umbra') > 0.5 ? shadowLabelPlace(shadow, ctx) : null;
      return place ? [{ text: S.shadowOf[caster], color: '#ffe3d6', priority: 70, sizePx: 12, ...place }] : [];
    });
  }

  dispose(): void {
    this.geometry.dispose();
    for (const { penumbra, umbra, core } of this.shadows) {
      penumbra.material.dispose();
      umbra.material.dispose();
      core.dispose();
    }
  }
}

const isShown = (ctx: FrameContext): boolean =>
  ctx.layers.shadowCones && !ctx.surface && !isBeyondSolarSystem(ctx.pane.view);

function shadowOf(caster: Caster, ctx: FrameContext): Shadow {
  const all = bodiesInView(ctx), receiver = all[caster === 'earth' ? 'moon' : 'earth'];
  const fromSun = sub(bodyPosition(caster, ctx.timeMs), apparentSunPosition(caster, ctx.timeMs));
  const sunKm = length(fromSun), axis = normalize(fromSun);
  const toReceiver = sub(receiver.offsetKm, all[caster].offsetKm);
  const gap = (part: ShadowPart, radiusKm: number): number => shadowGapKm(caster, part, axis, sunKm, toReceiver, radiusKm);
  return {
    caster, axis, sunKm, toReceiver,
    receiverKm: receiver.drawnRadiusKm,
    originKm: all[caster].offsetKm,
    umbraKm: umbraLengthKm(caster, sunKm),
    visibility: (part, extraKm = 0) =>
      honestOpacity(gap(part, BODIES[receiver.id].radiusKm), gap(part, receiver.drawnRadiusKm + extraKm)),
  };
}

function place(mesh: ConeMesh, part: ShadowPart, shadow: Shadow, lengthKm: number): void {
  const visibility = shadow.visibility(part), { uniforms } = mesh.material;
  mesh.visible = visibility > 0.01;
  mesh.position.set(...shadow.originKm);
  uniforms.axis.value.set(...shadow.axis);
  uniforms.lengthKm.value = lengthKm;
  uniforms.startKm.value = BODIES[shadow.caster].radiusKm;
  uniforms.widening.value = shadowWidening(shadow.caster, part, shadow.sunKm);
  uniforms.visibility.value = visibility;
  // From close by, or looking along it, the outline would cover half of the picture.
  const casterRadii = length(cross(shadow.originKm, shadow.axis)) / BODIES[shadow.caster].radiusKm;
  uniforms.outline.value = LOOK[part].outline * smoothstep(6, 40, casterRadii);
}

/** The line ends at the true tip, or where the shadow really lands, and gives way where the cone itself is wide enough. */
function drawCore(core: SpaceLine, shadow: Shadow, ctx: FrameContext): void {
  const { axis, originKm, umbraKm, toReceiver, receiverKm } = shadow;
  // A line has a width on screen that the shadow has not: near a miss it must not seem to touch either.
  const kmPerPx = length(add(originKm, toReceiver)) / pixelsPerRadian(ctx);
  core.update(ctx, CORE_OPACITY * shadow.visibility('umbra', CORE_PX * kmPerPx));
  if (!core.mesh.visible) return;
  core.mesh.position.set(...originKm);
  const endKm = Math.min(umbraKm, entryKm(axis, toReceiver, receiverKm) ?? Infinity);
  const alongKm = (i: number): number => endKm * i / (CORE_POINTS - 1);
  core.setPoints(
    (i) => scale(axis, alongKm(i)),
    (i) => smoothstep(5, 2, shadowWidthPx(shadow, alongKm(i), ctx)),
  );
}

const coneMaterial = ({ color, opacity, outline, fadeFrom, atEnd }: ConeLook): ShaderMaterial => new ShaderMaterial({
  uniforms: {
    color: { value: new Color(color).convertLinearToSRGB() },
    opacity: { value: opacity },
    outline: { value: outline },
    fadeFrom: { value: fadeFrom },
    atEnd: { value: atEnd },
    visibility: { value: 1 },
    /** Unit vector away from the Sun. */
    axis: { value: new Vector3() },
    lengthKm: { value: 1 },
    startKm: { value: 1 },
    /** Radius gained per km. */
    widening: { value: 0 },
  },
  vertexShader: /* glsl */`
    ${VERTEX_HEAD}
    uniform vec3 axis;
    uniform float lengthKm, startKm, widening;
    varying float vAlong;
    varying vec3 vNormalView, vPointView;
    void main() {
      vAlong = position.x;
      vec3 side = normalize(cross(axis, vec3(0.0, 1.0, 0.0))), up = cross(side, axis);
      float angle = position.y * PI2, along = position.x * lengthKm;
      vec3 outward = cos(angle) * side + sin(angle) * up;
      vec3 point = axis * along + outward * max(startKm + widening * along, 0.0);
      vNormalView = normalMatrix * normalize(outward - axis * widening);
      vec4 view = modelViewMatrix * vec4(point, 1.0);
      vPointView = view.xyz;
      gl_Position = projectionMatrix * view;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */`
    ${FRAGMENT_HEAD}
    uniform vec3 color;
    uniform float opacity, outline, fadeFrom, atEnd, visibility;
    varying float vAlong;
    varying vec3 vNormalView, vPointView;
    void main() {
      #include <logdepthbuf_fragment>
      // Denser towards the outline, like a thin shell of mist.
      float grazing = 1.0 - abs(dot(normalize(vNormalView), normalize(vPointView)));
      float mist = opacity * (0.35 + 0.65 * grazing * grazing) + outline * pow(grazing, 6.0);
      gl_FragColor = vec4(color, visibility * mist * mix(atEnd, 1.0, smoothstep(1.0, fadeFrom, vAlong)));
    }`,
  side: DoubleSide, transparent: true, blending: AdditiveBlending, depthWrite: false,
});
