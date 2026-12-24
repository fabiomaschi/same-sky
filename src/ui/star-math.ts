/** Where fixed points of the sky stand for somebody on the ground, and how many stars are up. Pure geometry. */
import { bodyOrientation, skyPosition, starVisibility, surfaceFrame, type LatLon, type StarVisibility } from '../astro';
import type { Vec3 } from '../core/types';
import { angleBetweenDeg, DEG, dot, normalize, raDecToWorld, rotate, scale, sub } from '../core/vec';
import { MINUTE, SIDEREAL_DAY } from './time';

/** North pole of the sky at this moment. It drifts by a third of a degree per lifetime. */
const skyPole = (timeMs: number): Vec3 => rotate(bodyOrientation('earth', timeMs), [0, 1, 0]);
const clampUnit = (x: number): number => Math.min(1, Math.max(-1, x));

/** Angle north of the equator of the sky. */
export const declination = (direction: Vec3, timeMs: number): number => Math.asin(clampUnit(dot(direction, skyPole(timeMs)))) / DEG;

/** J2000 coordinates, the inverse of raDecToWorld. */
export function worldToRaDec(direction: Vec3): { raDeg: number; decDeg: number } {
  const along = (raDeg: number, decDeg: number): number => dot(direction, raDecToWorld(raDeg, decDeg));
  return { raDeg: (Math.atan2(along(90, 0), along(0, 0)) / DEG + 360) % 360, decDeg: Math.asin(clampUnit(along(0, 90))) / DEG };
}

/* ------------------------------------------------------------------------ one direction */

export interface Passage {
  altDeg: number;
  azDeg: number;
  /** The highest it ever gets at this place. */
  highestDeg: number;
  /** Null when it never rises or never sets. */
  nextRiseMs: number | null;
  nextSetMs: number | null;
}

/**
 * Everything turns once around the pole in a star day, so the answer is exact arithmetic: no search. The horizon is
 * flat and the air does not bend the light, as everywhere in the app.
 */
export function passage(direction: Vec3, place: LatLon, timeMs: number): Passage {
  const { up, east } = surfaceFrame('earth', place.latDeg, place.lonDeg, timeMs);
  const pole = skyPole(timeMs);
  const towardsPole = dot(direction, pole);
  const sinLat = Math.sin(place.latDeg * DEG), cosLat = Math.cos(place.latDeg * DEG);
  const { azDeg, altDeg } = azAlt(direction, place, timeMs);
  const highestDeg = 90 - Math.abs(place.latDeg - Math.asin(clampUnit(towardsPole)) / DEG);

  // Hour angle: 0 at the highest point, growing westwards.
  const meridian = normalize(sub(up, scale(pole, sinLat)));
  const now = Math.atan2(-dot(direction, east), dot(direction, meridian));
  const cosine = -sinLat * towardsPole / (cosLat * Math.sqrt(1 - towardsPole ** 2) || 1e-12);
  if (Math.abs(cosine) >= 1) return { altDeg, azDeg, highestDeg, nextRiseMs: null, nextSetMs: null };
  const horizon = Math.acos(cosine);
  const next = (angle: number): number => {
    const turn = (angle - now) / (2 * Math.PI);
    return timeMs + (turn - Math.floor(turn)) * SIDEREAL_DAY;
  };
  return { altDeg, azDeg, highestDeg, nextRiseMs: next(-horizon), nextSetMs: next(horizon) };
}

export function azAlt(direction: Vec3, place: LatLon, timeMs: number, body: 'earth' | 'moon' = 'earth'): { azDeg: number; altDeg: number } {
  const { up, north, east } = surfaceFrame(body, place.latDeg, place.lonDeg, timeMs);
  const e = dot(direction, east), n = dot(direction, north);
  return { azDeg: (Math.atan2(e, n) / DEG + 360) % 360, altDeg: Math.atan2(dot(direction, up), Math.hypot(e, n)) / DEG };
}

/** With the Sun this far down, stars fill the sky. */
const NIGHT_SUN_ALT = -12;
/** With the Sun above this, the sky is too bright for all but a few stars. */
const DAY_SUN_ALT = -6;

