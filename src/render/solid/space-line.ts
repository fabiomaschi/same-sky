/** Smooth lines of constant width on screen that disappear behind bodies. */
import {
  BufferAttribute, Color, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh,
  ShaderMaterial, Vector2,
} from 'three';
import type { Vec3 } from '../../core/types';
import type { FrameContext } from '../layer';
import { RENDER_ORDER } from '../order';
import { FRAGMENT_HEAD, VERTEX_HEAD } from './glsl';

/** Per segment: start x y z opacity, end x y z opacity. */
const STRIDE = 8;

/** WebGL lines are one hard pixel wide, so every segment is a thin rectangle turned to the screen. */
export class SpaceLine {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly data: InstancedInterleavedBuffer;

  constructor(readonly pointCount: number, color: string, private readonly widthPx: number) {
    this.data = new InstancedInterleavedBuffer(new Float32Array((pointCount - 1) * STRIDE), STRIDE);
    const geometry = new InstancedBufferGeometry();
    // x: start or end of the segment, y: side.
    geometry.setAttribute('corner', new BufferAttribute(new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]), 2));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('start', new InterleavedBufferAttribute(this.data, 4, 0));
    geometry.setAttribute('end', new InterleavedBufferAttribute(this.data, 4, 4));
    geometry.instanceCount = pointCount - 1;
    this.mesh = new Mesh(geometry, new ShaderMaterial({
      uniforms: {
        color: { value: new Color(color).convertLinearToSRGB() },
        opacity: { value: 1 },
        resolution: { value: new Vector2() },
        halfWidth: { value: 1 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
    }));
    this.mesh.renderOrder = RENDER_ORDER.overlaysInSpace;
    this.mesh.frustumCulled = false;
  }

  /** `point` returns a position in the frame of the mesh; `opacity` runs along the line. */
  setPoints(point: (i: number) => Vec3, opacity: (i: number) => number = () => 1): void {
    const array = this.data.array as Float32Array;
    for (let i = 0; i < this.pointCount; i++) {
      const p = point(i), a = opacity(i);
      if (i < this.pointCount - 1) array.set([p[0], p[1], p[2], a], i * STRIDE);
      if (i > 0) array.set([p[0], p[1], p[2], a], (i - 1) * STRIDE + 4);
    }
    this.data.needsUpdate = true;
  }

  /** Call for every pane. */
  update(ctx: FrameContext, opacity: number): void {
    this.mesh.visible = opacity > 0.004;
    const { uniforms } = this.mesh.material;
    uniforms.opacity.value = opacity;
    uniforms.resolution.value.set(ctx.width, ctx.height).multiplyScalar(ctx.pixelRatio);
    uniforms.halfWidth.value = this.widthPx * ctx.pixelRatio / 2;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const VERTEX = /* glsl */`
${VERTEX_HEAD}
attribute vec2 corner;
attribute vec4 start, end;
uniform vec2 resolution;
uniform float halfWidth;
varying float vAcross, vOpacity;

void main() {
  vec4 a = modelViewMatrix * vec4(start.xyz, 1.0), b = modelViewMatrix * vec4(end.xyz, 1.0);
  float opacityA = start.w, opacityB = end.w;
  // Cut off what lies behind the camera, where a projection makes no sense.
  float near = -1e-4 * max(length(a.xyz), length(b.xyz));
  if (a.z > near && b.z > near) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (a.z > near) { float t = (near - b.z) / (a.z - b.z); a = mix(b, a, t); opacityA = mix(opacityB, opacityA, t); }
  if (b.z > near) { float t = (near - a.z) / (b.z - a.z); b = mix(a, b, t); opacityB = mix(opacityA, opacityB, t); }
  vec4 pa = projectionMatrix * a, pb = projectionMatrix * b;
  vec2 along = (pb.xy / pb.w - pa.xy / pa.w) * resolution;
  along = length(along) > 1e-4 ? normalize(along) : vec2(1.0, 0.0);
  float reach = halfWidth + 1.0;
  gl_Position = corner.x < 0.5 ? pa : pb;
  gl_Position.xy += corner.y * reach * vec2(-along.y, along.x) * 2.0 / resolution * gl_Position.w;
  vAcross = corner.y * reach;
  vOpacity = corner.x < 0.5 ? opacityA : opacityB;
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */`
${FRAGMENT_HEAD}
uniform vec3 color;
uniform float opacity, halfWidth;
varying float vAcross, vOpacity;
void main() {
  #include <logdepthbuf_fragment>
  gl_FragColor = vec4(color, opacity * vOpacity * clamp(halfWidth + 0.5 - abs(vAcross), 0.0, 1.0));
}`;
