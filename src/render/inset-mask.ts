/** Rounded corners for the inset pane, cut out with the stencil buffer. */
import {
  AlwaysStencilFunc, EqualStencilFunc, KeepStencilOp, Mesh, OrthographicCamera, PlaneGeometry, ReplaceStencilOp,
  Scene, ShaderMaterial, Vector2, type WebGLRenderer,
} from 'three';
import { INSET_RADIUS } from './panes';

export class InsetMask {
  private readonly size = new Vector2();
  private readonly material = new ShaderMaterial({
    uniforms: { size: { value: this.size }, radius: { value: INSET_RADIUS } },
    vertexShader: 'varying vec2 p; uniform vec2 size; void main() { p = position.xy * size; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 p; uniform vec2 size; uniform float radius;
      void main() {
        vec2 q = abs(p) - size * 0.5 + radius;
        if (length(max(q, 0.0)) > radius) discard;
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      }`,
    depthTest: false, depthWrite: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp,
  });
  private readonly mesh = new Mesh(new PlaneGeometry(1, 1), this.material);
  private readonly scene = new Scene().add(this.mesh);
  private readonly camera = new OrthographicCamera();

  constructor() { this.mesh.frustumCulled = false; }

  /** Until end(), everything is drawn inside a black rounded rectangle that fills the viewport. */
  begin(renderer: WebGLRenderer, width: number, height: number): void {
    this.size.set(width, height);
    renderer.clear(false, true, true);
    renderer.render(this.scene, this.camera);
    const { stencil } = renderer.state.buffers;
    stencil.setTest(true);
    stencil.setFunc(EqualStencilFunc, 1, 0xff);
    stencil.setOp(KeepStencilOp, KeepStencilOp, KeepStencilOp);
    // Materials would switch the test off again.
    stencil.setLocked(true);
  }

  end(renderer: WebGLRenderer): void {
    const { stencil } = renderer.state.buffers;
    stencil.setLocked(false);
    stencil.setTest(false);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
