/** Shader pieces shared by everything the Sun shines on. */

export const VERTEX_HEAD = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
`;
export const VERTEX_PROJECT = /* glsl */`
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
`;
export const FRAGMENT_HEAD = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
`;
/** Shaders compute in linear light; this converts to what the screen expects. */
export const FRAGMENT_TAIL = /* glsl */`
  #include <logdepthbuf_fragment>
  #include <colorspace_fragment>
`;

/**
 * Eclipses, worked out for every pixel from the real geometry: how much of the Sun's disc can be seen
 * from this very spot? Positions are km from the centre of the shaded body, which keeps the numbers
 * small enough for the 32-bit floats of a graphics card.
 */
export const SUNLIGHT = /* glsl */`
uniform vec3 sunKm;
uniform float sunRadiusKm;
/** The one body that can come between here and the Sun; radius 0 = none. */
uniform vec3 occluderKm;
uniform float occluderRadiusKm;

/** Share of a disc of radius a hidden by a disc of radius b at distance d (all angles, radians). */
float discCoverage(float a, float b, float d) {
  if (d >= a + b) return 0.0;
  if (d <= b - a) return 1.0;
  if (d <= a - b) return (b * b) / (a * a);
  float alpha = acos(clamp((d * d + a * a - b * b) / (2.0 * d * a), -1.0, 1.0));
  float beta = acos(clamp((d * d + b * b - a * a) / (2.0 * d * b), -1.0, 1.0));
  float lens = a * a * (alpha - 0.5 * sin(2.0 * alpha)) + b * b * (beta - 0.5 * sin(2.0 * beta));
  return lens / (PI * a * a);
}

/** x: visible share of the Sun's disc. y: depth in the full shadow, 0 at its edge, 1 on its axis. */
vec2 sunlightAt(vec3 pointKm) {
  if (occluderRadiusKm == 0.0) return vec2(1.0, 0.0);
  vec3 toSun = sunKm - pointKm, toOccluder = occluderKm - pointKm;
  float sunDistance = length(toSun), occluderDistance = length(toOccluder);
  if (dot(toSun, toOccluder) <= 0.0) return vec2(1.0, 0.0);
  float a = sunRadiusKm / sunDistance, b = occluderRadiusKm / occluderDistance;
  // The angle between the two is tiny whenever it matters, so its sine will do.
  float d = length(cross(toSun / sunDistance, toOccluder / occluderDistance));
  return vec2(1.0 - discCoverage(a, b, d), clamp((b - a - d) / max(b - a, 1e-9), 0.0, 1.0));
}
`;
