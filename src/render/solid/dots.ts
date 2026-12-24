/**
 * Planets too far away to show a disc. In space every one stays findable as a coloured dot; from the
 * ground they shine with their real brightness among the stars.
 */
import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Points, ShaderMaterial, type BufferAttribute,
} from 'three';
import { BODIES } from '../../astro';
import { BODY_IDS, type BodyId } from '../../core/types';
import { isBeyondSolarSystem } from '../camera';
import type { FrameContext, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, VERTEX_HEAD, VERTEX_PROJECT } from './glsl';
import { bodiesInView, type BodyInView } from './in-view';
import { planetVisibility, type PointImage } from './planet-light';
import { smoothstep } from './smoothstep';

const DOTTED = BODY_IDS.filter((id) => id !== 'sun');
const SPACE_DOT: PointImage = { radius: 1.9, opacity: 1 };

export class DotsLayer implements SceneLayer {
  readonly object: Points<BufferGeometry, ShaderMaterial>;
  private readonly position: BufferAttribute;
  private readonly image: BufferAttribute;

  constructor() {
    const geometry = new BufferGeometry();
    this.position = new Float32BufferAttribute(new Float32Array(DOTTED.length * 3), 3);
    this.image = new Float32BufferAttribute(new Float32Array(DOTTED.length * 2), 2);
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('image', this.image);
    geometry.setAttribute('tint', new Float32BufferAttribute(
      DOTTED.flatMap((id) => new Color(BODIES[id].color).convertLinearToSRGB().lerp(new Color(1, 1, 1), 0.25).toArray()), 3));
    this.object = new Points(geometry, new ShaderMaterial({
      uniforms: { pixelRatio: { value: 1 } },
      vertexShader: /* glsl */`
        ${VERTEX_HEAD}
        uniform float pixelRatio;
        attribute vec2 image;
        attribute vec3 tint;
        varying vec3 vTint;
        varying float vRadius, vOpacity;
        void main() {
          vTint = tint;
          vRadius = image.x * pixelRatio;
          vOpacity = image.y;
          ${VERTEX_PROJECT}
          gl_PointSize = vOpacity > 0.0 ? vRadius * 10.0 + 2.0 : 0.0;
          if (vOpacity <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        ${FRAGMENT_HEAD}
        varying vec3 vTint;
        varying float vRadius, vOpacity;
        void main() {
          #include <logdepthbuf_fragment>
          float x = length(gl_PointCoord - 0.5) * (vRadius * 10.0 + 2.0) / vRadius;
          float core = exp(-pow(x * 0.85, 4.0)), halo = 0.18 * exp(-x * 0.9) * smoothstep(5.0, 1.0, x);
          gl_FragColor = vec4((mix(vTint, vec3(1.0), 0.4 * core) * core + vTint * halo) * vOpacity, 1.0);
        }`,
      transparent: true, blending: AdditiveBlending, depthWrite: false,
    }));
    this.object.renderOrder = RENDER_ORDER.sunGlow;
    this.object.frustumCulled = false;
  }

  update(ctx: FrameContext): void {
    this.object.visible = !isBeyondSolarSystem(ctx.pane.view);
    if (!this.object.visible) return;
    const all = bodiesInView(ctx);
    DOTTED.forEach((id, i) => {
      const { radius, opacity } = dotOf(all[id], all, ctx);
      this.position.setXYZ(i, ...all[id].offsetKm);
      this.image.setXY(i, radius, opacity);
    });
    this.position.needsUpdate = this.image.needsUpdate = true;
    this.object.material.uniforms.pixelRatio.value = ctx.pixelRatio;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}

function dotOf(body: BodyInView, all: Record<BodyId, BodyInView>, ctx: FrameContext): PointImage {
  if (!body.drawn || (ctx.surface && body.id === 'moon')) return { radius: 1, opacity: 0 };
  const image = ctx.surface ? planetVisibility(body.id, ctx) : SPACE_DOT;
  // Dissolve once the ball itself is large enough to see.
  let opacity = image.opacity * (1 - smoothstep(0.7 * image.radius, 1.3 * image.radius, body.radiusPx));
  if (body.id === 'moon') {
    // From far away Earth and Moon merge into one.
    const separation = Math.hypot(...body.direction.map((v, i) => v - all.earth.direction[i]));
    opacity *= smoothstep(4, 9, separation * body.radiusPx / (body.drawnRadiusKm / body.distanceKm));
  }
  return { radius: image.radius, opacity };
}
