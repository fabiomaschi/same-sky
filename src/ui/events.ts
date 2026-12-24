import {
  findEclipses, localSolarEclipse, nextMoonPhase, seasons, skyPosition, type EclipseEvent, type SeasonTimes,
} from '../astro';
import { clampTime } from '../core/store';
import type { Viewpoint } from '../core/types';
import { angleBetweenDeg, latLonToBody } from '../core/vec';
import { PLACES } from '../data';
import type { UiContext } from './context';
import { formatDate } from './describe';
import { h, setText } from './dom';
import { formatDistance, formatPercent } from './format';
import { icon } from './icons';
import { createMoonDisc } from './moon-disc';
import { displayZone, earthObserver, nearestPlace } from './observer';
import type { Panel } from './panels';
import { moonPhases, standAt, type Spot } from './presets';
import { lunarEclipseSpan, moonlitNight, watchableAt } from './sky-times';
import { S } from './strings';
import { DAY, HOUR } from './time';
import { createVisits, type Destination } from './visit';

const ECLIPSES_SHOWN = 5;

type Visit = (to: Destination) => void;
interface Action { label: string; run(): void }
interface EventRow {
  timeMs: number;
  title: string;
  detail?: string;
  picture?: Element;
  actions(): Action[];
}

export function createEventsPanel(ctx: UiContext, onGo: () => void): Panel {
  const visit = createVisits(ctx);
  const intro = h('p', { class: 'note' });
  const moonList = h('ul', { class: 'events' }), eclipseList = h('ul', { class: 'events' }), seasonList = h('ul', { class: 'events' });

  /** The lists start here, and stay put while the visitor looks at an event chosen from them. */
  let anchorMs = NaN, firstMs = NaN;
  let chosenMs: number | null = null;
  let drawnZone = '';
  let eclipses: EclipseEvent[] = [];

  const pager = (label: string, direction: 1 | -1): HTMLButtonElement =>
    h('button', { type: 'button', class: 'button' }, {
      click: () => {
        const edge = direction > 0 ? eclipses.at(-1) : eclipses[0];
        const found = findEclipses(edge?.peakMs ?? anchorMs, ECLIPSES_SHOWN, direction);
        eclipses = direction > 0 ? found : found.reverse();
        draw();
      },
    }, direction < 0 && icon('left'), label, direction > 0 && icon('right'));

  function rowElement(row: EventRow): HTMLElement {
    const chosen = row.timeMs === chosenMs;
    const button = h('button', { type: 'button', class: 'event', 'aria-expanded': String(chosen) }, {
      click: () => {
        chosenMs = row.timeMs === chosenMs ? null : row.timeMs;
        if (chosenMs !== null) ctx.store.set({ timeMs: clampTime(row.timeMs), playing: false });
        draw();
        body.querySelector<HTMLElement>(`[data-time='${row.timeMs}'] .event`)?.focus({ preventScroll: true });
      },
    },
    row.picture ?? null,
    h('span', { class: 'event-text' }, {},
      h('span', { class: 'event-title' }, {}, row.title),
      h('span', { class: 'event-date' }, {}, formatDate(row.timeMs, drawnZone, {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
      })),
      row.detail && h('small', {}, {}, row.detail)));
    const actions = chosen && h('div', { class: 'event-actions' }, {}, ...row.actions().map(({ label, run }) =>
      h('button', { type: 'button', class: 'button' }, { click: () => { run(); onGo(); } }, label)));
    return h('li', { 'data-time': row.timeMs }, {}, button, actions);
  }

  function draw(): void {
    drawnZone = displayZone(ctx.store.get());
    setText(intro, S.events.from(formatDate(anchorMs, drawnZone, { day: 'numeric', month: 'long', year: 'numeric' })));
    eclipseList.replaceChildren(...eclipses.map((event) => rowElement(eclipseRow(ctx, visit, event))));
    moonList.replaceChildren(...phaseRows(ctx, visit, anchorMs).map(rowElement));
    seasonList.replaceChildren(...seasonRows(visit, anchorMs).map(rowElement));
  }

  function startFrom(timeMs: number): void {
    anchorMs = timeMs;
    chosenMs = null;
    eclipses = findEclipses(timeMs, ECLIPSES_SHOWN);
    firstMs = Math.min(eclipses[0]!.peakMs, ...PHASES.map(({ angle }) => nextMoonPhase(angle, timeMs)));
    draw();
  }

  /** Looking at a chosen event, or letting time run around it. */
  const nearChosen = (timeMs: number): boolean => chosenMs !== null && Math.abs(timeMs - chosenMs) < 2 * DAY;

  const body = h('div', {}, {}, intro,
    h('h3', {}, {}, S.events.eclipses), h('p', { class: 'warning' }, {}, S.events.sunWarning), eclipseList,
    h('div', { class: 'pager' }, {}, pager(S.events.earlier, -1), pager(S.events.later, 1)),
    h('h3', {}, {}, S.events.moon), moonList,
    h('h3', {}, {}, S.events.seasons), seasonList);

  return {
    title: S.events.title,
    body,
    onOpen: () => {
      const { timeMs } = ctx.store.get();
      if (!nearChosen(timeMs)) startFrom(timeMs);
    },
    update: (state) => {
      const { timeMs } = state;
      if (!nearChosen(timeMs) && (timeMs < anchorMs - HOUR || timeMs > firstMs)) startFrom(timeMs);
      // Another place means other clock times, and other eclipses in view.
      else if (displayZone(state) !== drawnZone) draw();
    },
  };
}

