/**
 * Shared contracts. Every module depends on this file; this file depends on nothing.
 *
 * WORLD FRAME (used everywhere outside src/astro internals)
 *   - right-handed, inertial, axes fixed to the J2000 ecliptic
 *   - +X = J2000 vernal equinox, +Y = ecliptic north, -Z = ecliptic longitude 90°
 *     i.e. world = (ecl.x, ecl.z, -ecl.y)
 *   - origin = centre of the Sun, unit = km, stored as JS doubles
 *
 * BODY-FIXED FRAME (matches the UVs of THREE.SphereGeometry + equirectangular map)
 *   - +Y = north pole, +X = lat 0 / lon 0, -Z = lat 0 / lon 90° East
 *
 * TIME = milliseconds since the Unix epoch, UTC. ANGLES in public APIs = degrees.
 */
export type Vec3 = readonly [x: number, y: number, z: number];
/** Unit quaternion, same component order as THREE.Quaternion. */
export type Quat = readonly [x: number, y: number, z: number, w: number];

export const BODY_IDS = [
  'sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune',
] as const;
export type BodyId = (typeof BODY_IDS)[number];

export interface BodyInfo {
  id: BodyId;
  name: string;
  /** Mean equatorial radius, km. */
  radiusKm: number;
  /** What it orbits; null for the Sun. */
  parent: BodyId | null;
  orbitalPeriodDays: number;
  /** Representative colour for labels, orbit lines and far-away dots. */
  color: string;
  /** One or two plain sentences for a curious ten-year-old. */
  blurb: string;
}

/* ------------------------------------------------------------------ viewpoints */

/** Camera circling a body. Drag rotates, wheel zooms. */
export interface OrbitView {
  kind: 'orbit';
  target: BodyId;
  /** Distance from the centre of the target. */
  distanceKm: number;
  /** Azimuth around the reference +Y axis; 0 = along reference +X. */
  azimuthDeg: number;
  /** -90 … 90, above the reference XZ plane. */
  elevationDeg: number;
  /**
   * inertial: axes fixed to the stars (default).
   * sun:      azimuth 0 = direction of the Sun, so lighting stays put as time runs.
   * body:     turns with the body's surface.
   */
  frame: 'inertial' | 'sun' | 'body';
  fovDeg: number;
}

/** Standing on the ground of the Earth or the Moon. Always true scale. */
export interface SurfaceView {
  kind: 'surface';
  body: 'earth' | 'moon';
  latDeg: number;
  lonDeg: number;
  placeName: string;
  /** Compass azimuth: 0 = N, 90 = E. */
  lookAzDeg: number;
  /** Altitude above the horizon. */
  lookAltDeg: number;
  /** Vertical field of view. A telescope is just a small number here (min ~0.3). */
  fovDeg: number;
  /** When set, the camera keeps pointing at this body and lookAz/lookAlt are ignored. */
  track?: BodyId;
}

/** Free flight. Looks along local -Z of the quaternion, up = local +Y. */
export interface FreeView {
  kind: 'free';
  positionKm: Vec3;
  orientation: Quat;
  fovDeg: number;
}

/** Outside view of the Milky Way with a "you are here" marker. */
export interface GalaxyView {
  kind: 'galaxy';
  distanceLy: number;
  azimuthDeg: number;
  elevationDeg: number;
  fovDeg: number;
}

/**
 * The stars from outside, cut in two by the horizon of a place on Earth. The horizon is a flat plane
 * that never ends: whatever lies on one side of it is up in the sky there, the rest is under the ground.
 * The camera circles the Earth.
 */
export interface StarsView {
  kind: 'stars';
  /** Whose horizon it is. */
  latDeg: number;
  lonDeg: number;
  placeName: string;
  /**
   * dome:  every star on one ball around the Earth, DOME_RADIUS_LY in radius, like a classic star globe.
   * space: every star at its real distance. Zoomed out far enough, the Milky Way appears around them.
   */
  arrangement: 'dome' | 'space';
  /**
   * now:   up at this moment / below the horizon at this moment. By day, the stars that are up turn pale.
   * night: seen at some time of the night on this date / up only while it is bright / never up.
   * ever:  always up / rises and sets / never seen, from this latitude.
   */
  colorBy: 'now' | 'night' | 'ever';
  /**
   * stars:   the stars stand still and the horizon sweeps around as the Earth turns. Up = celestial
   *          north pole, azimuth 0 = towards the vernal equinox.
   * horizon: the horizon lies still and level, and the stars turn. Up = zenith, azimuth 0 = north.
   */
  frame: 'stars' | 'horizon';
  distanceLy: number;
  azimuthDeg: number;
  /** -90 … 90, above the reference plane. */
  elevationDeg: number;
  fovDeg: number;
}

