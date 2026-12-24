/** Shader snippets shared by the sky layers. */

/**
 * Projects a direction as if it were infinitely far away: always at the back of the depth buffer
 * and never cut off by the near or far plane, wherever the engine puts them.
 */
export const SKY_PROJECTION = /* glsl */ `
vec4 projectSky(vec3 direction) {
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * direction, 1.0);
  p.z = p.w * 0.999999;
  return p;
}
`;

/** Fades what lies below the horizon. uBelowHorizon = 1 switches it off. */
export const HORIZON_FADE = /* glsl */ `
uniform vec3 uUp;
uniform float uBelowHorizon;
float horizonFade(vec3 direction) {
  return mix(uBelowHorizon, 1.0, smoothstep(-0.006, 0.002, dot(direction, uUp)));
}
`;

export const NOISE = /* glsl */ `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float valueNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, amplitude = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amplitude * valueNoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    amplitude *= 0.5;
  }
  return sum;
}
/** Hides the steps of 8-bit colour in smooth gradients. */
vec3 dither(vec3 color) {
  return color + (hash(gl_FragCoord.xy) - 0.5) / 255.0;
}
`;
