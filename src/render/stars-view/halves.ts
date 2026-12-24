/**
 * Which side of the horizon is a star on? The one rule behind the colours of the stars view, written once
 * as text that is valid GLSL and valid JavaScript, so that the tests run the very same formula as the shader.
 *
 * star:     unit vector from the Earth to the star
 * up:       unit vector to the zenith of the place
 * nearPole: the celestial pole on the visible side of the sky (north for northern latitudes)
 * cosLat:   cosine of the latitude
 * midnight, halfNight: which way the night looks, and how far the Earth turns during half of it (nightOf)
 */
import { bodyOrientation, nightOf, surfaceFrame } from '../../astro';
import { DEG, rotate, scale } from '../../core/vec';
import type { Vec3 } from '../../core/types';

/** Positive when the star is up at this moment. */
export const HEIGHT_NOW = 'dot(star, up)';
/** Positive when the star never sets: it is closer to the pole than the pole is to the horizon. */
export const ALWAYS_UP = 'dot(star, nearPole) - cosLat';
/** Positive when the star never rises: the same distance around the hidden pole. */
export const NEVER_UP = '-dot(star, nearPole) - cosLat';

/** Distance of the star from the axis of the sky, 1 on the equator. */
const FROM_AXIS = 'sqrt(max(1.0 - dot(star, nearPole) * dot(star, nearPole), 1e-12))';
/** The Earth turns by this angle from the rise of the star to its highest point: 0 = never up, pi = always up. */
const HALF_VISIT = `acos(clamp(-sqrt(1.0 - cosLat * cosLat) * dot(star, nearPole) / max(cosLat * ${FROM_AXIS}, 1e-6), -1.0, 1.0))`;
/** Positive when the time above the horizon overlaps the night. Only for stars that come up at all. */
export const SEEN_AT_NIGHT = `${HALF_VISIT} + halfNight - acos(clamp(dot(star, midnight) / ${FROM_AXIS}, -1.0, 1.0))`;

export interface Horizon { up: Vec3; north: Vec3; east: Vec3; nearPole: Vec3; cosLat: number; midnight: Vec3; halfNight: number }

export function horizonOf(latDeg: number, lonDeg: number, timeMs: number): Horizon {
  const { up, north, east } = surfaceFrame('earth', latDeg, lonDeg, timeMs);
  const pole = rotate(bodyOrientation('earth', timeMs), [0, 1, 0]);
  const { midnight, halfAngle } = nightOf(latDeg, timeMs);
  return { up, north, east, nearPole: scale(pole, latDeg < 0 ? -1 : 1), cosLat: Math.cos(latDeg * DEG), midnight, halfNight: halfAngle };
}

/**
 * GLSL: starSide(star) returns the colour of a star and, in w, how strongly it is drawn. The hidden side is
 * dimmer as well as differently coloured, so the picture also works without colour vision.
 * uEver and uNight blend from "now" (both 0) to one of the others (1). uDay: 1 = the blue sky hides the stars that are up.
 */
export const STAR_SIDE = /* glsl */ `
uniform vec3 up, nearPole, midnight;
uniform float cosLat, halfNight, uEver, uNight, uDay;
uniform vec3 uUpColor, uHiddenColor, uBelowColor, uAlwaysColor, uSometimesColor, uNeverColor, uSeenColor, uByDayColor;
vec4 starSide(vec3 star) {
  // A star that crosses the border changes colour within a quarter of a degree.
  const float SOFT = 0.004;
  vec4 upNow = mix(vec4(uUpColor, 1.0), vec4(uHiddenColor, 0.42), uDay);
  vec4 now = mix(vec4(uBelowColor, 0.62), upNow, smoothstep(-SOFT, SOFT, ${HEIGHT_NOW}));
  vec4 ever = mix(vec4(uSometimesColor, 0.8), vec4(uAlwaysColor, 1.0), smoothstep(-SOFT, SOFT, ${ALWAYS_UP}));
  ever = mix(ever, vec4(uNeverColor, 0.6), smoothstep(-SOFT, SOFT, ${NEVER_UP}));
  vec4 night = mix(vec4(uByDayColor, 0.7), vec4(uSeenColor, 1.0), smoothstep(-SOFT, SOFT, ${SEEN_AT_NIGHT}));
  night = mix(night, vec4(uNeverColor, 0.6), smoothstep(-SOFT, SOFT, ${NEVER_UP}));
  return mix(mix(now, ever, uEver), night, uNight);
}
`;
