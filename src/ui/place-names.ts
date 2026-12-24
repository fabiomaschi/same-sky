import type { NamedView } from '../core/url';
import { angleBetweenDeg, latLonToBody } from '../core/vec';
import { MOON_SITES } from '../data';
import { formatLatLon } from './format';
import { nearestPlace } from './observer';
import { S, TEXTS } from './strings';

/** Closer than this to a known place, a spot goes by its name. */
export const SAME_PLACE_KM = 15;

/** The name of a place in the language of this page, when a link brings one in another language. */
export function localName({ latDeg, lonDeg, placeName, ...view }: NamedView): string {
  if (view.kind === 'surface' && view.body === 'moon') {
    const here = latLonToBody(latDeg, lonDeg);
    const site = MOON_SITES.find((other) => angleBetweenDeg(here, latLonToBody(other.latDeg, other.lonDeg)) < 0.1);
    return site?.name ?? placeName;
  }
  // Two names that are not on the map.
  const texts = Object.values(TEXTS);
  if (texts.some(({ view: { myLocation } }) => myLocation === placeName)) return S.view.myLocation;
  if (texts.some(({ events: { greatest } }) => greatest === placeName)) return S.events.greatest;
  const { place, km } = nearestPlace(latDeg, lonDeg);
  if (km < SAME_PLACE_KM) return place.name;
  return /\d°\s\p{Lu}$/u.test(placeName) ? formatLatLon(latDeg, lonDeg) : placeName;
}
