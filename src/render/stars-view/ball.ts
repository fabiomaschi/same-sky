/** The ball that carries the stars in the "dome" arrangement: a hint of glass, with the Milky Way painted on it. */
import { AdditiveBlending, DoubleSide, Matrix3, Mesh, ShaderMaterial, SphereGeometry, type Texture } from 'three';
import { DOME_RADIUS_LY } from '../../core/types';
import type { FrameContext, SceneLayer } from '../layer';
import { RENDER_ORDER } from '../order';
import { milkyWayAxes } from '../sky/milky-way';
import { FRAGMENT_HEAD, VERTEX_HEAD } from '../solid/glsl';
import { STAR_SIDE } from './halves';
import { setStageUniforms, stageOf, stageUniforms } from './stage';

export class BallLayer implements SceneLayer {
  readonly object: Mesh<SphereGeometry, ShaderMaterial>;

  constructor(milkyWay: Texture) {
    this.object = new Mesh(new SphereGeometry(DOME_RADIUS_LY, 96, 48), new ShaderMaterial({
      uniforms: {
        uTexture: { value: milkyWay }, uAxes: { value: milkyWayAxes(new Matrix3()) },
        uOpacity: { value: 1 }, uMilkyWay: { value: 1 }, ...stageUniforms(),
      },
      vertexShader: `${VERTEX_HEAD}
        uniform mat3 uAxes;
        varying vec2 vUv;
        varying vec3 vNormalView, vPointView, vStar;
        void main() {
          vUv = uv;
          vStar = uAxes * normal;
          vec4 seen = modelViewMatrix * vec4(uAxes * position, 1.0);
          vPointView = seen.xyz;
          vNormalView = mat3(modelViewMatrix) * uAxes * normal;
          gl_Position = projectionMatrix * seen;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `${FRAGMENT_HEAD}
        uniform sampler2D uTexture;
        uniform float uOpacity, uMilkyWay;
        varying vec2 vUv;
        varying vec3 vNormalView, vPointView, vStar;
        ${STAR_SIDE}
        void main() {
          #include <logdepthbuf_fragment>
          float grazing = 1.0 - abs(dot(normalize(vNormalView), normalize(vPointView)));
          vec3 band = pow(max(texture2D(uTexture, vUv, 1.5).rgb - 0.17, 0.0), vec3(1.2));
          vec3 color = vec3(dot(band, vec3(0.33))) * vec3(0.85, 0.92, 1.1) * uMilkyWay;
          color += vec3(0.30, 0.42, 0.62) * (0.03 + 0.55 * pow(grazing, 5.0));
          // The sky of one night is an area, and the blue sky of the day covers the half that is up.
          vec3 star = normalize(vStar);
          vec4 side = starSide(star);
          color += side.rgb * side.w * uNight * 0.12;
          color += vec3(0.10, 0.27, 0.62) * 0.42 * uDay * (1.0 - uNight) * (1.0 - uEver) * smoothstep(-0.004, 0.004, dot(star, up));
          gl_FragColor = vec4(color * uOpacity, 1.0);
        }`,
      transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
    }));
    this.object.renderOrder = RENDER_ORDER.starStage - 1;
    this.object.frustumCulled = false;
  }

  update(ctx: FrameContext): void {
    const stage = stageOf(ctx);
    const opacity = stage ? (1 - stage.spread) ** 3 : 0;
    this.object.visible = opacity > 0.01;
    if (!stage || !this.object.visible) return;
    setStageUniforms(this.object.material.uniforms, stage);
    this.object.position.set(...stage.earth);
    this.object.material.uniforms.uOpacity.value = opacity;
    this.object.material.uniforms.uMilkyWay.value = ctx.layers.milkyWay ? 0.42 : 0;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}