/* ------------------------------------------------------------------------ moon phases */

const PHASES = [
  { angle: 0, name: S.events.newMoon, illuminated: 0, tiltDeg: 0 },
  { angle: 90, name: S.events.firstQuarter, illuminated: 0.5, tiltDeg: 0 },
  { angle: 180, name: S.events.fullMoon, illuminated: 1, tiltDeg: 0 },
  { angle: 270, name: S.events.lastQuarter, illuminated: 0.5, tiltDeg: 180 },
] as const;

function phaseRows(ctx: UiContext, visit: Visit, fromMs: number): EventRow[] {
  const here = homeSpot(ctx);
  const south = here !== null && here.latDeg < 0;
  return PHASES.map(({ angle, name, illuminated, tiltDeg }) => ({
    timeMs: nextMoonPhase(angle, fromMs), title: name, illuminated, tiltDeg,
  })).sort((a, b) => a.timeMs - b.timeMs).map(({ timeMs, title, illuminated, tiltDeg }): EventRow => ({
    timeMs,
    title,
    picture: createMoonDisc({ illuminated, tiltDeg: tiltDeg + (south ? 180 : 0) }).el,
    actions: () => {
      const nightMs = here && moonlitNight(here, timeMs);
      return [
        ...(here && nightMs !== null ? [{ label: S.events.fromPlace(here.name), run: () => {
          visit({ timeMs: nightMs, view: throughTelescope(here, 'moon'), selected: 'moon' });
        } }] : []),
        { label: S.events.withSpace, run: () => { ctx.store.set({ ...moonPhases(ctx.store.get()), selected: 'moon' }); } },
      ];
    },
  }));
}

/* --------------------------------------------------------------------------- eclipses */

const throughTelescope = (spot: Spot, body: 'sun' | 'moon'): Viewpoint => ({ ...standAt(spot), track: body, fovDeg: 1.4 });

/** Where the visitor stands on Earth. Someone brought to the middle of an eclipse by this panel is not at home there. */
function homeSpot(ctx: UiContext): Spot | null {
  const observer = earthObserver(ctx.store.get());
  return observer && observer.placeName !== S.events.greatest
    ? { name: observer.placeName, latDeg: observer.latDeg, lonDeg: observer.lonDeg } : null;
}

const eclipseRow = (ctx: UiContext, visit: Visit, event: EclipseEvent): EventRow =>
  (event.type === 'solar' ? solarRow : lunarRow)(visit, event, homeSpot(ctx));

function solarRow(visit: Visit, event: EclipseEvent, here: Spot | null): EventRow {
  const { peakMs, greatest: centre = { latDeg: 0, lonDeg: 0 } } = event;
  const near = nearestPlace(centre.latDeg, centre.lonDeg);
  const best = near.km < 300
    ? S.events.bestNear(near.place.name)
    : S.events.bestFar(near.place.name, formatDistance(Number(near.km.toPrecision(2))));

  const local = here && localSolarEclipse(here, peakMs - 6 * HOUR);
  const visible = local && Math.abs(local.peakMs - peakMs) < 6 * HOUR ? local : null;
  const watchMs = here && visible && watchableAt('sun', here, visible);
  const fromHere = !here ? '' : !visible || watchMs === null ? S.events.hereNot(here.name)
    : watchMs === visible.peakMs ? S.events.here(here.name, formatPercent(visible.obscuration)) : S.events.herePartly(here.name);

  return {
    timeMs: peakMs,
    title: S.events.solar[event.kind],
    detail: fromHere ? `${best}. ${fromHere}` : best,
    picture: h('span', { class: `eclipse eclipse-solar eclipse-${event.kind}` }),
    actions: () => [
      { label: S.events.fromCentre, run: () => {
        visit({ timeMs: peakMs, view: throughTelescope({ ...centre, name: S.events.greatest }, 'sun'), selected: 'sun' });
      } },
      ...(here && watchMs !== null ? [{ label: S.events.fromPlace(here.name), run: () => {
        visit({ timeMs: watchMs, view: throughTelescope(here, 'sun'), selected: 'sun' });
      } }] : []),
      { label: S.events.fromSpace, run: () => {
        visit({
          timeMs: peakMs, layers: { shadowCones: true }, selected: 'earth',
          // Just beside the line to the Sun, above the spot where the shadow falls.
          view: { kind: 'orbit', target: 'earth', distanceKm: 30_000, azimuthDeg: 12, elevationDeg: centre.latDeg / 2, frame: 'sun', fovDeg: 45 },
        });
      } },
    ],
  };
}

