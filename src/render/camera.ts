/**
 * From a viewpoint and a time to a camera. Pure functions in double precision, no Three.js.
 *
 * A camera looks along its local -Z axis, with +X to the right and +Y up.
 */
import { BODIES, bodyOrientation, bodyPosition, directionToAzAlt, surfaceFrame, type SurfaceFrame } from '../astro';
import {
  add, cross, DEG, dot, latLonToBody, length, LY_KM, multiply, normalize, quatFromAxes, rotate, scale, sub,
} from '../core/vec';
import type { BodyId, OrbitView, Quat, StarsView, SurfaceView, Vec3, Viewpoint } from '../core/types';
import { GALACTIC_CENTRE_KM, GALAXY_ORIENTATION } from './galaxy-frame';

export interface Pose {
  /** World frame. */
  positionKm: Vec3;
  /** Camera axes -> world. */
  orientation: Quat;
  fovDeg: number;
  /** Where the camera stands; only for surface views. */
  surface: (SurfaceFrame & { body: 'earth' | 'moon' }) | null;
}

export interface LookAngles { lookAzDeg: number; lookAltDeg: number }

const EYE_HEIGHT_KM = 0.002;
const IDENTITY: Quat = [0, 0, 0, 1];
const ECLIPTIC_NORTH: Vec3 = [0, 1, 0];

export const clamp = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x));
/** Into [-180, 180). */
export const wrapDeg = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;

/* ------------------------------------------------------------------ circling */

/** Camera that circles a centre in the frame of `latLonToBody` and looks at it, reference +Y up. */
export function circlingOrientation(azimuthDeg: number, elevationDeg: number): Quat {
  const back = latLonToBody(elevationDeg, azimuthDeg);
  const az = azimuthDeg * DEG;
  // Derived from the angles, not from `back`, so that it stays defined above the poles.
  const right: Vec3 = [-Math.sin(az), 0, -Math.cos(az)];
  return quatFromAxes(right, cross(back, right), back);
}

/** Reference frame of an orbit view, as a rotation into the world frame. */
export function orbitFrame(target: BodyId, frame: OrbitView['frame'], timeMs: number): Quat {
  if (frame === 'body') return bodyOrientation(target, timeMs);
  if (frame === 'inertial' || target === 'sun') return IDENTITY;
  const toSun = scale(bodyPosition(target, timeMs), -1);
  const x = normalize([toSun[0], 0, toSun[2]]);
  return quatFromAxes(x, ECLIPTIC_NORTH, cross(x, ECLIPTIC_NORTH));
}

/** The orbit view of `target` that has its camera at the given position. */
export function orbitViewFrom(
  positionKm: Vec3, target: BodyId, frame: OrbitView['frame'], fovDeg: number, timeMs: number,
): OrbitView {
  const q = orbitFrame(target, frame, timeMs);
  const offset = sub(positionKm, bodyPosition(target, timeMs));
  const distanceKm = length(offset);
  const local: Vec3 = [dot(offset, rotate(q, [1, 0, 0])), dot(offset, rotate(q, [0, 1, 0])), dot(offset, rotate(q, [0, 0, 1]))];
  return {
    kind: 'orbit', target, frame, fovDeg, distanceKm,
    azimuthDeg: Math.atan2(-local[2], local[0]) / DEG,
    elevationDeg: Math.asin(clamp(local[1] / (distanceKm || 1), -1, 1)) / DEG,
  };
}

/* ------------------------------------------------------------- on the ground */

/** Upright camera for a compass azimuth and an altitude. Well defined at the zenith too. */
export function lookOrientation(ground: Pick<SurfaceFrame, 'east' | 'north' | 'up'>, look: LookAngles): Quat {
  const az = look.lookAzDeg * DEG, alt = look.lookAltDeg * DEG;
  const horizontal = add(scale(ground.north, Math.cos(az)), scale(ground.east, Math.sin(az)));
  const right = sub(scale(ground.east, Math.cos(az)), scale(ground.north, Math.sin(az)));
  const forward = add(scale(horizontal, Math.cos(alt)), scale(ground.up, Math.sin(alt)));
  return quatFromAxes(right, cross(right, forward), scale(forward, -1));
}

/** Where a surface view looks right now, with `track` resolved. */
export function lookAngles(view: SurfaceView, timeMs: number): LookAngles {
  if (!view.track || view.track === view.body) return view;
  const ground = surfaceFrame(view.body, view.latDeg, view.lonDeg, timeMs);
  const { azDeg, altDeg } = directionToAzAlt(ground, sub(bodyPosition(view.track, timeMs), ground.positionKm));
  return { lookAzDeg: azDeg, lookAltDeg: altDeg };
}