export const sunAltitude = (place: LatLon, timeMs: number): number => skyPosition('sun', { body: 'earth', ...place }, timeMs).altDeg;
export const isDaylight = (place: LatLon, timeMs: number): boolean => sunAltitude(place, timeMs) > DAY_SUN_ALT;

/**
 * The next moment, within a year, at which a direction stands well above the horizon of a dark sky. Null when there is
 * none: it never rises, or only in the bright nights of a polar summer.
 */
export function nextGoodView(direction: Vec3, place: LatLon, fromMs: number): number | null {
  const { highestDeg } = passage(direction, place, fromMs);
  if (highestDeg <= 0) return null;
  const wanted = Math.min(20, 0.6 * highestDeg);
  const STEP = 20 * MINUTE;
  for (let timeMs = fromMs; timeMs < fromMs + 370 * SIDEREAL_DAY; timeMs += STEP) {
    const { altDeg, nextRiseMs } = passage(direction, place, timeMs);
    if (altDeg >= wanted && sunAltitude(place, timeMs) < NIGHT_SUN_ALT) return timeMs;
    // Nothing to look for while it is below the horizon.
    if (altDeg < 0 && nextRiseMs !== null) timeMs = Math.max(timeMs, nextRiseMs - STEP);
  }
  return null;
}

/** Month (0 = January) in which something is highest at 10 in the evening. */
export function bestEveningMonth(raDeg: number): number {
  // The Sun is at 0 degrees on 20 March and moves on by a full circle in a year. At 10 pm it is 10 hours behind.
  const daysAfterEquinox = ((raDeg - 150 + 360) % 360) / 360 * 365.25;
  return new Date(Date.UTC(2026, 2, 20) + daysAfterEquinox * 86_400_000).getUTCMonth();
}

/* ------------------------------------------------------------------------- whole figures */

/** What can be seen of a figure from a latitude, over a whole year. */
export type FigureVisibility = StarVisibility | 'partly';

export function figureVisibility(directions: readonly Vec3[], latDeg: number, timeMs: number): FigureVisibility {
  const kinds = new Set(directions.map((direction) => starVisibility(declination(direction, timeMs), latDeg)));
  if (kinds.size === 1) return [...kinds][0]!;
  return kinds.has('never') ? 'partly' : 'rises-and-sets';
}

/** Latitudes from which something can be seen at all: `south` to `north`. For several directions, all of them. */
export function visibleLatitudes(directions: readonly Vec3[], timeMs: number): { south: number; north: number } {
  const declinations = directions.map((direction) => declination(direction, timeMs));
  return { south: Math.max(-90, Math.max(...declinations) - 90), north: Math.min(90, Math.min(...declinations) + 90) };
}

/** Middle and size of a figure: the angle from the middle to its farthest corner. */
export function figureExtent(directions: readonly Vec3[]): { center: Vec3; radiusDeg: number } {
  const sum = directions.reduce<Vec3>((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
  const center = normalize(sum);
  return { center, radiusDeg: Math.max(...directions.map((direction) => angleBetweenDeg(center, direction))) };
}

/* ------------------------------------------------------------------------------ counting */

/** Stars on either side of the horizon at this moment. `directions`: x, y, z per star. */
export function countNow(directions: Float32Array, place: LatLon, timeMs: number): { up: number; below: number } {
  const [x, y, z] = surfaceFrame('earth', place.latDeg, place.lonDeg, timeMs).up;
  let up = 0;
  for (let i = 0; i < directions.length; i += 3) {
    if (directions[i]! * x + directions[i + 1]! * y + directions[i + 2]! * z > 0) up++;
  }
  return { up, below: directions.length / 3 - up };
}

/** The same over a whole year: what ever comes above the horizon of a latitude. */
export function countEver(directions: Float32Array, latDeg: number, timeMs: number): { always: number; sometimes: number; never: number } {
  const [x, y, z] = scale(skyPole(timeMs), latDeg < 0 ? -1 : 1);
  const edge = Math.cos(latDeg * DEG);
  let always = 0, never = 0;
  for (let i = 0; i < directions.length; i += 3) {
    const towardsPole = directions[i]! * x + directions[i + 1]! * y + directions[i + 2]! * z;
    if (towardsPole > edge) always++;
    else if (towardsPole < -edge) never++;
  }
  return { always, sometimes: directions.length / 3 - always - never, never };
}
