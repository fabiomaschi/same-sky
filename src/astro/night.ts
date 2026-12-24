/** What can be seen during one night: the part of the sky that is above the horizon while it is dark. */
import type { Vec3 } from '../core/types';
import { DEG, dot, normalize, rotate, scale, sub } from '../core/vec';
import { bodyOrientation, bodyPosition } from './ephemeris';

/** With the Sun this far below the horizon, stars fill the sky (the end of "nautical twilight"). */
export const DARK_SUN_ALT_DEG = -12;

export interface Night {
  /** How long the Sun stays below DARK_SUN_ALT_DEG. 0 in the bright nights of a polar summer. */
  darkHours: number;
  /** Unit vector on the equator of the sky, opposite to the Sun: what stands highest in the middle of the night. */
  midnight: Vec3;
  /** Half the darkness as an angle by which the Earth turns, radians. NEVER_DARK when there is none. */
  halfAngle: number;
}

/** Less than any angle: no star has time to show. */
export const NEVER_DARK = -10;

/**
 * The night on the date of `timeMs`. The Sun is taken where it stands at that moment. It moves on by half a degree
 * until dusk or dawn, which nobody would notice in the result.
 */
export function nightOf(latDeg: number, timeMs: number): Night {
  const pole = rotate(bodyOrientation('earth', timeMs), [0, 1, 0]);
  const sun = normalize(sub(bodyPosition('sun', timeMs), bodyPosition('earth', timeMs)));
  const sinDec = dot(sun, pole), cosDec = Math.sqrt(1 - sinDec ** 2);
  const midnight = normalize(sub(scale(pole, sinDec), sun));
  const cosine = (Math.sin(DARK_SUN_ALT_DEG * DEG) - Math.sin(latDeg * DEG) * sinDec) / Math.max(Math.cos(latDeg * DEG) * cosDec, 1e-9);
  const halfAngle = cosine <= -1 ? NEVER_DARK : cosine >= 1 ? Math.PI : Math.PI - Math.acos(cosine);
  return { midnight, halfAngle, darkHours: (Math.max(0, halfAngle) / Math.PI) * 24 };
}

/** Shares of the whole sky: seen at some time of that night, up only while it is bright, never up. They add up to 1. */
export function skyOfNight(latDeg: number, timeMs: number): { seen: number; byDay: number; never: number } {
  const { halfAngle } = nightOf(latDeg, timeMs);
  const STEPS = 720;
  let seen = 0, never = 0;
  // Rings of equal area around the pole. A star is up for some angle either side of its highest point.
  for (let i = 0; i < STEPS; i++) {
    const sinDec = 1 - (2 * i + 1) / STEPS, cosDec = Math.sqrt(1 - sinDec ** 2);
    const cosine = -Math.sin(latDeg * DEG) * sinDec / Math.max(Math.cos(latDeg * DEG) * cosDec, 1e-9);
    if (cosine >= 1) { never++; continue; }
    const up = cosine <= -1 ? Math.PI : Math.acos(cosine);
    seen += Math.min(1, Math.max(0, (up + halfAngle) / Math.PI));
  }
  return { seen: seen / STEPS, never: never / STEPS, byDay: 1 - (seen + never) / STEPS };
}
