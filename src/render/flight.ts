/**
 * Camera flights between any two viewpoints. Pure maths: pose(from, to, progress).
 *
 * Every pose is described as circling a body ("focus"): distance, two angles, and a residual
 * rotation for cameras that do not look straight at that body. Flying to another body moves the
 * focus along the line between the two while zooming out and in again, on the path of van Wijk and
 * Nuij, "Smooth and efficient zooming and panning" (2003). It feels equally fast at every scale,
 * which matters when one end is a city and the other is Saturn.
 */
import { BODIES, bodyPosition } from '../astro';
import { add, angleBetweenDeg, conjugate, DEG, latLonToBody, length, multiply, rotate, scale, sub } from '../core/vec';
import { BODY_IDS, type BodyId, type Quat, type StarsView, type Vec3, type Viewpoint } from '../core/types';
import {
  aroundEarth, cameraPose, circlingOrientation, clamp, lookAngles, orbitViewFrom, starsFrame, wrapDeg, type Pose,
} from './camera';

/** A moving starting point: evaluated at the current time, so that a running clock does not leave it behind. */
export type PoseSource = (timeMs: number) => Pose;

/** Keep a frozen pose at rest relative to a body. */
export function anchoredPose(pose: Pose, body: BodyId, timeMs: number): PoseSource {
  const offset = sub(pose.positionKm, bodyPosition(body, timeMs));
  return (t) => ({ ...pose, positionKm: add(bodyPosition(body, t), offset), surface: null });
}

/** The body whose surface is nearest, in units of its own radius: the one that fills the view. */
export function dominantBody(positionKm: Vec3, timeMs: number): BodyId {
  let best: BodyId = 'sun', bestRatio = Infinity;
  for (const id of BODY_IDS) {
    const ratio = length(sub(positionKm, bodyPosition(id, timeMs))) / BODIES[id].radiusKm;
    if (ratio < bestRatio) { best = id; bestRatio = ratio; }
  }
  return best;
}

export function focusOf(view: Viewpoint, timeMs: number): BodyId {
  if (view.kind === 'orbit') return view.target;
  if (view.kind === 'surface') return view.body;
  if (view.kind === 'stars') return 'earth';
  if (view.kind === 'free') return dominantBody(view.positionKm, timeMs);
  return 'sun';
}

export const smootherstep = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

export function slerp(a: Quat, b: Quat, t: number): Quat {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = cos < 0 ? -1 : 1;
  cos *= sign;
  let wa = 1 - t, wb = t;
  if (cos < 0.9995) {
    const angle = Math.acos(cos), sin = Math.sin(angle);
    wa = Math.sin((1 - t) * angle) / sin;
    wb = Math.sin(t * angle) / sin;
  }
  const q = a.map((v, i) => v * wa + b[i] * sign * wb);
  const n = Math.hypot(...q);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

interface ZoomPath { /** Perceived length. */ length: number; at(e: number): { moved: number; distance: number } }

/** Move a focus by `gap` while the viewing distance goes from w0 to w1. `moved` runs from 0 to 1. */
export function zoomPath(gap: number, w0: number, w1: number): ZoomPath {
  const rho = 1.3;
  if (gap < 1e-6 * Math.min(w0, w1)) {
    const k = Math.log(w1 / w0);
    return { length: Math.abs(k) / rho, at: (e) => ({ moved: e, distance: w0 * Math.exp(k * e) }) };
  }
  const r2 = rho * rho;
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * gap * gap) / (2 * w0 * r2 * gap);
  const b1 = (w1 * w1 - w0 * w0 - r2 * r2 * gap * gap) / (2 * w1 * r2 * gap);
  const start = -Math.asinh(b0), end = -Math.asinh(b1);
  const s = (end - start) / rho;
  return {
    length: s,
    at: (e) => {
      const x = start + rho * s * e;
      return {
        moved: clamp(w0 / (r2 * gap) * (Math.cosh(start) * Math.tanh(x) - Math.sinh(start)), 0, 1),
        distance: w0 * Math.cosh(start) / Math.cosh(x),
      };
    },
  };
}

const LOOK_AT_FOCUS: Quat = [0, 0, 0, 1];

interface Circling { distanceKm: number; azimuthDeg: number; elevationDeg: number; residual: Quat }

function describe(pose: Pose, focus: BodyId, timeMs: number): Circling {
  const { distanceKm, azimuthDeg, elevationDeg } = orbitViewFrom(pose.positionKm, focus, 'inertial', pose.fovDeg, timeMs);
  const residual = multiply(conjugate(circlingOrientation(azimuthDeg, elevationDeg)), pose.orientation);
  return { distanceKm, azimuthDeg, elevationDeg, residual };
}

/** Milliseconds that suit the length of the trip. */
export function flightDuration(from: Pose, fromFocus: BodyId, to: Pose, toFocus: BodyId, timeMs: number): number {
  const gap = length(sub(bodyPosition(toFocus, timeMs), bodyPosition(fromFocus, timeMs)));
  const d0 = length(sub(from.positionKm, bodyPosition(fromFocus, timeMs)));
  const d1 = length(sub(to.positionKm, bodyPosition(toFocus, timeMs)));
  return clamp(1200 + 220 * zoomPath(gap, d0, d1).length, 1200, 4500);
}

