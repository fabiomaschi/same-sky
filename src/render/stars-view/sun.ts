/** The Sun on the ball of stars: where it stands, it is day. In open space it is right next to the Earth, so it has no place. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three';
import { BODIES } from '../../astro';
import { scale } from '../../core/vec';
import type { FrameContext, Label, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, VERTEX_HEAD } from '../solid/glsl';
import { directionTo, isBehindPlane, stageOf } from './stage';

/** Radius of the disc on screen. A sign, not a size: true to scale it would be a dot. */
const DISC_PX = 9;

export class SunLayer implements SceneLayer {
  readonly object: Points<BufferGeometry, ShaderMaterial>;

  constructor() {
    const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(3), 3));
    this.object = new Points(geometry, new ShaderMaterial({
      uniforms: { uSize: { value: 1 }, uOpacity: { value: 1 } },
      vertexShader: `${VERTEX_HEAD}
        uniform float uSize;
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = uSize;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `${FRAGMENT_HEAD}
        uniform float uOpacity;
        void main() {
          #include <logdepthbuf_fragment>
          float r = length(gl_PointCoord - 0.5) * 8.0;
          float disc = 1.0 - smoothstep(0.9, 1.1, r), glow = 0.55 * exp(-1.1 * max(r - 0.8, 0.0)) * (1.0 - smoothstep(3.0, 4.0, r));
          gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.25) * glow, vec3(1.0, 0.95, 0.72), disc) * uOpacity, 1.0);
        }`,
      transparent: true, blending: AdditiveBlending, depthWrite: false,
    }));
    this.object.renderOrder = RENDER_ORDER.starCloud + 1;
    this.object.frustumCulled = false;
  }

  update(ctx: FrameContext): void {
    const stage = stageOf(ctx), opacity = stage ? (1 - stage.spread) ** 3 : 0;
    this.object.visible = opacity > 0.01;
    if (!stage || !this.object.visible) return;
    const point = scale(stage.sun, stage.plane);
    this.object.position.set(stage.earth[0] + point[0], stage.earth[1] + point[1], stage.earth[2] + point[2]);
    this.object.material.uniforms.uSize.value = 8 * DISC_PX * ctx.pixelRatio;
    this.object.material.uniforms.uOpacity.value = opacity * (isBehindPlane(stage, point) ? 0.6 : 1);
  }

  labels(ctx: FrameContext): Label[] {
    const stage = stageOf(ctx);
    if (!stage || stage.spread > 0.3) return [];
    return [{
      text: BODIES.sun.name, direction: directionTo(stage, scale(stage.sun, stage.plane)),
      color: '#ffe08a', priority: 104, sizePx: 13, offset: [DISC_PX + 6, 0],
    }];
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
