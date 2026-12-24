/**
 * Where every body is and which way it is turned, in the world frame of src/core/types.ts.
 *
 * Positions are GEOMETRIC: where things are at `timeMs`, not where their light says they were.
 * That is what a view from outside must show, and it keeps every pane consistent. See
 * eclipses.ts for what this costs in eclipse timing.
 */
import { Body, HelioVector, GeoMoon, MakeTime, RotateVector, RotationAxis, Rotation_EQD_EQJ, SiderealTime, Vector } from 'astronomy-engine';
import type { AstroTime } from 'astronomy-engine';
import type { BodyId, Quat, Vec3 } from '../core/types';
import { AU_KM, DEG, add, cross, quatFromAxes, raDecToWorld, scale, sub } from '../core/vec';
import { BODIES } from './bodies';

export const ENGINE_BODY: Readonly<Record<BodyId, Body>> = {
  sun: Body.Sun, mercury: Body.Mercury, venus: Body.Venus, earth: Body.Earth, moon: Body.Moon,
  mars: Body.Mars, jupiter: Body.Jupiter, saturn: Body.Saturn, uranus: Body.Uranus, neptune: Body.Neptune,
};

const DAY_MS = 86_400_000;

export const toTime = (timeMs: number): AstroTime => MakeTime(new Date(timeMs));

// Images of the J2000 equatorial axes. Taken from raDecToWorld so that planets and catalogue
// stars can never drift apart.
const EQJ_X = raDecToWorld(0, 0);
const EQJ_Y = raDecToWorld(90, 0);
const EQJ_Z = raDecToWorld(0, 90);

/** Rotate a J2000 equatorial vector (the engine's native frame) into the world frame. */
export const eqjToWorld = (v: { x: number; y: number; z: number }): Vec3 =>
  add(add(scale(EQJ_X, v.x), scale(EQJ_Y, v.y)), scale(EQJ_Z, v.z));

const eqjAuToWorldKm = (v: Vector): Vec3 => scale(eqjToWorld(v), AU_KM);

/* --------------------------------------------------------------------- cache */

/** Everything worked out so far for one instant. */
interface Snapshot {
  time: AstroTime;
  positions: Map<BodyId, Vec3>;
  orientations: Map<BodyId, Quat>;
}

/**
 * A frame asks for the same bodies at the same instant many times over (layers x panes), so results
 * are remembered per instant. A handful of instants is enough: the clock's, plus a few that a
 * star trail or a "jump to" preview may use in between.
 */
const MAX_SNAPSHOTS = 16;
const snapshots = new Map<number, Snapshot>();

function snapshotAt(timeMs: number): Snapshot {
  const known = snapshots.get(timeMs);
  if (known) return known;
  if (snapshots.size >= MAX_SNAPSHOTS) {
    // Maps iterate in insertion order: the first key is the oldest.
    for (const oldest of snapshots.keys()) { snapshots.delete(oldest); break; }
  }
  const fresh: Snapshot = { time: toTime(timeMs), positions: new Map(), orientations: new Map() };
  snapshots.set(timeMs, fresh);
  return fresh;
}

/* ----------------------------------------------------------------- positions */

/** Centre of a body, km, world frame (origin = centre of the Sun). */
export function bodyPosition(body: BodyId, timeMs: number): Vec3 {
  const { time, positions } = snapshotAt(timeMs);
  let position = positions.get(body);
  if (!position) {
    position = body === 'moon'
      ? add(bodyPosition('earth', timeMs), eqjAuToWorldKm(GeoMoon(time)))
      : eqjAuToWorldKm(HelioVector(ENGINE_BODY[body], time));
    positions.set(body, position);
  }
  return position;
}

/** Position relative to the parent, bypassing the cache (orbit paths need hundreds of instants once). */
function relativeToParent(body: BodyId, timeMs: number): Vec3 {
  const time = toTime(timeMs);
  return eqjAuToWorldKm(body === 'moon' ? GeoMoon(time) : HelioVector(ENGINE_BODY[body], time));
}

/**
 * One orbit as a closed line of `samples` points (last = first), in km relative to the centre of the
 * parent, from half a period before `timeMs` to half a period after it. The point at index
 * `Math.floor(samples / 2)` is the body's position at `timeMs`, exactly.
 *
 * These are real positions, not an ideal ellipse, so after one period a body does not return to quite
 * the same spot (the Moon misses by a few thousand km). That gap is spread over the far side of the orbit.
 */
export function orbitPath(body: BodyId, timeMs: number, samples: number): Vec3[] {
  const { parent, orbitalPeriodDays } = BODIES[body];
  if (!parent) return [];
  const count = Math.min(4096, Math.max(9, Math.floor(samples) || 0));
  const middle = Math.floor(count / 2);
  // Runs from -0.5 to 0.5 and is exactly 0 at `middle`, also when `count` is even.
  const phase = (i: number): number =>
    (i <= middle ? (i - middle) / (2 * middle) : (i - middle) / (2 * (count - 1 - middle)));

  const points = Array.from({ length: count }, (_, i) =>
    relativeToParent(body, timeMs + phase(i) * orbitalPeriodDays * DAY_MS));
  const gap = sub(points[count - 1], points[0]);
  // The cube keeps the correction negligible around the body itself.
  return points.map((p, i) => sub(p, scale(gap, 4 * phase(i) ** 3)));
}

/* -------------------------------------------------------------- orientations */

/** Rotation from the body-fixed frame (north pole +Y, lon 0 +X, lon 90° E -Z) to the world frame. */
export function bodyOrientation(body: BodyId, timeMs: number): Quat {
  const { time, orientations } = snapshotAt(timeMs);
  let orientation = orientations.get(body);
  if (!orientation) {
    const { north, meridian } = body === 'earth' ? earthAxes(time) : iauAxes(body, time);
    orientation = quatFromAxes(meridian, north, cross(meridian, north));
    orientations.set(body, orientation);
  }
  return orientation;
}

interface Axes { north: Vec3; /** Where lat 0 / lon 0 points. */ meridian: Vec3 }

/**
 * Earth: precession and nutation of the axis plus apparent sidereal time, the same ingredients as the
 * engine's Horizon(). (The engine's RotationAxis(Earth) measures spin from an ill-defined node.)
 */
function earthAxes(time: AstroTime): Axes {
  const ofDateToJ2000 = Rotation_EQD_EQJ(time);
  const toWorld = (x: number, y: number, z: number): Vec3 =>
    eqjToWorld(RotateVector(ofDateToJ2000, new Vector(x, y, z, time)));
  const greenwich = SiderealTime(time) * 15 * DEG;
  return { north: toWorld(0, 0, 1), meridian: toWorld(Math.cos(greenwich), Math.sin(greenwich), 0) };
}

/** Everything else: the IAU rotation model (pole direction + prime meridian angle W). */
function iauAxes(body: BodyId, time: AstroTime): Axes {
  const axis = RotationAxis(ENGINE_BODY[body], time);
  const north = eqjToWorld(axis.north);
  // W is counted eastwards from the point where the body's equator crosses the J2000 equator.
  const ra = axis.ra * 15 * DEG;
  const node = eqjToWorld({ x: -Math.sin(ra), y: Math.cos(ra), z: 0 });
  const w = (axis.spin % 360) * DEG;
  return { north, meridian: add(scale(node, Math.cos(w)), scale(cross(north, node), Math.sin(w))) };
}
