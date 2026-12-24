/** What a drag, a pinch or a key does to a viewpoint. Pure: view in, view out. */
import { BODIES, bodyPosition } from '../astro';
import { add, DEG, length, multiply, rotate, scale, sub } from '../core/vec';
import { BODY_IDS, type BodyId, type FreeView, type OrbitView, type Quat, type Vec3, type Viewpoint } from '../core/types';
import { clamp, LIMITS, lookAngles, wrapDeg, zoomOrbit } from './camera';

/** Turn a view as if grabbing what is under the pointer. `degPerPx` is the angular size of a pixel. */
export function drag(view: Viewpoint, dxPx: number, dyPx: number, degPerPx: number, timeMs: number): Viewpoint {
  switch (view.kind) {
    case 'orbit': {
      // Near the ground the same pixels cover far fewer degrees of longitude.
      const altitude = view.distanceKm / BODIES[view.target].radiusKm - 1;
      return turn(view, dxPx, dyPx, Math.min(0.35, degPerPx * clamp(altitude, 0.01, 8)));
    }
    case 'galaxy':
    case 'stars': return turn(view, dxPx, dyPx, 0.3);
    case 'surface': {
      const look = lookAngles(view, timeMs);
      const stretch = 1 / Math.max(0.15, Math.cos(look.lookAltDeg * DEG));
      return {
        ...view,
        track: undefined,
        lookAzDeg: (look.lookAzDeg - dxPx * degPerPx * stretch + 720) % 360,
        lookAltDeg: clamp(look.lookAltDeg + dyPx * degPerPx, -90, 90),
      };
    }
    case 'free': {
      const yaw = axisAngle([0, 1, 0], dxPx * degPerPx), pitch = axisAngle([1, 0, 0], dyPx * degPerPx);
      return { ...view, orientation: normalizeQuat(multiply(view.orientation, multiply(yaw, pitch))) };
    }
  }
}

const turn = <V extends { azimuthDeg: number; elevationDeg: number }>(view: V, dx: number, dy: number, degPerPx: number): V => ({
  ...view,
  azimuthDeg: wrapDeg(view.azimuthDeg - dx * degPerPx),
  elevationDeg: clamp(view.elevationDeg + dy * degPerPx, -90, 90),
});

/** factor < 1 comes closer. */
export function zoom(view: Exclude<Viewpoint, FreeView>, factor: number): Viewpoint {
  switch (view.kind) {
    case 'orbit': return zoomOrbit(view, factor);
    case 'surface': return { ...view, fovDeg: clamp(view.fovDeg * factor, ...LIMITS.surfaceFovDeg) };
    case 'galaxy': return { ...view, distanceLy: clamp(view.distanceLy * factor, ...LIMITS.galaxyLy) };
    case 'stars': return { ...view, distanceLy: clamp(view.distanceLy * factor, ...LIMITS.starsLy) };
  }
}

/** Move a free camera along its own axes; one unit of `move` is the distance to the nearest ground. */
export function glide(view: FreeView, move: Vec3, timeMs: number): FreeView {
  const { body, altitudeKm } = nearestGround(view.positionKm, timeMs);
  const step = scale(rotate(view.orientation, move), Math.max(altitudeKm, 1));
  let positionKm = add(view.positionKm, step);
  // Never fly into the ground.
  const centre = bodyPosition(body, timeMs), offset = sub(positionKm, centre);
  const floor = BODIES[body].radiusKm * (1 + LIMITS.orbitMinAltitude);
  if (length(offset) < floor) positionKm = add(centre, scale(offset, floor / length(offset)));
  return { ...view, positionKm };
}

export function nearestGround(positionKm: Vec3, timeMs: number): { body: BodyId; altitudeKm: number } {
  let body: BodyId = 'sun', altitudeKm = Infinity;
  for (const id of BODY_IDS) {
    const altitude = length(sub(positionKm, bodyPosition(id, timeMs))) - BODIES[id].radiusKm;
    if (altitude < altitudeKm) { body = id; altitudeKm = altitude; }
  }
  return { body, altitudeKm };
}

/** A good distance and lighting to meet a body for the first time. */
export function portraitOf(body: BodyId): OrbitView {
  const radii = body === 'saturn' ? 8 : 4.5;
  return {
    kind: 'orbit', target: body, distanceKm: BODIES[body].radiusKm * radii,
    azimuthDeg: 35, elevationDeg: body === 'saturn' ? 22 : 12, frame: 'sun', fovDeg: 45,
  };
}

const axisAngle = (axis: Vec3, deg: number): Quat => {
  const s = Math.sin(deg * DEG / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(deg * DEG / 2)];
};
const normalizeQuat = (q: Quat): Quat => {
  const n = Math.hypot(...q);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
};
