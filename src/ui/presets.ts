/** Ready-made viewpoints and arrangements of views. */
import { skyPosition } from '../astro';
import { defaultState } from '../core/store';
import type { BodyId, Layout, OrbitView, Pane, SimState, SurfaceView, Viewpoint } from '../core/types';
import { angleBetweenDeg, AU_KM, DEG, latLonToBody } from '../core/vec';
import type { MoonSite } from '../data';
import { paneRects } from '../render';
import type { UiContext } from './context';
import { activeView, earthObserver } from './observer';
import { S } from './strings';
import { fromWallTime, toWallTime } from './time';

export const EYE_FOV = 75;

/** Any spot with a name: a city, a landing site, the middle of an eclipse. */
export interface Spot { name: string; latDeg: number; lonDeg: number }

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

const DEFAULT_SPOT = COMPARE_PLACES[0];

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
  const observer = earthObserver(state)
    ?? state.panes.map(({ view }) => view).find((view) => view.kind === 'surface' && view.body === 'earth') as SurfaceView | undefined;
  const spot: Spot = observer ? { ...observer, name: observer.placeName } : DEFAULT_SPOT;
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
  return { ...withoutEnlargement(state), layout, panes: [{ id: 'main', view: kept.view }], activePane: 0 };
}

/** Everything as on the first visit: the Earth from space, now, in one view, with the usual layers and true sizes. */
export function resetView(ctx: UiContext): void {
  const start = defaultState();
  ctx.store.set({ ...start, panes: [{ id: 'main', view: activeView(ctx.store.get()) }] });
  void ctx.view.flyTo(start.panes[0]!.view);
}
