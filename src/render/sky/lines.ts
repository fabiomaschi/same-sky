import { Color, InstancedBufferAttribute, Matrix3, Mesh, Vector3, type InstancedBufferGeometry, type ShaderMaterial } from 'three';
import type { Vec3 } from '../../core/types';
import type { FrameContext } from '../layer';
import {
  segmentGeometry, setThickLineUniforms, THICK_LINE_FRAGMENT, THICK_LINE_VERTEX, thickLineUniforms,
} from '../thick-line';
import type { SkyConditions } from './conditions';
import { HORIZON_FADE } from './glsl';
import { place, skyMaterial } from './material';

/** The shared thick line, moved to the celestial sphere: behind everything else. */
export const LINE_VERTEX = /* glsl */ `
${THICK_LINE_VERTEX}
void drawSegment(vec3 a, vec3 b) {
  vec3 va = mat3(viewMatrix) * a, vb = mat3(viewMatrix) * b;
  vec2 cut;
  if (!clipSegment(va, vb, cut)) { gl_Position = OUTSIDE; return; }
  gl_Position = widenSegment(va, vb);
  gl_Position.z = gl_Position.w * 0.999999;
}
`;

export interface SkyLinesOptions {
  color: string;
  widthPx: number;
  renderOrder: number;
  /** Painted after the bodies (over the air) instead of before them. */
  front?: boolean;
  /** Length of a dash plus its gap, degrees. 0 = solid. */
  dashDeg?: number;
}

/** Lines on the celestial sphere. Vertices are unit vectors in any frame; see `rotation`. */
export class SkyLines {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** From the frame of the vertices to the world frame. */
  readonly rotation = new Matrix3();
  private widthPx: number;

  constructor(polylines: readonly (readonly Vec3[])[], options: SkyLinesOptions) {
    this.widthPx = options.widthPx;
    const material = skyMaterial({
      blend: 'over',
      front: options.front ?? false,
      behindBodies: true,
      uniforms: {
        uColor: { value: new Color(options.color).convertLinearToSRGB() },
        uOpacity: { value: 1 },
        ...thickLineUniforms(),
        uRotation: { value: this.rotation },
        uDash: { value: options.dashDeg ?? 0 },
        uUp: { value: new Vector3(0, 1, 0) },
        uBelowHorizon: { value: 1 },
      },
      vertexShader: /* glsl */ `
        ${LINE_VERTEX}
        attribute vec3 start, end;
        attribute float distanceDeg;
        uniform mat3 uRotation;
        varying vec3 vDirection;
        varying float vDistance;
        void main() {
          vec3 a = uRotation * start, b = uRotation * end;
          vDirection = corner.x < 0.5 ? a : b;
          vDistance = distanceDeg + corner.x * degrees(distance(a, b));
          drawSegment(a, b);
        }`,
      fragmentShader: /* glsl */ `
        ${THICK_LINE_FRAGMENT}
        ${HORIZON_FADE}
        uniform vec3 uColor;
        uniform float uOpacity, uDash;
        varying vec3 vDirection;
        varying float vDistance;
        void main() {
          float alpha = uOpacity * lineCoverage() * horizonFade(normalize(vDirection));
          if (uDash > 0.0) alpha *= smoothstep(0.30, 0.25, abs(fract(vDistance / uDash) - 0.5));
          gl_FragColor = vec4(uColor, alpha);
        }`,
    });
    this.mesh = place(new Mesh(segmentGeometry(), material), options.renderOrder);
    this.setLines(polylines);
  }

  setLines(polylines: readonly (readonly Vec3[])[]): void {
    const starts: number[] = [], ends: number[] = [], distances: number[] = [];
    for (const line of polylines) {
      let distance = 0;
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i];
        starts.push(...a);
        ends.push(...b);
        distances.push(distance);
        distance += (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 180) / Math.PI;
      }
    }
    const { geometry } = this.mesh;
    fill(geometry, 'start', starts, 3);
    fill(geometry, 'end', ends, 3);
    fill(geometry, 'distanceDeg', distances, 1);
    geometry.instanceCount = distances.length;
  }

  /** Hides the lines altogether when the opacity is negligible. */
  update(ctx: FrameContext, sky: SkyConditions, opacity: number): void {
    this.mesh.visible = opacity > 0.004;
    if (!this.mesh.visible) return;
    const u = this.mesh.material.uniforms;
    u.uOpacity.value = opacity;
    setLineUniforms(this.mesh.material, ctx, sky, this.widthPx);
  }
}

/** Reuses the buffer when the size is unchanged: a replaced one would stay on the graphics card. */
function fill(geometry: InstancedBufferGeometry, name: string, values: number[], itemSize: number): void {
  const existing = geometry.getAttribute(name) as InstancedBufferAttribute | undefined;
  if (existing?.array.length === values.length) {
    existing.array.set(values);
    existing.needsUpdate = true;
  } else {
    geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(values), itemSize));
  }
}

export function setLineUniforms(
  material: ShaderMaterial, ctx: FrameContext, sky: SkyConditions, widthPx: number,
): void {
  const u = material.uniforms;
  setThickLineUniforms(u, ctx, widthPx);
  (u.uUp.value as Vector3).set(...sky.up);
  u.uBelowHorizon.value = sky.belowHorizon;
}

/** Matrix whose columns are the images of the x, y and z axes. */
export const setAxes = (m: Matrix3, x: Vec3, y: Vec3, z: Vec3): Matrix3 =>
  m.set(x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]);
