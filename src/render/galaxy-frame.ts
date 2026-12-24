/**
 * Reference frame of galaxy views: origin at the centre of the Milky Way, +Y = galactic north,
 * +X from the galactic centre towards the Sun. A GalaxyView circles this origin.
 */
import { add, cross, dot, LY_KM, normalize, quatFromAxes, raDecToWorld, scale, sub } from '../core/vec';
import type { Quat, Vec3 } from '../core/types';

export const SUN_TO_GALACTIC_CENTRE_LY = 26_700;

const north = raDecToWorld(192.85948, 27.12825);
const roughCentre = raDecToWorld(266.40499, -28.93617);
/** Unit vectors in the world frame. */
export const GALACTIC_NORTH: Vec3 = north;
export const GALACTIC_CENTRE_DIRECTION: Vec3 =
  normalize(sub(roughCentre, scale(north, dot(roughCentre, north))));

const x = scale(GALACTIC_CENTRE_DIRECTION, -1);
/** Rotates galaxy-frame vectors into the world frame. */
export const GALAXY_ORIENTATION: Quat = quatFromAxes(x, north, cross(x, north));
export const GALACTIC_CENTRE_KM: Vec3 =
  add([0, 0, 0], scale(GALACTIC_CENTRE_DIRECTION, SUN_TO_GALACTIC_CENTRE_LY * LY_KM));
