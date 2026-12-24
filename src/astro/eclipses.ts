/**
 * Finding eclipses.
 *
 * The searches use the engine's apparent positions (light time and aberration included) and agree
 * with NASA's tables to about 10 seconds.
 *
 * What is drawn uses geometric positions (see ephemeris.ts). Ignoring the 8 minutes sunlight needs to
 * reach us puts the Sun 20" further east, so in the 3D scene the Moon catches up with it slightly late:
 * the drawn eclipse peaks 34 to 46 seconds after `peakMs` (600 eclipses since 1950 checked), and the
 * shadow axis passes within 5 km of its true distance from the Earth's or Moon's centre. At `peakMs` itself
 * the drawn shadow is therefore some tens of km behind its true place, and on the ground totality is drawn
 * about 40 seconds after the times given here.
 */
import {
  GeoMoon, GeoVector, Body, Observer, SearchGlobalSolarEclipse, SearchLocalSolarEclipse, SearchLunarEclipse,
} from 'astronomy-engine';
import type { AstroTime } from 'astronomy-engine';
import type { Vec3 } from '../core/types';
import { AU_KM, DEG, angleBetweenDeg, conjugate, dot, length, normalize, rotate, scale, sub } from '../core/vec';
import { BODIES } from './bodies';
import { STEP_MS } from './calendar';
import { bodyOrientation, bodyPosition, eqjToWorld, toTime } from './ephemeris';
import { skyPosition, surfaceFrame, type LatLon } from './surface';

const DAY_MS = 86_400_000;

export type EclipseKind = 'total' | 'annular' | 'partial' | 'penumbral';

export interface EclipseEvent {
  type: 'solar' | 'lunar';
  /** For a solar eclipse: what the luckiest place on Earth sees. */
  kind: EclipseKind;
  /** Greatest eclipse. */
  peakMs: number;
  /**
   * The best place to be at `peakMs`. Solar: where the centre of the shadow falls or, when it misses
   * the Earth (kind 'partial'), the closest place, which has the Sun on the horizon.
   * Lunar: where the Moon is overhead; the whole hemisphere around it can watch.
   */
  greatest: LatLon;
  /** 0..1. Solar: covered area of the Sun at `greatest`. Lunar: area of the Moon inside the full shadow. */
  obscuration: number;
}

/** Every calendar holds at least two solar and two lunar eclipses in any year, so blocks this long are never empty. */
const BLOCK_MS = 200 * DAY_MS;

/**
 * The next `count` eclipses of either type in the order you meet them from `fromMs`: ascending for
 * direction 1, descending for -1. To step from one to the next, pass the previous `peakMs`.
 */
export function findEclipses(fromMs: number, count: number, direction: 1 | -1 = 1): EclipseEvent[] {
  const found: EclipseEvent[] = [];
  // The engine only searches forwards, so go back block by block and sort each one.
  for (let edge = fromMs + direction * STEP_MS; found.length < count; edge += direction * BLOCK_MS) {
    const other = edge + direction * BLOCK_MS;
    const block = eclipsesBetween(Math.min(edge, other), Math.max(edge, other));
    found.push(...block.sort((a, b) => direction * (a.peakMs - b.peakMs)));
  }
  return found.slice(0, count);
}

function eclipsesBetween(startMs: number, endMs: number): EclipseEvent[] {
  const events: EclipseEvent[] = [];
  for (const search of [nextSolar, nextLunar]) {
    // The engine looks for the next new or full moon, which can precede the peak by some minutes.
    let event = search(startMs - DAY_MS);
    while (event.peakMs < endMs) {
      if (event.peakMs >= startMs) events.push(event);
      event = search(event.peakMs + 10 * DAY_MS);
    }
  }
  return events;
}

function nextSolar(fromMs: number): EclipseEvent {
  const e = SearchGlobalSolarEclipse(toTime(fromMs));
  const peakMs = e.peak.date.getTime();
  const hit = e.latitude !== undefined && e.longitude !== undefined;
  const greatest = hit ? { latDeg: e.latitude!, lonDeg: e.longitude! } : nearestToShadowAxis(e.peak);
  return {
    type: 'solar', kind: e.kind as EclipseKind, peakMs, greatest,
    obscuration: e.obscuration ?? coveredFractionOfSun(greatest, e.peak),
  };
}

