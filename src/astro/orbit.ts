/** Distances, speeds and turning points of the Earth's and the Moon's orbit. */
import {
  ApsisKind, Body, GeoMoon, HelioVector, NextLunarApsis, NextPlanetApsis, SearchLunarApsis, SearchPlanetApsis,
  type Apsis,
} from 'astronomy-engine';
import { AU_KM } from '../core/vec';
import { toTime } from './ephemeris';

export type OrbitingBody = 'earth' | 'moon';

export interface OrbitPoint { ms: number; km: number }

export interface OrbitState {
  /** Between the centres: Earth to Sun, or Moon to Earth. */
  distanceKm: number;
  /** Relative to the Sun, or to the Earth. */
  speedKmS: number;
  /** How far from a circle: 0 = circle. A long-term average, see MEAN_ECCENTRICITY. */
  eccentricity: number;
  /** Perihelion or perigee, the one closest in time, past or future. */
  nearest: OrbitPoint;
  /** Aphelion or apogee, the one closest in time, past or future. */
  farthest: OrbitPoint;
  /** Progress in time from one nearest point to the next: 0 nearest, 0.5 farthest, 1 nearest again. */
  position: number;
}

/**
 * The pull of the Sun keeps reshaping the Moon's orbit, between about 0.03 and 0.08 within a year, so a value for one
 * instant would say more about that moment than about the orbit.
 */
const MEAN_ECCENTRICITY: Readonly<Record<OrbitingBody, number>> = { earth: 0.0167, moon: 0.0549 };

const DAY_MS = 86_400_000;
/** Long enough to be sure of a turning point of each kind on either side. */
const LOOK_BACK_DAYS: Readonly<Record<OrbitingBody, number>> = { earth: 400, moon: 45 };

interface TurningPoint extends OrbitPoint { isNearest: boolean }

/** The turning points around the last instant asked for: searching is too slow to repeat for every frame. */
const known: Partial<Record<OrbitingBody, TurningPoint[]>> = {};

function turningPoints(body: OrbitingBody, timeMs: number): TurningPoint[] {
  const cached = known[body];
  if (cached && timeMs >= cached[1]!.ms && timeMs < cached[2]!.ms) return cached;

  const start = toTime(timeMs - LOOK_BACK_DAYS[body] * DAY_MS);
  const next = (apsis: Apsis): Apsis => (body === 'moon' ? NextLunarApsis(apsis) : NextPlanetApsis(Body.Earth, apsis));
  let apsis = body === 'moon' ? SearchLunarApsis(start) : SearchPlanetApsis(Body.Earth, start);
  // Two before the instant and two after it: the closest of each kind must be among them.
  let points: TurningPoint[] = [];
  while (points.length < 4 || points[2]!.ms <= timeMs) {
    points = [...points, {
      ms: apsis.time.date.getTime(), km: apsis.dist_km, isNearest: apsis.kind === ApsisKind.Pericenter,
    }].slice(-4);
    apsis = next(apsis);
  }
  known[body] = points;
  return points;
}

const relativePositionAu = (body: OrbitingBody, timeMs: number): { x: number; y: number; z: number } =>
  (body === 'moon' ? GeoMoon(toTime(timeMs)) : HelioVector(Body.Earth, toTime(timeMs)));

export function orbitState(body: OrbitingBody, timeMs: number): OrbitState {
  const points = turningPoints(body, timeMs);
  const closest = (isNearest: boolean): OrbitPoint => {
    const [{ ms, km }] = points.filter((p) => p.isNearest === isNearest)
      .sort((a, b) => Math.abs(a.ms - timeMs) - Math.abs(b.ms - timeMs)) as [TurningPoint];
    return { ms, km };
  };

  const [, before, after] = points as [TurningPoint, TurningPoint, TurningPoint, TurningPoint];
  const half = (timeMs - before.ms) / (after.ms - before.ms) / 2;

  const here = relativePositionAu(body, timeMs);
  const stepS = 600;
  const from = relativePositionAu(body, timeMs - stepS * 1000), to = relativePositionAu(body, timeMs + stepS * 1000);
  return {
    distanceKm: Math.hypot(here.x, here.y, here.z) * AU_KM,
    speedKmS: (Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) * AU_KM) / (2 * stepS),
    eccentricity: MEAN_ECCENTRICITY[body],
    nearest: closest(true),
    farthest: closest(false),
    position: before.isNearest ? half : 0.5 + half,
  };
}
