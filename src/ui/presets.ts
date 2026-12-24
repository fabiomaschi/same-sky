/** Ready-made viewpoints and arrangements of views. */
import { skyPosition, surfaceFrame } from '../astro';
import { defaultState, paneTime } from '../core/store';
import type { BodyId, Layout, OrbitView, Pane, SimState, StarsView, SurfaceView, Viewpoint } from '../core/types';
import { add, angleBetweenDeg, AU_KM, conjugate, cross, DEG, latLonToBody, normalize, rotate, scale } from '../core/vec';
import type { MoonSite } from '../data';
import { paneRects } from '../render';
import { starsFrame } from '../render/camera';
import type { UiContext } from './context';
import { activeView, placeOf, timeZoneAt, type Spot } from './observer';
import { S } from './strings';
import { fromWallTime, toWallTime } from './time';

export const EYE_FOV = 75;

/**
 * Stand in a city and look towards the equator, where the Sun, the Moon and the planets pass. The
 * horizon stays visible above the buttons. The zoom is kept when moving between cities, except through a telescope.
 */
export function standAt(spot: Spot, from?: Viewpoint): SurfaceView {
  const fovDeg = from?.kind === 'surface' && from.fovDeg >= 30 ? from.fovDeg : EYE_FOV;
  return {
    kind: 'surface', body: 'earth', placeName: spot.name, latDeg: spot.latDeg, lonDeg: spot.lonDeg,
    lookAzDeg: spot.latDeg >= 0 ? 180 : 0, lookAltDeg: 20, fovDeg,
  };
}

/** The Moon always turns the same side to us, but rocks a little ("libration"), by about this much. */
const LIBRATION_DEG = 8;

/** Whether the Earth stands in the sky of a place on the Moon. At the edge of the near side it comes and goes. */
export function earthFromMoonSite({ latDeg, lonDeg }: Pick<MoonSite, 'latDeg' | 'lonDeg'>): 'always' | 'sometimes' | 'never' {
  const fromMiddle = angleBetweenDeg(latLonToBody(latDeg, lonDeg), latLonToBody(0, 0));
  return fromMiddle < 90 - LIBRATION_DEG ? 'always' : fromMiddle > 90 + LIBRATION_DEG ? 'never' : 'sometimes';
}

export function standOnMoon(site: MoonSite, timeMs: number): SurfaceView {
  const view: SurfaceView = {
    kind: 'surface', body: 'moon', placeName: site.name, latDeg: site.latDeg, lonDeg: site.lonDeg,
    lookAzDeg: 0, lookAltDeg: 20, fovDeg: EYE_FOV,
  };
  const earth = skyPosition('earth', { body: 'moon', ...site }, timeMs);
  if (earth.altDeg <= 0) return view;
  // Near the horizon keep some ground in the picture; higher up, the Earth alone.
  return { ...view, lookAzDeg: earth.azDeg, lookAltDeg: earth.altDeg, fovDeg: earth.altDeg < 30 ? 60 : 45 };
}

export const EARTH_AND_MOON: OrbitView = {
  kind: 'orbit', target: 'earth', distanceKm: 1_150_000, azimuthDeg: 60, elevationDeg: 28, frame: 'sun', fovDeg: 45,
};
export const INNER_PLANETS: OrbitView = {
  kind: 'orbit', target: 'sun', distanceKm: 4.6 * AU_KM, azimuthDeg: 270, elevationDeg: 55, frame: 'inertial', fovDeg: 45,
};
export const SOLAR_SYSTEM: OrbitView = { ...INNER_PLANETS, distanceKm: 85 * AU_KM, elevationDeg: 50 };
export const MILKY_WAY: Viewpoint = {
  kind: 'galaxy', distanceLy: 130_000, azimuthDeg: 30, elevationDeg: 40, fovDeg: 45,
};

/* ------------------------------------------------------------------------ the stars from outside */

/** Far enough to see the whole star globe with some air around it. */
export const GLOBE_DISTANCE_LY = 330;

/** How far to go for each part of the neighbourhood, at real distances. */
export const STAR_ZOOMS = { nearest: 40, visible: 2000, galaxy: 130_000 } as const;
/** Between these distances the stars are already a speck and the galaxy is still fading in: nothing to stop for. */
export const HALF_FADED_LY = [6000, 50_000] as const;
export type StarZoom = keyof typeof STAR_ZOOMS;