/* ----------------------------------------------------- the stars from outside */

/** Views from so far away that the Sun and its planets are a single point. */
export const isBeyondSolarSystem = (view: Viewpoint): boolean => view.kind === 'galaxy' || view.kind === 'stars';

/** Reference frame of a stars view, as a rotation into the world frame. */
export function starsFrame(view: Pick<StarsView, 'frame' | 'latDeg' | 'lonDeg'>, timeMs: number): Quat {
  if (view.frame === 'horizon') {
    const { north, up, east } = surfaceFrame('earth', view.latDeg, view.lonDeg, timeMs);
    return quatFromAxes(north, up, east);
  }
  // Towards the vernal equinox, where the plane of the equator and the plane of the Earth's orbit cross.
  const pole = rotate(bodyOrientation('earth', timeMs), [0, 1, 0]), equinox = normalize(cross(pole, ECLIPTIC_NORTH));
  return quatFromAxes(equinox, pole, cross(equinox, pole));
}

/** A camera at `distanceLy` that looks at the Earth. */
export const aroundEarth = (orientation: Quat, distanceLy: number, fovDeg: number, timeMs: number): Pose => ({
  positionKm: add(bodyPosition('earth', timeMs), scale(rotate(orientation, [0, 0, 1]), distanceLy * LY_KM)),
  orientation, fovDeg, surface: null,
});

/* ---------------------------------------------------------------- everything */

export function cameraPose(view: Viewpoint, timeMs: number): Pose {
  switch (view.kind) {
    case 'orbit': {
      const frame = orbitFrame(view.target, view.frame, timeMs);
      const offset = scale(rotate(frame, latLonToBody(view.elevationDeg, view.azimuthDeg)), view.distanceKm);
      return {
        positionKm: add(bodyPosition(view.target, timeMs), offset),
        orientation: multiply(frame, circlingOrientation(view.azimuthDeg, view.elevationDeg)),
        fovDeg: view.fovDeg,
        surface: null,
      };
    }
    case 'surface': {
      const ground = surfaceFrame(view.body, view.latDeg, view.lonDeg, timeMs);
      return {
        positionKm: add(ground.positionKm, scale(ground.up, EYE_HEIGHT_KM)),
        orientation: lookOrientation(ground, lookAngles(view, timeMs)),
        fovDeg: view.fovDeg,
        surface: { ...ground, body: view.body },
      };
    }
    case 'free':
      return { positionKm: view.positionKm, orientation: view.orientation, fovDeg: view.fovDeg, surface: null };
    case 'galaxy': {
      const direction = rotate(GALAXY_ORIENTATION, latLonToBody(view.elevationDeg, view.azimuthDeg));
      return {
        positionKm: add(GALACTIC_CENTRE_KM, scale(direction, view.distanceLy * LY_KM)),
        orientation: multiply(GALAXY_ORIENTATION, circlingOrientation(view.azimuthDeg, view.elevationDeg)),
        fovDeg: view.fovDeg,
        surface: null,
      };
    }
    case 'stars': {
      const orientation = multiply(starsFrame(view, timeMs), circlingOrientation(view.azimuthDeg, view.elevationDeg));
      return aroundEarth(orientation, view.distanceLy, view.fovDeg, timeMs);
    }
  }
}

/* -------------------------------------------------------------------- limits */

export const LIMITS = {
  surfaceFovDeg: [0.3, 100],
  /** Altitude above the ground, in body radii. */
  orbitMinAltitude: 0.04,
  orbitMaxKm: 3e10,
  galaxyLy: [1_000, 600_000],
  starsLy: [1, 200_000],
} as const;

/** Exponential zoom of the height above the ground, so that the last kilometres are as smooth as the first million. */
export function zoomOrbit(view: OrbitView, factor: number): OrbitView {
  const radius = BODIES[view.target].radiusKm;
  const altitude = clamp((view.distanceKm - radius) * factor, radius * LIMITS.orbitMinAltitude, LIMITS.orbitMaxKm);
  return { ...view, distanceKm: radius + altitude };
}

/** Links and tours are written by hand: keep impossible values from producing a broken picture. */
export const isUsablePose = (pose: Pose): boolean =>
  [...pose.positionKm, ...pose.orientation, pose.fovDeg].every(Number.isFinite) && pose.fovDeg > 0 && pose.fovDeg < 180;
