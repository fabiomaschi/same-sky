/**
 * Which side of the horizon is a star on? The one rule behind the colours of the stars view, written once
 * as text that is valid GLSL and valid JavaScript, so that the tests run the very same formula as the shader.
 *
 * star:     unit vector from the Earth to the star
 * up:       unit vector to the zenith of the place
 * nearPole: the celestial pole on the visible side of the sky (north for northern latitudes)
 * cosLat:   cosine of the latitude
 */
import { bodyOrientation, surfaceFrame } from '../../astro';
import { DEG, rotate, scale } from '../../core/vec';
import type { Vec3 } from '../../core/types';

/** Positive when the star is up at this moment. */
export const HEIGHT_NOW = 'dot(star, up)';
/** Positive when the star never sets: it is closer to the pole than the pole is to the horizon. */
export const ALWAYS_UP = 'dot(star, nearPole) - cosLat';
/** Positive when the star never rises: the same distance around the hidden pole. */
export const NEVER_UP = '-dot(star, nearPole) - cosLat';

export interface Horizon { up: Vec3; north: Vec3; east: Vec3; nearPole: Vec3; cosLat: number }

export function horizonOf(latDeg: number, lonDeg: number, timeMs: number): Horizon {
  const { up, north, east } = surfaceFrame('earth', latDeg, lonDeg, timeMs);
  const pole = rotate(bodyOrientation('earth', timeMs), [0, 1, 0]);
  return { up, north, east, nearPole: scale(pole, latDeg < 0 ? -1 : 1), cosLat: Math.cos(latDeg * DEG) };
}

/**
 * GLSL: starSide(star) returns the colour of a star and, in w, how strongly it is drawn. The hidden side is
 * dimmer as well as differently coloured, so the picture also works without colour vision.
 * uEver blends from "now" (0) to "ever" (1).
 */
export const STAR_SIDE = /* glsl */ `
uniform vec3 up, nearPole;
uniform float cosLat, uEver;
uniform vec3 uUpColor, uBelowColor, uAlwaysColor, uSometimesColor, uNeverColor;
vec4 starSide(vec3 star) {
  // A star that crosses the border changes colour within a quarter of a degree.
  const float SOFT = 0.004;
  vec4 now = mix(vec4(uBelowColor, 0.62), vec4(uUpColor, 1.0), smoothstep(-SOFT, SOFT, ${HEIGHT_NOW}));
  vec4 ever = mix(vec4(uSometimesColor, 0.8), vec4(uAlwaysColor, 1.0), smoothstep(-SOFT, SOFT, ${ALWAYS_UP}));
  ever = mix(ever, vec4(uNeverColor, 0.6), smoothstep(-SOFT, SOFT, ${NEVER_UP}));
  return mix(now, ever, uEver);
}
`;