/** The horizon plane of a place, seen a little from above the side that is up, so that both halves of the sky show. */
export function outsideView(spot: Spot, timeMs: number): StarsView {
  const place = { latDeg: spot.latDeg, lonDeg: spot.lonDeg };
  const { up } = surfaceFrame('earth', place.latDeg, place.lonDeg, timeMs);
  const zenith = rotate(conjugate(starsFrame({ ...place, frame: 'stars' }, timeMs)), up);
  // A level line in the plane, or any level line when the plane itself is level, at the poles.
  const across = Math.hypot(zenith[0], zenith[2]) < 1e-3 ? [1, 0, 0] as const : normalize(cross([0, 1, 0], zenith));
  const lift = 16 * DEG;
  const camera = add(scale(across, Math.cos(lift)), scale(zenith, Math.sin(lift)));
  return {
    kind: 'stars', ...place, placeName: spot.name, arrangement: 'dome', colorBy: 'now', frame: 'stars',
    distanceLy: GLOBE_DISTANCE_LY, azimuthDeg: Math.atan2(-camera[2], camera[0]) / DEG,
    elevationDeg: Math.asin(camera[1]) / DEG, fovDeg: 45,
  };
}

/** The Earth from the side, with its axis upright: the line that Polaris stands on. */
export const axisView = (spot: Spot, timeMs: number): StarsView =>
  ({ ...outsideView(spot, timeMs), elevationDeg: 6, distanceLy: GLOBE_DISTANCE_LY * 1.12 });

/** From 21 June to 21 December. */
const HALF_YEAR_DAYS = 183;

/**
 * One night in June next to one night in December, seen from the same side. The camera looks along the line between
 * the seasons, so the summer sky lies on one side of the ball and the winter sky on the other.
 */
export function compareNights(state: Readonly<SimState>): Partial<SimState> {
  const spot = homeOf(state), zone = timeZoneAt(spot.latDeg, spot.lonDeg);
  const { year } = toWallTime(paneTime(state), zone);
  const view: StarsView = {
    ...outsideView(spot, state.timeMs), colorBy: 'night', azimuthDeg: 0, elevationDeg: 8,
    // An upright window has room above and below, a wide one needs some for the title and the legend.
    distanceLy: GLOBE_DISTANCE_LY * (innerHeight > innerWidth ? 0.95 : 1.5),
  };
  return {
    ...withoutEnlargement(state), layout: 'pair', activePane: 0, playing: false,
    timeMs: fromWallTime({ year, month: 6, day: 21, hour: 22, minute: 0, second: 0 }, zone),
    panes: [{ id: 'night-june', view }, { id: 'night-december', view, daysLater: HALF_YEAR_DAYS }],
  };
}
export const isComparingNights = ({ panes }: Readonly<SimState>): boolean => panes.some(({ daysLater }) => daysLater !== undefined);

/** The same stars and the same moment, for somebody else. */
export const outsideFor = (view: StarsView, spot: Spot): StarsView =>
  ({ ...view, latDeg: spot.latDeg, lonDeg: spot.lonDeg, placeName: spot.name });

/* ------------------------------------------------------------------------------- looking around */

/** Turn a view towards a compass direction, or lock it onto a body. */
export function look(view: SurfaceView, to: { azDeg: number; altDeg: number } | { track: BodyId }): SurfaceView {
  const { track: _released, ...free } = view;
  if ('track' in to) return { ...free, track: to.track };
  // Through a telescope a compass direction shows nothing at all, so zoom out as well.
  return { ...free, lookAzDeg: to.azDeg, lookAltDeg: to.altDeg, fovDeg: Math.max(view.fovDeg, 40) };
}

/* ------------------------------------------------------------------------ several views */

/**
 * Nearly the same longitude, so when it is evening in one place it is evening in all three. With
 * places spread around the globe one of them would always be in daylight.
 */
export const COMPARE_PLACES: readonly [Spot, Spot, Spot] = [
  { name: S.stars.zurich, latDeg: 47.37, lonDeg: 8.54 },
  { name: S.stars.libreville, latDeg: 0.39, lonDeg: 9.45 },
  { name: S.stars.capeTown, latDeg: -33.92, lonDeg: 18.42 },
];

export type CompareDirection = 'north' | 'south' | 'up';
/** Low enough for the horizon to show: it is what hides the other stars. */
const DIRECTIONS: Record<CompareDirection, { lookAzDeg: number; lookAltDeg: number }> = {
  north: { lookAzDeg: 0, lookAltDeg: 33 },
  south: { lookAzDeg: 180, lookAltDeg: 33 },
  up: { lookAzDeg: 0, lookAltDeg: 90 },
};

export const comparePanes = (direction: CompareDirection): Pane[] =>
  COMPARE_PLACES.map((spot, i) => ({
    id: `compare-${i}`,
    title: spot.name,
    view: { ...standAt(spot), ...DIRECTIONS[direction], fovDeg: 85 },
  }));

export type Evening = 'today' | 'march' | 'june' | 'september' | 'december';
const EVENING_DATES: Record<Exclude<Evening, 'today'>, [month: number, day: number]> = {
  march: [3, 20], june: [6, 21], september: [9, 22], december: [12, 21],
};

