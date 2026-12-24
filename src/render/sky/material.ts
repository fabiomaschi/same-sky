import {
  AddEquation, CustomBlending, Mesh, NormalBlending, OneFactor, OneMinusSrcAlphaFactor,
  OneMinusSrcColorFactor, ShaderMaterial, SrcAlphaFactor, SrcColorFactor, ZeroFactor, type IUniform, type Object3D,
} from 'three';
import { RENDER_ORDER } from '../order';

/**
 * PAINTING ORDER
 *
 *   behind the bodies   Milky Way, stars, trails, constellation lines
 *   (bodies)            drawn by the engine; opaque, so they hide the stars behind them
 *   in front            air, grids (depth-tested, so still behind the bodies), landscape, horizon line
 *
 * Daylight is light from the air between us and the Moon. So the air is painted over the bodies:
 * first it filters what is behind it (multiply), then it adds its own glow. The unlit part of the
 * Moon therefore takes exactly the colour of the sky around it, and only its lit part stands out.
 *
 * Three.js draws all non-transparent materials before all transparent ones, and renderOrder only
 * sorts within each group. Materials painted behind the bodies are thus declared non-transparent,
 * although they do blend: Three.js honours a custom blending function either way.
 */
export const ORDER = {
  milkyWay: RENDER_ORDER.milkyWay,
  stars: RENDER_ORDER.stars,
  trails: RENDER_ORDER.skyLines - 2,
  constellations: RENDER_ORDER.skyLines,
  airFilter: RENDER_ORDER.skyAtmosphere,
  airGlow: RENDER_ORDER.skyAtmosphere + 1,
  grid: RENDER_ORDER.skyAtmosphere + 2,
  ground: RENDER_ORDER.ground,
  horizonLine: RENDER_ORDER.horizonLines,
} as const;

/**
 * over: normal alpha. add: light on top of light. filter: multiplies what is behind.
 * veil: adds light, and the brighter it is the less shines through. This is what adding real light
 * looks like in display colours, where equal steps are equal to the eye.
 */
type Blend = 'over' | 'add' | 'filter' | 'veil' | 'opaque';

const FACTORS = {
  over: { blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor },
  add: { blendSrc: OneFactor, blendDst: OneFactor },
  filter: { blendSrc: ZeroFactor, blendDst: SrcColorFactor },
  veil: { blendSrc: OneFactor, blendDst: OneMinusSrcColorFactor },
} as const;

export interface SkyMaterialOptions {
  vertexShader: string;
  fragmentShader: string;
  uniforms: Record<string, IUniform>;
  blend: Blend;
  /** Painted after the bodies? */
  front?: boolean;
  /** When false, painted over the bodies too. */
  behindBodies?: boolean;
}

/** Shaders write display-ready (sRGB) colours, so blending is done as an image editor would. */
export function skyMaterial(options: SkyMaterialOptions): ShaderMaterial {
  const { blend, front = false, behindBodies = false, ...shaders } = options;
  return new ShaderMaterial({
    ...shaders,
    ...(blend === 'opaque'
      ? { blending: NormalBlending }
      : { blending: CustomBlending, blendEquation: AddEquation, ...FACTORS[blend] }),
    transparent: front,
    depthWrite: false,
    depthTest: behindBodies,
    toneMapped: false,
  });
}

/** Sky objects surround the camera, so frustum culling by their bounding sphere is meaningless. */
export function place<T extends Object3D>(object: T, renderOrder: number): T {
  object.renderOrder = renderOrder;
  object.frustumCulled = false;
  return object;
}

export function disposeAll(object: Object3D): void {
  object.traverse((child) => {
    if (!('geometry' in child)) return;
    const { geometry, material } = child as Mesh;
    geometry.dispose();
    for (const m of [material].flat()) m.dispose();
  });
}
