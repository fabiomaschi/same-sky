/** Pointing any camera at a star or a constellation, starting from what is on screen. Pure, so that it can be tested. */
import { BODIES } from '../astro';
import { DOME_RADIUS_LY, type OrbitView, type Quat, type StarsView, type SurfaceView, type Vec3, type Viewpoint } from '../core/types';
import { conjugate, cross, DEG, normalize, quatFromAxes, rotate, scale } from '../core/vec';
import { starsFrame } from '../render/camera';
import type { Spot } from './observer';
import { GLOBE_DISTANCE_LY, HALF_FADED_LY, outsideView } from './presets';
import { azAlt } from './star-math';

export interface SkyTarget {
  /** Unit vector from the Earth. */
  direction: Vec3;
  /** Size of a figure, from its middle to its farthest corner; 0 for a star. */
  radiusDeg: number;
  /** Null when unknown, or when there is no single one, as for a constellation. */
  distanceLy: number | null;
}

/** A figure fills this much of the picture. */
const FILL = 0.72;
/** Enough sky around a single star to recognise the place it is in. */
const STAR_FOV = 50;

const limit = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x));

/** Field of view, across the shorter side of the window, in which the target looks its best. */
const fieldFor = ({ radiusDeg }: SkyTarget): number => (radiusDeg === 0 ? STAR_FOV : limit(2 * radiusDeg / FILL, 14, 95));

/** `aspect`: width by height of the pane. `home`: whose horizon to use when the view has none. */
export function aimAt(view: Viewpoint, target: SkyTarget, timeMs: number, aspect: number, home: Spot): Viewpoint {
  switch (view.kind) {
    case 'surface': return aimFromGround(view, target, timeMs, aspect);
    case 'orbit': return aimPastBody(view, target);
    case 'free': return { ...view, orientation: lookingAlong(target.direction), fovDeg: fieldFor(target) };
    case 'galaxy': return aimAmongStars(outsideView(home, timeMs), target, timeMs);
    case 'stars': return aimAmongStars(view, target, timeMs);
  }
}

function aimFromGround({ track: _released, ...view }: SurfaceView, target: SkyTarget, timeMs: number, aspect: number): SurfaceView {
  const { azDeg, altDeg } = azAlt(target.direction, view, timeMs, view.body);
  // What is under the ground needs some landscape around it, or there would be only empty sky.
  const across = altDeg < 0 ? Math.max(fieldFor(target), 50) : fieldFor(target);
  // Wide views from the ground measure their field of view from top to bottom, even in a tall window.
  const fovDeg = aspect >= 1 || across < 20 ? across : limit(2 * Math.atan(Math.tan(across / 2 * DEG) / aspect) / DEG, across, 100);
  // Below the horizon: face the point of the horizon it is closest to, with the ground that hides it.
  return { ...view, lookAzDeg: azDeg, lookAltDeg: Math.max(altDeg, 8), fovDeg };
}

/** Looking along a direction with the north of the solar system up. */
function lookingAlong(direction: Vec3): Quat {
  const north: Vec3 = Math.abs(direction[1]) > 0.999 ? [1, 0, 0] : [0, 1, 0];
  const right = normalize(cross(direction, north));
  return quatFromAxes(right, cross(right, direction), scale(direction, -1));
}

/** A camera that circles a body keeps looking at it, so the target goes above or below the body. */
function aimPastBody(view: OrbitView, target: SkyTarget): OrbitView {
  /** Small enough to leave the sky to the stars. */
  const bodyDeg = 4;
  const apart = bodyDeg + (target.radiusDeg || 10) + 3;
  const latitude = Math.asin(limit(target.direction[1], -1, 1)) / DEG;
  // Above it, except for targets so far south that the camera would have to tip over.
  const elevationDeg = latitude - apart >= -88 ? apart - latitude : -(latitude + apart);
  return {
    ...view, frame: 'inertial',
    distanceKm: Math.max(view.distanceKm, BODIES[view.target].radiusKm / Math.sin(bodyDeg * DEG)),
    // The camera stands on the far side of the body.
    azimuthDeg: Math.atan2(target.direction[2], -target.direction[0]) / DEG,
    elevationDeg: limit(elevationDeg, -90, 90),
    fovDeg: limit(2 * (apart + target.radiusDeg * 1.1 + 3), 45, 95),
  };
}

function aimAmongStars(view: StarsView, target: SkyTarget, timeMs: number): StarsView {
  const inFrame = rotate(conjugate(starsFrame(view, timeMs)), target.direction);
  const azimuthDeg = Math.atan2(-inFrame[2], inFrame[0]) / DEG;
  const elevationDeg = Math.asin(limit(inFrame[1], -1, 1)) / DEG;
  const halfField = Math.tan(view.fovDeg / 2 * DEG);
  // A figure is only a figure on the star globe: at their real distances its stars are strangers.
  if (target.radiusDeg > 0) {
    const size = Math.sin(target.radiusDeg * DEG), depth = Math.cos(target.radiusDeg * DEG);
    return {
      ...view, arrangement: 'dome', azimuthDeg, elevationDeg,
      distanceLy: Math.max(1.5, depth + size / (FILL * halfField)) * DOME_RADIUS_LY,
    };
  }
  if (view.arrangement === 'dome' || target.distanceLy === null) {
    return {
      ...view, arrangement: 'dome', distanceLy: GLOBE_DISTANCE_LY,
      azimuthDeg: azimuthDeg + 15, elevationDeg: limit(elevationDeg + (elevationDeg > 0 ? -10 : 10), -90, 90),
    };
  }
  // From the side, so that both the Earth and the star are in the picture with the gap between them.
  const ideal = limit(3.4 * target.distanceLy, 12, 200_000), [nearEnd, farEnd] = HALF_FADED_LY;
  const wellShown = ideal <= nearEnd || ideal >= farEnd;
  return {
    ...view, distanceLy: wellShown ? ideal : target.distanceLy < 0.45 * nearEnd ? nearEnd : farEnd,
    azimuthDeg: azimuthDeg + 65, elevationDeg: limit(elevationDeg / 2 + 12, -80, 80),
  };
}
