import {
  DoubleSide, Matrix3, Mesh, SphereGeometry, TextureLoader, Vector3, type ShaderMaterial, type Texture,
} from 'three';
import { TEXTURES } from '../../data';
import { raDecToWorld } from '../../core/vec';
import type { FrameContext, SceneLayer } from '../layer';
import { skyConditions } from './conditions';
import { HORIZON_FADE, NOISE, SKY_PROJECTION } from './glsl';
import { setAxes } from './lines';
import { disposeAll, ORDER, place, skyMaterial } from './material';

export const loadMilkyWayTexture = async (): Promise<Texture> => {
  const texture = await new TextureLoader().loadAsync(TEXTURES.milkyWay);
  texture.anisotropy = 4;
  return texture;
};

/** Panorama of the whole sky, on a sphere around the camera. */
export class MilkyWayLayer implements SceneLayer {
  readonly object: Mesh<SphereGeometry, ShaderMaterial>;

  constructor(texture: Texture) {
    // The sphere shows the middle of the picture at +X and its left half towards +Z. The panorama has
    // right ascension 0 in the middle, increasing to the left as we see it from inside.
    const axes = setAxes(new Matrix3(), raDecToWorld(0, 0), raDecToWorld(0, 90), raDecToWorld(90, 0));
    const material = skyMaterial({
      blend: 'add',
      uniforms: {
        uTexture: { value: texture }, uAxes: { value: axes }, uBrightness: { value: 1 },
        uUp: { value: new Vector3() }, uBelowHorizon: { value: 1 }, uAir: { value: 0 },
      },
      vertexShader: /* glsl */ `
        ${SKY_PROJECTION}
        uniform mat3 uAxes;
        varying vec2 vUv;
        varying vec3 vDirection;
        void main() {
          vUv = uv;
          vDirection = uAxes * position;
          gl_Position = projectSky(vDirection);
        }`,
      fragmentShader: /* glsl */ `
        ${HORIZON_FADE}
        ${NOISE}
        uniform sampler2D uTexture;
        uniform float uBrightness, uAir;
        varying vec2 vUv;
        varying vec3 vDirection;
        void main() {
          vec3 color = texture2D(uTexture, vUv, 0.8).rgb;   // slightly soft: the source is grainy
          // Long exposures show far more than the eye. Take the background away, keep the band,
          // and pale the colours.
          color = pow(max(color - 0.16, 0.0), vec3(1.25)) * 1.5;
          float grey = dot(color, vec3(0.3, 0.55, 0.15));
          color = mix(vec3(grey), color, 0.55) * vec3(0.94, 0.98, 1.08);
          // The air reddens what is low, but the eye sees no colour in anything this faint: undo it.
          vec3 direction = normalize(vDirection);
          float low = uAir * (1.0 - smoothstep(0.0, 0.4, dot(direction, uUp)));
          color *= mix(vec3(1.0), vec3(0.42, 0.62, 1.15), low);
          float fade = uBrightness * horizonFade(direction);
          gl_FragColor = vec4(max(dither(color * fade), 0.0), 1.0);
        }`,
    });
    material.side = DoubleSide;
    this.object = place(new Mesh(new SphereGeometry(1, 96, 48), material), ORDER.milkyWay);
  }

  update(ctx: FrameContext): void {
    const sky = skyConditions(ctx);
    const brightness = 0.52 * sky.milkyWay;
    this.object.visible = sky.visible && ctx.layers.milkyWay && brightness > 0.01;
    const u = this.object.material.uniforms;
    u.uBrightness.value = brightness;
    (u.uUp.value as Vector3).set(...sky.up);
    u.uBelowHorizon.value = sky.belowHorizon;
    u.uAir.value = sky.air ? 1 : 0;
  }

  dispose(): void {
    (this.object.material.uniforms.uTexture.value as Texture).dispose();
    disposeAll(this.object);
  }
}