function nextLunar(fromMs: number): EclipseEvent {
  const e = SearchLunarEclipse(toTime(fromMs));
  const peakMs = e.peak.date.getTime();
  const toMoon = sub(bodyPosition('moon', peakMs), bodyPosition('earth', peakMs));
  return { type: 'lunar', kind: e.kind as EclipseKind, peakMs, greatest: placeBelow(toMoon, peakMs), obscuration: e.obscuration };
}

/* --------------------------------------------- partial solar eclipses: shadow axis misses the Earth */

/** The place on Earth that has the given world direction straight overhead. */
function placeBelow(direction: Vec3, timeMs: number): LatLon {
  const [x, y, z] = normalize(rotate(conjugate(bodyOrientation('earth', timeMs)), direction));
  return { latDeg: Math.asin(y) / DEG, lonDeg: Math.atan2(-z, x) / DEG };
}

/** Sun and Moon as they appear from the centre of the Earth, km, world axes. */
function apparentSunAndMoon(time: AstroTime): { sun: Vec3; moon: Vec3 } {
  const km = (v: { x: number; y: number; z: number }): Vec3 => scale(eqjToWorld(v), AU_KM);
  return { sun: km(GeoVector(Body.Sun, time, true)), moon: km(GeoMoon(time)) };
}

function nearestToShadowAxis(time: AstroTime): LatLon {
  const { sun, moon } = apparentSunAndMoon(time);
  const axis = normalize(sub(moon, sun));
  const closest = sub(moon, scale(axis, dot(moon, axis)));
  return placeBelow(closest, time.date.getTime());
}

function coveredFractionOfSun(place: LatLon, time: AstroTime): number {
  const timeMs = time.date.getTime();
  const { positionKm } = surfaceFrame('earth', place.latDeg, place.lonDeg, timeMs);
  const observer = sub(positionKm, bodyPosition('earth', timeMs));
  const { sun, moon } = apparentSunAndMoon(time);
  const toSun = sub(sun, observer), toMoon = sub(moon, observer);
  return overlap(
    Math.asin(BODIES.sun.radiusKm / length(toSun)),
    Math.asin(BODIES.moon.radiusKm / length(toMoon)),
    angleBetweenDeg(toSun, toMoon) * DEG,
  );
}

/** Fraction of a disc of radius `a` covered by a disc of radius `b` whose centre is `d` away. */
function overlap(a: number, b: number, d: number): number {
  if (d >= a + b) return 0;
  if (d <= Math.abs(a - b)) return Math.min(1, (b / a) ** 2);
  // Two circular segments, one on each side of the line through the points where the circles cross.
  const x = (d * d + a * a - b * b) / (2 * d);
  const halfChord = Math.sqrt(a * a - x * x);
  const lens = a * a * Math.acos(x / a) + b * b * Math.acos((d - x) / b) - d * halfChord;
  return lens / (Math.PI * a * a);
}

/* ----------------------------------------------------------------------- local */

export interface LocalSolarEclipse {
  kind: EclipseKind;
  /** First and last contact. */
  startMs: number;
  peakMs: number;
  endMs: number;
  /** Largest covered fraction of the Sun's area at this place. */
  obscuration: number;
  /** Altitude of the Sun at `peakMs`. Negative if the Sun rises or sets during the eclipse, before or after the peak. */
  sunAltDeg: number;
  /** Totality, or the "ring of fire" when `kind` is 'annular'. */
  totalStartMs?: number;
  totalEndMs?: number;
}

/**
 * The next solar eclipse seen from a place, including one that is under way at `fromMs`. Eclipses that
 * happen entirely at night are skipped. To step to the following one, pass `endMs`.
 */
export function localSolarEclipse(place: LatLon, fromMs: number): LocalSolarEclipse {
  const observer = new Observer(place.latDeg, place.lonDeg, 0);
  let e = SearchLocalSolarEclipse(toTime(fromMs - DAY_MS), observer);
  while (e.partial_end.time.date.getTime() <= fromMs) {
    e = SearchLocalSolarEclipse(e.peak.time.AddDays(10), observer);
  }
  const peakMs = e.peak.time.date.getTime();
  return {
    kind: e.kind as EclipseKind,
    startMs: e.partial_begin.time.date.getTime(),
    peakMs,
    endMs: e.partial_end.time.date.getTime(),
    obscuration: e.obscuration,
    sunAltDeg: skyPosition('sun', { body: 'earth', ...place }, peakMs).altDeg,
    ...(e.total_begin && e.total_end && {
      totalStartMs: e.total_begin.time.date.getTime(),
      totalEndMs: e.total_end.time.date.getTime(),
    }),
  };
}
