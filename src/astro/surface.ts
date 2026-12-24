/** Standing on the ground: local directions, where things appear in the sky, rising and setting. */
import { Observer, SearchHourAngle, SearchRiseSet } from 'astronomy-engine';
import type { AstroTime } from 'astronomy-engine';
import type { BodyId, Vec3 } from '../core/types';
import { DEG, add, dot, latLonToBody, length, rotate, sub } from '../core/vec';
import { BODIES, FLATTENING } from './bodies';
import { ENGINE_BODY, bodyOrientation, bodyPosition, toTime } from './ephemeris';

export interface LatLon { latDeg: number; lonDeg: number }
export interface SkyObserver extends LatLon { body: 'earth' | 'moon' }

/** A spot on the ground with its compass directions, all in the world frame. */
export interface SurfaceFrame {
  /** Measured from the centre of the Sun, like every world position. */
  positionKm: Vec3;
  /** Unit vectors. */
  east: Vec3;
  north: Vec3;
  up: Vec3;
}

/**
 * Latitudes on Earth are geodetic (WGS84), as on any map or GPS, so "up" is perpendicular to the
 * slightly flattened ground. The Moon is a sphere.
 */
export function surfaceFrame(body: 'earth' | 'moon', latDeg: number, lonDeg: number, timeMs: number): SurfaceFrame {
  const lat = latDeg * DEG, lon = lonDeg * DEG;
  const up = latLonToBody(latDeg, lonDeg);
  const east: Vec3 = [-Math.sin(lon), 0, -Math.cos(lon)];
  const north: Vec3 = [-Math.sin(lat) * Math.cos(lon), Math.cos(lat), Math.sin(lat) * Math.sin(lon)];

  // Point of the ellipsoid whose surface normal is `up`.
  const equatorial = BODIES[body].radiusKm;
  const squash = (1 - FLATTENING[body]) ** 2;
  const n = equatorial / Math.sqrt(Math.cos(lat) ** 2 + squash * Math.sin(lat) ** 2);
  const ground: Vec3 = [n * up[0], n * squash * up[1], n * up[2]];

  const q = bodyOrientation(body, timeMs);
  return {
    positionKm: add(bodyPosition(body, timeMs), rotate(q, ground)),
    east: rotate(q, east),
    north: rotate(q, north),
    up: rotate(q, up),
  };
}

/** Compass azimuth (0 = N, 90 = E, range 0..360) and altitude of a world-frame direction of any length. */
export function directionToAzAlt(
  frame: Pick<SurfaceFrame, 'east' | 'north' | 'up'>, dir: Vec3,
): { azDeg: number; altDeg: number } {
  const e = dot(dir, frame.east), n = dot(dir, frame.north), u = dot(dir, frame.up);
  return { azDeg: (Math.atan2(e, n) / DEG + 360) % 360, altDeg: Math.atan2(u, Math.hypot(e, n)) / DEG };
}

export interface SkyPosition { azDeg: number; altDeg: number; distanceKm: number; angularDiameterDeg: number }

/** Where the centre of a body stands in the sky of an observer on the ground. No refraction. */
export function skyPosition(body: BodyId, observer: SkyObserver, timeMs: number): SkyPosition {
  const frame = surfaceFrame(observer.body, observer.latDeg, observer.lonDeg, timeMs);
  const toBody = sub(bodyPosition(body, timeMs), frame.positionKm);
  const distanceKm = length(toBody);
  return {
    ...directionToAzAlt(frame, toBody),
    distanceKm,
    angularDiameterDeg: 2 * Math.asin(Math.min(1, BODIES[body].radiusKm / distanceKm)) / DEG,
  };
}

export interface RiseSet {
  riseMs: number | null;
  /** Highest point, when the body crosses the meridian. */
  transitMs: number | null;
  setMs: number | null;
  /** Altitude of the centre at transit, without refraction. */
  transitAltDeg: number | null;
}

/**
 * The passage across the sky whose highest point is nearest to `timeMs`: the rise before it, the
 * transit, and the set after it. For the Sun that is simply "today" in local solar time. The three
 * always belong together (rise < transit < set), which a calendar day cannot promise: on some days
 * the Moon does not rise at all.
 *
 * If both are null the body stays up all day (`transitAltDeg` positive: polar day) or down all day
 * (negative: polar night). Near the poles just one can be null, when such a period begins or ends.
 * Everything is null for the Earth itself.
 *
 * Rise and set follow the almanac convention: upper edge on the horizon, with standard refraction.
 */
export function riseSet(body: BodyId, place: LatLon, timeMs: number): RiseSet {
  if (body === 'earth') return { riseMs: null, transitMs: null, setMs: null, transitAltDeg: null };
  const target = ENGINE_BODY[body];
  const observer = new Observer(place.latDeg, place.lonDeg, 0);
  const meridian = (hourAngle: number, from: AstroTime, direction: 1 | -1): AstroTime =>
    SearchHourAngle(target, observer, hourAngle, from, direction).time;

  const now = toTime(timeMs);
  const next = meridian(0, now, 1), previous = meridian(0, now, -1);
  const transit = next.ut - now.ut <= now.ut - previous.ut ? next : previous;
  const lowBefore = meridian(12, transit, -1), lowAfter = meridian(12, transit, 1);

  const rise = SearchRiseSet(target, observer, 1, lowBefore, transit.ut - lowBefore.ut);
  const set = SearchRiseSet(target, observer, -1, transit, lowAfter.ut - transit.ut);
  const transitMs = transit.date.getTime();
  return {
    riseMs: rise?.date.getTime() ?? null,
    transitMs,
    setMs: set?.date.getTime() ?? null,
    transitAltDeg: skyPosition(body, { body: 'earth', ...place }, transitMs).altDeg,
  };
}