/** Pose part-way; `e` is the eased progress from 0 to 1. Exact at both ends. */
export function flightPose(from: Pose, fromFocus: BodyId, to: Pose, toFocus: BodyId, e: number, timeMs: number): Pose {
  if (e <= 0) return from;
  if (e >= 1) return to;
  const a = describe(from, fromFocus, timeMs), b = describe(to, toFocus, timeMs);
  const start = bodyPosition(fromFocus, timeMs), gap = sub(bodyPosition(toFocus, timeMs), start);
  const { moved, distance } = zoomPath(length(gap), a.distanceKm, b.distanceKm).at(e);

  const azimuth = a.azimuthDeg + wrapDeg(b.azimuthDeg - a.azimuthDeg) * e;
  const elevation = a.elevationDeg + (b.elevationDeg - a.elevationDeg) * e;

  // Rise above the ground on the way from one place to another, and look down at it meanwhile.
  const turn = angleBetweenDeg(latLonToBody(a.elevationDeg, a.azimuthDeg), latLonToBody(b.elevationDeg, b.azimuthDeg));
  const radius = BODIES[toFocus].radiusKm;
  const nearness = Math.min(1, (1.5 * radius / Math.min(a.distanceKm, b.distanceKm)) ** 2);
  const overTheTop = fromFocus === toFocus ? nearness * Math.min(1, turn / 40) : 0;
  const climb = 0.9 * radius * overTheTop * Math.sin(Math.PI * e);

  // Half-way the camera looks at the globe it circles; short hops across the ground need not look down.
  const direct = slerp(a.residual, b.residual, 0.5);
  const middle = fromFocus === toFocus ? slerp(direct, LOOK_AT_FOCUS, overTheTop) : LOOK_AT_FOCUS;
  const residual = e < 0.5
    ? slerp(a.residual, middle, smootherstep(2 * e))
    : slerp(middle, b.residual, smootherstep(2 * e - 1));
  const focus = add(start, scale(gap, moved));
  return {
    positionKm: add(focus, scale(latLonToBody(elevation, azimuth), distance + climb)),
    orientation: multiply(circlingOrientation(azimuth, elevation), residual),
    fovDeg: Math.exp(Math.log(from.fovDeg) * (1 - e) + Math.log(to.fovDeg) * e),
    surface: null,
  };
}

/**
 * Some flights never leave the family of the target view, e.g. turning the head on the same spot.
 * Blending the parameters then keeps ground, sky and labels alive on the way.
 */
export function blendViews(from: Viewpoint, to: Viewpoint, e: number, timeMs: number): Viewpoint | null {
  const mix = (a: number, b: number): number => a + (b - a) * e;
  const mixLog = (a: number, b: number): number => Math.exp(mix(Math.log(a), Math.log(b)));
  if (from.kind === 'surface' && to.kind === 'surface') {
    if (from.body !== to.body || from.latDeg !== to.latDeg || from.lonDeg !== to.lonDeg) return null;
    const a = lookAngles(from, timeMs), b = lookAngles(to, timeMs);
    return {
      ...to, track: undefined, fovDeg: mixLog(from.fovDeg, to.fovDeg),
      lookAzDeg: a.lookAzDeg + wrapDeg(b.lookAzDeg - a.lookAzDeg) * e,
      lookAltDeg: mix(a.lookAltDeg, b.lookAltDeg),
    };
  }
  if ((from.kind === 'orbit' && to.kind === 'orbit' && from.target === to.target && from.frame === to.frame)) {
    return {
      ...to, fovDeg: mixLog(from.fovDeg, to.fovDeg), distanceKm: mixLog(from.distanceKm, to.distanceKm),
      azimuthDeg: from.azimuthDeg + wrapDeg(to.azimuthDeg - from.azimuthDeg) * e,
      elevationDeg: mix(from.elevationDeg, to.elevationDeg),
    };
  }
  if (from.kind === 'galaxy' && to.kind === 'galaxy') {
    return {
      ...to, fovDeg: mixLog(from.fovDeg, to.fovDeg), distanceLy: mixLog(from.distanceLy, to.distanceLy),
      azimuthDeg: from.azimuthDeg + wrapDeg(to.azimuthDeg - from.azimuthDeg) * e,
      elevationDeg: mix(from.elevationDeg, to.elevationDeg),
    };
  }
  return null;
}

/**
 * Between two views of the stars. The horizon swings from one place to the other, and the camera stays
 * turned to the Earth. The view is what to draw; the pose is where to draw it from, because between two
 * frames of reference the camera also rolls.
 */
export function blendStars(from: StarsView, to: StarsView, e: number, timeMs: number): { view: StarsView; pose: Pose } {
  const mix = (a: number, b: number): number => a + (b - a) * e;
  const mixLog = (a: number, b: number): number => Math.exp(mix(Math.log(a), Math.log(b)));
  const place = { latDeg: mix(from.latDeg, to.latDeg), lonDeg: wrapDeg(from.lonDeg + wrapDeg(to.lonDeg - from.lonDeg) * e) };
  const view: StarsView = {
    ...to, ...place, distanceLy: mixLog(from.distanceLy, to.distanceLy), fovDeg: mixLog(from.fovDeg, to.fovDeg),
    azimuthDeg: from.azimuthDeg + wrapDeg(to.azimuthDeg - from.azimuthDeg) * e,
    elevationDeg: mix(from.elevationDeg, to.elevationDeg),
  };
  if (from.frame === to.frame) return { view, pose: cameraPose(view, timeMs) };

  const orientation = slerp(
    cameraPose({ ...from, ...place }, timeMs).orientation, cameraPose({ ...to, ...place }, timeMs).orientation, e,
  );
  const back = rotate(conjugate(starsFrame(view, timeMs)), rotate(orientation, [0, 0, 1]));
  return {
    view: { ...view, azimuthDeg: Math.atan2(-back[2], back[0]) / DEG, elevationDeg: Math.asin(clamp(back[1], -1, 1)) / DEG },
    pose: aroundEarth(orientation, view.distanceLy, view.fovDeg, timeMs),
  };
}