const moonAltitude = (spot: { latDeg: number; lonDeg: number }, timeMs: number): number =>
  skyPosition('moon', { body: 'earth', latDeg: spot.latDeg, lonDeg: spot.lonDeg }, timeMs).altDeg;

/** The cities with the Moon highest in the sky, spread out rather than all in one region. */
function citiesUnderMoon(timeMs: number, count: number): Spot[] {
  const chosen: Spot[] = [];
  const ranked = PLACES.map((place) => ({ place, altDeg: moonAltitude(place, timeMs) })).sort((a, b) => b.altDeg - a.altDeg);
  for (const { place } of ranked) {
    const direction = latLonToBody(place.latDeg, place.lonDeg);
    if (chosen.every((other) => angleBetweenDeg(direction, latLonToBody(other.latDeg, other.lonDeg)) > 18)) chosen.push(place);
    if (chosen.length === count) break;
  }
  return chosen;
}

function lunarRow(visit: Visit, event: EclipseEvent, here: Spot | null): EventRow {
  const { peakMs } = event;
  const cities = citiesUnderMoon(peakMs, 2);
  const best = cities[0]!;
  const watchMs = here && watchableAt('moon', here, lunarEclipseSpan(peakMs, event.kind));
  const verdict = watchMs === null ? S.events.hereNot : watchMs === peakMs ? S.events.hereMoon : S.events.herePartly;
  const fromHere = here ? `. ${verdict(here.name)}` : '';
  const watch = (spot: Spot, timeMs: number): Action => ({
    label: S.events.fromPlace(spot.name),
    run: () => { visit({ timeMs, view: throughTelescope(spot, 'moon'), selected: 'moon' }); },
  });
  return {
    timeMs: peakMs,
    title: S.events.lunar[event.kind],
    detail: S.events.highOver(cities.map((city) => city.name)) + fromHere,
    picture: h('span', { class: `eclipse eclipse-lunar eclipse-${event.kind}` }),
    actions: () => [
      ...(here && watchMs !== null ? [watch(here, watchMs)] : []),
      ...(here?.name === best.name ? [] : [watch(best, peakMs)]),
      { label: S.events.fromSpace, run: () => {
        visit({
          timeMs: peakMs, layers: { shadowCones: true }, selected: 'moon',
          // From the side, far enough back to see the shadow of the Earth reach the Moon.
          view: { kind: 'orbit', target: 'earth', distanceKm: 1_150_000, azimuthDeg: 100, elevationDeg: 12, frame: 'sun', fovDeg: 45 },
        });
      } },
    ],
  };
}

/* ---------------------------------------------------------------------------- seasons */

const SEASON_HINTS: Record<keyof SeasonTimes, string> = {
  marchEquinox: S.events.equinoxHint, juneSolstice: S.events.juneHint,
  septemberEquinox: S.events.equinoxHint, decemberSolstice: S.events.decemberHint,
};

function seasonRows(visit: Visit, fromMs: number): EventRow[] {
  const year = new Date(fromMs).getUTCFullYear();
  return [year, year + 1]
    .flatMap((y) => Object.entries(seasons(y)) as [keyof SeasonTimes, number][])
    .filter(([, timeMs]) => timeMs > fromMs)
    .slice(0, 4)
    .map(([season, timeMs]): EventRow => ({
      timeMs,
      title: S.events[season],
      detail: SEASON_HINTS[season],
      actions: () => [{ label: S.events.fromSpace, run: () => {
        visit({
          timeMs, layers: { earthAxis: true }, selected: 'earth',
          // Side-on to the sunlight, so the lean of the axis and the edge of the night are both visible.
          view: { kind: 'orbit', target: 'earth', distanceKm: 30_000, azimuthDeg: 75, elevationDeg: 8, frame: 'sun', fovDeg: 45 },
        });
      } }],
    }));
}
