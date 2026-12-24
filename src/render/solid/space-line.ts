/** Smooth lines of constant width on screen that disappear behind bodies. */
import {
  Color, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial, type InstancedBufferGeometry,
} from 'three';
import type { Vec3 } from '../../core/types';
import type { FrameContext } from '../layer';
import { RENDER_ORDER } from '../order';
import {
  segmentGeometry, setThickLineUniforms, THICK_LINE_FRAGMENT, THICK_LINE_VERTEX, thickLineUniforms,
} from '../thick-line';
import { FRAGMENT_HEAD, VERTEX_HEAD } from './glsl';

/** Per segment: start x y z opacity, end x y z opacity. */
const STRIDE = 8;

export class SpaceLine {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly data: InstancedInterleavedBuffer;

  constructor(readonly pointCount: number, color: string, private readonly widthPx: number) {
    this.data = new InstancedInterleavedBuffer(new Float32Array((pointCount - 1) * STRIDE), STRIDE);
    const geometry = segmentGeometry();
    geometry.setAttribute('start', new InterleavedBufferAttribute(this.data, 4, 0));
    geometry.setAttribute('end', new InterleavedBufferAttribute(this.data, 4, 4));
    geometry.instanceCount = pointCount - 1;
    this.mesh = new Mesh(geometry, new ShaderMaterial({
      uniforms: {
        color: { value: new Color(color).convertLinearToSRGB() },
        opacity: { value: 1 },
        ...thickLineUniforms(),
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
    setThickLineUniforms(uniforms, ctx, this.widthPx);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const VERTEX = /* glsl */`
${VERTEX_HEAD}
${THICK_LINE_VERTEX}
attribute vec4 start, end;
varying float vOpacity;
void main() {
  vec3 a = (modelViewMatrix * vec4(start.xyz, 1.0)).xyz, b = (modelViewMatrix * vec4(end.xyz, 1.0)).xyz;
  vec2 cut;
  if (!clipSegment(a, b, cut)) { gl_Position = OUTSIDE; return; }
  gl_Position = widenSegment(a, b);
  vOpacity = corner.x < 0.5 ? mix(start.w, end.w, cut.x) : mix(end.w, start.w, cut.y);
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */`
${FRAGMENT_HEAD}
${THICK_LINE_FRAGMENT}
uniform vec3 color;
uniform float opacity;
varying float vOpacity;
void main() {
  #include <logdepthbuf_fragment>
  gl_FragColor = vec4(color, opacity * vOpacity * lineCoverage());
}`;
