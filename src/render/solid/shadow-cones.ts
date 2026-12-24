/** The shadows of the Earth and the Moon in space: full shadow (umbra) and half-shadow (penumbra). */
import { AdditiveBlending, Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { BODIES, bodyPosition } from '../../astro';
import { length, normalize, sub } from '../../core/vec';
import { apparentSunPosition } from '../apparent';
import type { FrameContext, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, VERTEX_HEAD } from './glsl';
import { bodiesInView } from './in-view';
import { honestOpacity, shadowGapKm, shadowWidening, type Caster, type ShadowPart } from './shadow-geometry';

/** `atEnd`: share of the opacity left at the far end. */
interface ConeLook { color: string; opacity: number; atEnd: number }

const LOOK: Record<ShadowPart, ConeLook> = {
  // The very tip of the Moon's full shadow is what brushes the Earth, so it must stay visible.
  umbra: { color: '#ff8a4a', opacity: 0.34, atEnd: 0.5 },
  penumbra: { color: '#7fa0ff', opacity: 0.11, atEnd: 0 },
};

export class ShadowConesLayer implements SceneLayer {
  readonly object = new Group();
  private readonly cones: { caster: Caster; part: ShadowPart; mesh: Mesh<PlaneGeometry, ShaderMaterial> }[] = [];
  /** x: 0..1 along the axis, y: 0..1 around it. */
  private readonly geometry = new PlaneGeometry(1, 1, 48, 96).translate(0.5, 0.5, 0);

  constructor() {
    for (const caster of ['earth', 'moon'] as const) {
      for (const part of ['penumbra', 'umbra'] as const) {
        const mesh = new Mesh(this.geometry, coneMaterial(LOOK[part]));
        mesh.renderOrder = RENDER_ORDER.overlaysInSpace;
        mesh.frustumCulled = false;
        this.cones.push({ caster, part, mesh });
        this.object.add(mesh);
      }
    }
  }

  update(ctx: FrameContext): void {
    this.object.visible = ctx.layers.shadowCones && !ctx.surface && ctx.pane.view.kind !== 'galaxy';
    if (!this.object.visible) return;
    const all = bodiesInView(ctx);
    for (const { caster, part, mesh } of this.cones) {
      const fromSun = sub(bodyPosition(caster, ctx.timeMs), apparentSunPosition(caster, ctx.timeMs));
      const sunDistance = length(fromSun), axis = normalize(fromSun);
      const receiver = all[caster === 'earth' ? 'moon' : 'earth'];
      const gap = (radiusKm: number): number =>
        shadowGapKm(caster, part, axis, sunDistance, sub(receiver.offsetKm, all[caster].offsetKm), radiusKm);
      const visibility = honestOpacity(gap(BODIES[receiver.id].radiusKm), gap(receiver.drawnRadiusKm));
      mesh.visible = visibility > 0.01;

      // Shadows keep their true size when bodies are enlarged: thickness decides whether they hit.
      const { uniforms } = mesh.material;
      const umbraLength = -BODIES[caster].radiusKm / shadowWidening(caster, 'umbra', sunDistance);
      mesh.position.set(...all[caster].offsetKm);
      uniforms.axis.value.set(...axis);
      uniforms.lengthKm.value = part === 'umbra' ? umbraLength : umbraLength * 1.15;
      uniforms.startKm.value = BODIES[caster].radiusKm;
      uniforms.widening.value = shadowWidening(caster, part, sunDistance);
      uniforms.opacity.value = LOOK[part].opacity * visibility;
    }
  }

  dispose(): void {
    this.geometry.dispose();
    for (const { mesh } of this.cones) mesh.material.dispose();
  }
}

const coneMaterial = ({ color, opacity, atEnd }: ConeLook): ShaderMaterial => new ShaderMaterial({
  uniforms: {
    color: { value: new Color(color).convertLinearToSRGB() },
    opacity: { value: opacity },
    atEnd: { value: atEnd },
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
    uniform float opacity, atEnd;
    varying float vAlong;
    varying vec3 vNormalView, vPointView;
    void main() {
      #include <logdepthbuf_fragment>
      // Denser towards the outline, like a thin shell of mist.
      float grazing = 1.0 - abs(dot(normalize(vNormalView), normalize(vPointView)));
      float mist = 0.35 + 0.65 * grazing * grazing;
      gl_FragColor = vec4(color, opacity * mist * mix(atEnd, 1.0, smoothstep(1.0, 0.25, vAlong)));
    }`,
  side: DoubleSide, transparent: true, blending: AdditiveBlending, depthWrite: false,
});
