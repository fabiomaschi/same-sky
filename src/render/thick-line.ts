/**
 * WebGL draws lines one pixel wide and jagged. Here every segment is a small rectangle, turned to
 * face the screen, with soft edges. Shared by the lines in the sky and the lines in space.
 */
import { BufferAttribute, InstancedBufferGeometry, Vector2, type IUniform } from 'three';
import type { FrameContext } from './layer';

/** One rectangle, to be instanced once per segment. x: 0 = start, 1 = end of the segment; y: side, -1 or 1. */
export function segmentGeometry(): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('corner', new BufferAttribute(new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

/** Device pixels. */
export interface ThickLineUniforms {
  [name: string]: IUniform;
  uResolution: IUniform<Vector2>;
  uHalfWidth: IUniform<number>;
}
export const thickLineUniforms = (): ThickLineUniforms =>
  ({ uResolution: { value: new Vector2() }, uHalfWidth: { value: 1 } });

/** Call for every pane. */
export function setThickLineUniforms(uniforms: Record<string, IUniform>, ctx: FrameContext, widthPx: number): void {
  uniforms.uHalfWidth.value = widthPx * ctx.pixelRatio / 2;
  uniforms.uResolution.value.set(ctx.width, ctx.height).multiplyScalar(ctx.pixelRatio);
}

export const THICK_LINE_VERTEX = /* glsl */`
attribute vec2 corner;
uniform vec2 uResolution;
uniform float uHalfWidth;
varying float vAcross;

/**
 * Cuts off what lies behind the camera, where a projection makes no sense. Points are in view space.
 * cut.x: how far a moved towards b, cut.y: how far b moved towards a. False when nothing is left.
 */
bool clipSegment(inout vec3 a, inout vec3 b, out vec2 cut) {
  float near = -1e-4 * max(length(a), length(b));
  cut = vec2(0.0);
  if (a.z > near && b.z > near) return false;
  if (a.z > near) { cut.x = (a.z - near) / (a.z - b.z); a = mix(a, b, cut.x); }
  if (b.z > near) { cut.y = (b.z - near) / (b.z - a.z); b = mix(b, a, cut.y); }
  return true;
}

/** Clip-space position of this corner of the rectangle around the segment a-b. */
vec4 widenSegment(vec3 a, vec3 b) {
  vec4 pa = projectionMatrix * vec4(a, 1.0), pb = projectionMatrix * vec4(b, 1.0);
  vec2 along = (pb.xy / pb.w - pa.xy / pa.w) * uResolution;
  along = length(along) > 1e-4 ? normalize(along) : vec2(1.0, 0.0);
  vAcross = corner.y * (uHalfWidth + 1.0);
  vec4 p = corner.x < 0.5 ? pa : pb;
  p.xy += vAcross * vec2(-along.y, along.x) * 2.0 / uResolution * p.w;
  return p;
}
const vec4 OUTSIDE = vec4(2.0, 2.0, 2.0, 1.0);
`;

export const THICK_LINE_FRAGMENT = /* glsl */`
uniform float uHalfWidth;
varying float vAcross;
float lineCoverage() { return clamp(uHalfWidth + 0.5 - abs(vAcross), 0.0, 1.0); }
`;