export const DOME_RADIUS_LY = 100;

export type Viewpoint = OrbitView | SurfaceView | FreeView | GalaxyView | StarsView;

/* ------------------------------------------------------------- display options */

export interface Layers {
  stars: boolean;
  starNames: boolean;
  constellationLines: boolean;
  constellationNames: boolean;
  milkyWay: boolean;
  orbits: boolean;
  bodyLabels: boolean;
  /** Celestial equator, poles and declination circles. */
  equatorialGrid: boolean;
  /** Path of the Sun through the stars. */
  ecliptic: boolean;
  /** Surface view: horizon line, cardinal points, altitude rings. */
  horizonGrid: boolean;
  /** Surface view: blue daytime sky. Off = see the stars at noon. */
  atmosphere: boolean;
  /** Surface view: opaque ground. Off = see what is below the horizon. */
  ground: boolean;
  /** Umbra and penumbra cones of the Earth and the Moon, in space views. */
  shadowCones: boolean;
  /** Earth: rotation axis, equator, tropics and polar circles, in space views. */
  earthAxis: boolean;
  /** Space views: nearest and farthest points of the orbits of the Earth and the Moon, with distances. */
  orbitMarks: boolean;
  /** Space views: the two tidal bulges of the sea, hugely exaggerated, and the pull of the Moon and the Sun. */
  tides: boolean;
  /** Surface view: trails that show how the stars turn during a night. */
  starTrails: boolean;
}

export const DEFAULT_LAYERS: Layers = {
  stars: true, starNames: true, constellationLines: true, constellationNames: false,
  milkyWay: true, orbits: true, bodyLabels: true, equatorialGrid: false, ecliptic: false,
  horizonGrid: true, atmosphere: true, ground: true, shadowCones: false, earthAxis: false,
  starTrails: false, orbitMarks: false, tides: false,
};

/** One viewport. Several panes share a single clock. */
export interface Pane {
  id: string;
  title?: string;
  view: Viewpoint;
  /** Overrides on top of SimState.layers. */
  layers?: Partial<Layers>;
  /** Shows the moment this many days after the shared clock, to compare seasons side by side. See paneTime(). */
  daysLater?: number;
}

/** single: panes[0]. inset: panes[0] full + panes[1] in a corner. columns: side by side. */
/** columns: next to each other, or on top of each other in an upright window. pair: always next to each other. */
export type Layout = 'single' | 'inset' | 'columns' | 'pair';

export interface SimState {
  timeMs: number;
  playing: boolean;
  /** Simulated seconds per real second. Negative = backwards. */
  rate: number;
  layout: Layout;
  panes: Pane[];
  /** Pane the UI controls act on. */
  activePane: number;
  layers: Layers;
  /**
   * Multiplies drawn body radii in orbit/free views so planets can be found (1 = true scale).
   * The Sun is capped so it never swallows Mercury. Distances are never changed.
   */
  bodyScale: number;
  selected: BodyId | null;
  /** Hipparcos number of the star the user picked. A body or a star is selected, never both. */
  selectedStar: number | null;
}

/* --------------------------------------------------------------------- places */

export interface Place {
  name: string;
  country: string;
  latDeg: number;
  lonDeg: number;
  /** IANA zone, e.g. "Europe/Zurich". */
  timeZone: string;
}

/* ----------------------------------------------------------------------- tours */

export interface TourStep {
  title: string;
  /** Narration. Plain text; **bold** allowed; blank line = new paragraph. */
  text: string;
  /** Applied when the step starts; missing fields keep their value. ISO strings are UTC. */
  time?: string;
  rate?: number;
  playing?: boolean;
  /** Pause automatically when simulated time reaches this instant. */
  stopAt?: string;
  layout?: Layout;
  panes?: Pane[];
  layers?: Partial<Layers>;
  bodyScale?: number;
  /** IAU id of a constellation to point at, such as "Ori". Only for this step. */
  highlight?: string;
  /** Camera transition length; 0 = cut. Default 1500. */
  transitionMs?: number;
}

export interface Tour {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  steps: TourStep[];
}
