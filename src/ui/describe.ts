/** Viewpoints in words. */
import { BODIES } from '../astro';
import { dateText, locale } from '../core/i18n';
import type { Pane, Viewpoint } from '../core/types';
import { compassPoint, formatDistance } from './format';
import { S } from './strings';

export function viewTitle(view: Viewpoint): string {
  switch (view.kind) {
    case 'surface': return view.body === 'moon' ? S.view.onMoon(view.placeName) : view.placeName;
    case 'orbit': return BODIES[view.target].name;
    case 'galaxy': return S.view.galaxyTitle;
    case 'stars': return view.placeName;
    case 'free': return S.view.freeTitle;
  }
}

export function viewSubtitle(view: Viewpoint): string {
  switch (view.kind) {
    case 'surface':
      if (view.track) return S.view.following(S.theBody[view.track]);
      return view.lookAltDeg > 80 ? S.view.lookingUp : S.view.looking(compassPoint(view.lookAzDeg));
    case 'orbit': return S.view.from(formatDistance(Number(view.distanceKm.toPrecision(2))));
    case 'galaxy': return S.view.galaxySubtitle;
    case 'stars': return S.view.outsideSubtitle;
    case 'free': return S.view.freeSubtitle;
  }
}

/** A title no longer fits once the visitor has moved that view to another place. */
export function paneTitle({ title, view }: Pane): string {
  const moved = (view.kind === 'surface' || view.kind === 'stars') && title !== undefined && !title.includes(view.placeName);
  return title === undefined || moved ? viewTitle(view) : title;
}

/** Creating an Intl formatter is slow, using one is not. */
const dateFormats = new Map<string, Intl.DateTimeFormat>();
export function formatDate(ms: number, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  const key = `${timeZone}|${JSON.stringify(options)}`;
  let format = dateFormats.get(key);
  if (!format) dateFormats.set(key, format = new Intl.DateTimeFormat(locale, { ...options, timeZone }));
  return dateText(format.format(ms));
}
