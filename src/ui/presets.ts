/** Ready-made viewpoints and arrangements of views. */
import { skyPosition } from '../astro';
import type { BodyId, Layers, Layout, OrbitView, Pane, SimState, SurfaceView, Viewpoint } from '../core/types';
import { AU_KM } from '../core/vec';
import type { MoonSite } from '../data';
import type { UiContext } from './context';
import { activeView, earthObserver } from './observer';
import { S } from './strings';
import { fromWallTime, toWallTime } from './time';

export const EYE_FOV = 75;

/** Any spot with a name: a city, a landing site, the middle of an eclipse. */
export interface Spot { name: string; latDeg: number; lonDeg: number }

/**
 * Stand in a city and look towards the equator, where the Sun, the Moon and the planets pass. The
 * zoom is kept when moving between cities, except through a telescope.
 */
export function standAt(spot: Spot, from?: Viewpoint): SurfaceView {
  const fovDeg = from?.kind === 'surface' && from.fovDeg >= 30 ? from.fovDeg : EYE_FOV;
  return {
    kind: 'surface', body: 'earth', placeName: spot.name, latDeg: spot.latDeg, lonDeg: spot.lonDeg,
    lookAzDeg: spot.latDeg >= 0 ? 180 : 0, lookAltDeg: 25, fovDeg,
  };
}

export const earthRisesAt = (site: MoonSite, timeMs: number): boolean =>
  skyPosition('earth', { body: 'moon', ...site }, timeMs).altDeg > 0;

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
/** Low enough for the horizon to show above the time bar: it is what hides the other stars. */
const DIRECTIONS: Record<CompareDirection, { lookAzDeg: number; lookAltDeg: number }> = {
  north: { lookAzDeg: 0, lookAltDeg: 29 },
  south: { lookAzDeg: 180, lookAltDeg: 29 },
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

/** The Moon phase explainer: the real arrangement in space, and what it looks like from the ground. */
function moonInsetPanes(state: Readonly<SimState>): Pane[] {
  const observer = earthObserver(state);
  const spot: Spot = observer ? { ...observer, name: observer.placeName } : DEFAULT_SPOT;
  return [
    { id: 'main', view: { ...EARTH_AND_MOON, azimuthDeg: 90, elevationDeg: 55 } },
    {
      id: 'moon', title: S.view.moonFrom(spot.name),
      view: { ...standAt(spot), track: 'moon', fovDeg: 0.9 },
      // The Moon must stay visible by day and even below the horizon, or the inset would often be empty.
      layers: { atmosphere: false, ground: false, horizonGrid: false, constellationLines: false, starNames: false, bodyLabels: false },
    },
  ];
}

export function arrange(layout: Layout, state: Readonly<SimState>): Partial<SimState> {
  if (layout === state.layout) return {};
  if (layout === 'inset') return { layout, panes: moonInsetPanes(state), activePane: 0 };
  if (layout === 'columns') {
    return { layout, panes: comparePanes('south'), activePane: 0, timeMs: eveningTime('today', state.timeMs), playing: false };
  }
  // Keep looking through the view that was active, without the title and layers of its old role.
  const kept = state.panes[state.activePane]!;
  return { layout, panes: [{ id: 'main', view: kept.view }], activePane: 0 };
}

/** Go to a moment and a place in one step, in a single view and with time standing still. */
export function jump(ctx: UiContext, to: { timeMs: number; view: Viewpoint; layers?: Partial<Layers>; selected?: BodyId }): void {
  const state = ctx.store.get();
  ctx.store.set({
    timeMs: to.timeMs, playing: false, rate: 1,
    layout: 'single', panes: [{ id: 'main', view: activeView(state) }], activePane: 0,
    layers: { ...state.layers, ...to.layers },
    selected: to.selected ?? state.selected,
  });
  void ctx.view.flyTo(to.view);
}
