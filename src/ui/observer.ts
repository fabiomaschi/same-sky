import type { Place, SimState, SurfaceView, Viewpoint } from '../core/types';
import { angleBetweenDeg, latLonToBody } from '../core/vec';
import { PLACES } from '../data';

export const activeView = (state: Readonly<SimState>): Viewpoint => state.panes[state.activePane]!.view;

/** The active viewpoint when it stands on the Earth, else null. */
export function earthObserver(state: Readonly<SimState>): SurfaceView | null {
  const view = activeView(state);
  return view.kind === 'surface' && view.body === 'earth' ? view : null;
}

/** Any spot with a name: a city, a landing site, the middle of an eclipse. */
export interface Spot { name: string; latDeg: number; lonDeg: number }

/** The place on Earth that the active view is about: where one stands, or whose horizon cuts the stars in two. */
export function placeOf(state: Readonly<SimState>): Spot | null {
  const view = activeView(state);
  const here = view.kind === 'stars' ? view : earthObserver(state);
  return here && { name: here.placeName, latDeg: here.latDeg, lonDeg: here.lonDeg };
}

const EARTH_KM_PER_DEG = 111.2;

export function nearestPlace(latDeg: number, lonDeg: number, places: readonly Place[] = PLACES): { place: Place; km: number } {
  const here = latLonToBody(latDeg, lonDeg);
  let best = { place: places[0]!, km: Infinity };
  for (const place of places) {
    const km = angleBetweenDeg(here, latLonToBody(place.latDeg, place.lonDeg)) * EARTH_KM_PER_DEG;
    if (km < best.km) best = { place, km };
  }
  return best;
}

/** Beyond this, a city's clock says little about the local one. */
const SAME_ZONE_KM = 500;

/**
 * Time zone for any spot on Earth: that of the nearest known city, or, far from all of them, the
 * nautical zone ships use, which follows the longitude. Borders are not modelled.
 */
export function timeZoneAt(latDeg: number, lonDeg: number, places: readonly Place[] = PLACES): string {
  const { place, km } = nearestPlace(latDeg, lonDeg, places);
  if (km <= SAME_ZONE_KM) return place.timeZone;
  const hours = Math.round(lonDeg / 15);
  // The "Etc" zones count westwards: Etc/GMT+5 is five hours behind Greenwich.
  return hours === 0 ? 'UTC' : `Etc/GMT${hours > 0 ? '-' : '+'}${Math.abs(hours)}`;
}

let lastZone = { latDeg: NaN, lonDeg: NaN, zone: 'UTC' };

/** Zone in which the interface shows time. Cached because it is asked for on every frame. */
export function displayZone(state: Readonly<SimState>): string {
  const here = placeOf(state);
  if (!here) return 'UTC';
  const { latDeg, lonDeg } = here;
  if (lastZone.latDeg !== latDeg || lastZone.lonDeg !== lonDeg) {
    lastZone = { latDeg, lonDeg, zone: timeZoneAt(latDeg, lonDeg) };
  }
  return lastZone.zone;
}