/** 11:30 pm in Zurich: late enough to be dark there even in June. */
export function eveningTime(evening: Evening, timeMs: number): number {
  const zone = 'Europe/Zurich';
  const today = toWallTime(timeMs, zone);
  const [month, day] = evening === 'today' ? [today.month, today.day] : EVENING_DATES[evening];
  return fromWallTime({ year: today.year, month, day, hour: 23, minute: 30, second: 0 }, zone);
}

let lastPlace: Spot = COMPARE_PLACES[0];
/** Lets a visitor who has flown off into space come back to the same city. */
export function rememberPlace(state: Readonly<SimState>): void { lastPlace = placeOf(state) ?? lastPlace; }

/** The place on Earth of the active view, else of any other view, else the last one, which is Zurich at first. */
export function homeOf(state: Readonly<SimState>): Spot {
  const spots = state.panes.map((_, i) => placeOf({ ...state, activePane: i }));
  return spots[state.activePane] ?? spots.find((spot) => spot !== null) ?? lastPlace;
}

/** At true size the Moon would be a dot here, and its lit half could not be seen. The titles say so. */
const PHASES_SCALE = 10;
const FARTHEST_MOON_KM = 406_700;
/** The bar at the top and the title below it, and the time bar. */
const TOP_PX = 112, BOTTOM_PX = 124;
/** Half the drawn Moon and some air. */
const MOON_PX = 24;
/** On insets lower than this the title does not fit inside, so it stands above. */
export const LOW_INSET_PX = 160;
const TITLE_ABOVE_PX = 48;

/** Looking down on the orbit of the Moon from high enough to keep all of it clear of the inset and the bars. */
export function phasesView(width: number, height: number): OrbitView {
  const inset = paneRects('inset', 2, width, height)[1]!;
  const right = Math.max(0, inset.x - width / 2);
  const below = Math.max(0, inset.y - (inset.height < LOW_INSET_PX ? TITLE_ABOVE_PX : 0) - height / 2);
  const roomPx = Math.min(width / 2, height / 2 - TOP_PX, height / 2 - BOTTOM_PX, Math.hypot(right, below)) - MOON_PX;
  const elevationDeg = 75, fovDeg = 45;
  // The field of view spans the shorter side of the window.
  const pixelsPerSlope = Math.min(width, height) / 2 / Math.tan(fovDeg / 2 * DEG);
  // The near side of the tilted orbit is closer to the camera, hence the second term.
  const distanceKm = FARTHEST_MOON_KM * (pixelsPerSlope / Math.max(roomPx, 40) + Math.cos(elevationDeg * DEG));
  return { ...EARTH_AND_MOON, distanceKm, azimuthDeg: 90, elevationDeg, fovDeg };
}

/** The Moon phase explainer: the real arrangement in space, and what it looks like from the ground. */
export function moonPhases(state: Readonly<SimState>): Partial<SimState> {
  const spot = homeOf(state);
  const panes: Pane[] = [
    { id: 'main', view: phasesView(innerWidth, innerHeight) },
    {
      id: 'moon', title: S.view.moonFrom(spot.name),
      view: { ...standAt(spot), track: 'moon', fovDeg: 0.9 },
      // The Moon must stay visible by day and even below the horizon, or the inset would often be empty.
      layers: { atmosphere: false, ground: false, horizonGrid: false, constellationLines: false, starNames: false, bodyLabels: false },
    },
  ];
  return { layout: 'inset', panes, activePane: 0, bodyScale: PHASES_SCALE };
}

/** Back to true sizes when leaving the Moon phase explainer, unless the visitor chose a size there. */
export const withoutEnlargement = ({ layout, bodyScale }: Readonly<SimState>): Partial<SimState> =>
  (layout === 'inset' && bodyScale === PHASES_SCALE ? { bodyScale: 1 } : {});

export function arrange(layout: Layout, state: Readonly<SimState>): Partial<SimState> {
  if (layout === state.layout) return {};
  if (layout === 'inset') return moonPhases(state);
  if (layout === 'columns') {
    return { ...withoutEnlargement(state), layout, panes: comparePanes('south'), activePane: 0, timeMs: eveningTime('today', state.timeMs), playing: false };
  }
  // Keep looking through the view that was active, without the title and layers of its old role.
  const kept = state.panes[state.activePane]!;
  return { ...withoutEnlargement(state), layout, panes: [{ id: 'main', view: kept.view }], activePane: 0, timeMs: paneTime(state) };
}

/** Everything as on the first visit: the Earth from space, now, in one view, with the usual layers and true sizes. */
export function resetView(ctx: UiContext): void {
  const start = defaultState();
  ctx.store.set({ ...start, panes: [{ id: 'main', view: activeView(ctx.store.get()) }] });
  void ctx.view.flyTo(start.panes[0]!.view);
}
