/** "Real numbers": the orbits of the Earth and the Moon as they are, and what they do to the tides and the seasons. */
import {
  AVERAGE_TIDE, BODIES, bodyOrientation, bodyPosition, orbitState, sunlight, tideState, type OrbitingBody, type OrbitPoint,
} from '../astro';
import { clampTime } from '../core/store';
import type { Layers, Viewpoint } from '../core/types';
import { angleBetweenDeg, cross, DEG, rotate, sub } from '../core/vec';
import { loadTideRecord, type TideRecord } from '../data';
import { createFacts } from './card';
import type { State, UiContext } from './context';
import { formatDate } from './describe';
import { h, setAttr, setText } from './dom';
import { formatAngle, formatDecimal, formatDistance, formatNumber, formatWhole, signedPercent } from './format';
import { icon } from './icons';
import { layerShown } from './layers';
import { displayZone } from './observer';
import type { Panel } from './panels';
import { EARTH_AND_MOON, homeOf, INNER_PLANETS } from './presets';
import { S } from './strings';
import { dayOfYear, daysInYear, fromWallTime, HOUR, toWallTime } from './time';
import { createYearChart, type YearData } from './year-chart';

/** `onLeave`: the visitor wants to see it in space, which needs the room this panel takes. */
export function createNumbersPanel(ctx: UiContext, onLeave: () => void): Panel {
  const parts = [
    orbitSection(ctx, 'earth', onLeave), orbitSection(ctx, 'moon', onLeave), tideSection(ctx, onLeave), sunlightSection(ctx),
  ];
  const body = h('div', { class: 'numbers' }, {}, h('p', { class: 'intro' }, {}, S.numbers.intro), ...parts.map(({ el }) => el));
  return { title: S.numbers.title, body, update: (state) => { for (const part of parts) part.update(state); } };
}

interface Section { el: HTMLElement; update(state: State): void }

/** Shows a layer in space, from where it can be seen. */
function seeInSpace(ctx: UiContext, layer: keyof Layers, view: Viewpoint, onLeave: () => void): HTMLElement {
  return h('button', { type: 'button', class: 'button' }, {
    click: () => {
      const state = ctx.store.get();
      if (!layerShown(state, layer)) ctx.store.set({ layers: { ...state.layers, [layer]: true } });
      void ctx.view.flyTo(view);
      onLeave();
    },
  }, icon('globe'), S.numbers.inSpace);
}

/* ----------------------------------------------------------------------------- orbits */

/** Extremes over the centuries, so that the scale stands still while the marker moves. */
const SCALE_KM = { earth: [147_050_000, 152_140_000], moon: [356_300, 406_800] } as const;
const TIDES_VIEW: Viewpoint = {
  kind: 'orbit', target: 'earth', distanceKm: 45_000, azimuthDeg: 90, elevationDeg: 60, frame: 'sun', fovDeg: 45,
};
const ORBIT_VIEWS: Record<OrbitingBody, Viewpoint> = {
  earth: { ...INNER_PLANETS, distanceKm: 5.6e8, elevationDeg: 60 }, moon: { ...EARTH_AND_MOON, distanceKm: 1_400_000, elevationDeg: 60, frame: 'inertial' },
};

/** One digit more than elsewhere: the distance of the Sun changes by 3 % only. */
const precise = (km: number): string => (km < 1e6 ? formatDistance(km) : S.units.millionKm(formatDecimal(km / 1e6, 1), km / 1e6));

function orbitSection(ctx: UiContext, body: OrbitingBody, onLeave: () => void): Section {
  const text = S.numbers[body];
  const distance = h('p', { class: 'numbers-hero' });
  const marker = h('span', { class: 'orbit-marker' });
  const [low, high] = SCALE_KM[body];
  const end = (km: number, name: string): HTMLElement => h('span', {}, {}, name, h('br'), precise(km));
  const facts = createFacts();
  const turningPoint = (label: string): { row: HTMLElement; set(point: OrbitPoint, state: State): void } => {
    let ms = 0;
    const when = h('span'), far = h('small');
    const row = h('button', { type: 'button', class: 'list-button turning-point' }, {
      click: () => { ctx.store.set({ timeMs: clampTime(ms), playing: false }); },
    }, h('span', {}, {}, label), h('span', {}, {}, when, far));
    return { row, set: (point, state) => {
      ms = point.ms;
      setText(when, formatDate(ms, displayZone(state), { day: 'numeric', month: 'long', year: 'numeric' }));
      setText(far, precise(point.km));
    } };
  };
  const nearest = turningPoint(text.nearest), farthest = turningPoint(text.farthest);
  const el = h('section', {}, {},
    h('h3', {}, {}, text.title), distance,
    h('div', { class: 'orbit-scale', 'aria-hidden': 'true' }, {}, marker),
    h('div', { class: 'orbit-ends', 'aria-hidden': 'true' }, {}, end(low, S.numbers.near), end(high, S.numbers.far)),
    facts.el, h('div', { class: 'list' }, {}, nearest.row, farthest.row),
    h('p', { class: 'note' }, {}, text.shape), seeInSpace(ctx, 'orbitMarks', ORBIT_VIEWS[body], onLeave));

  return {
    el,
    update(state) {
      const { timeMs } = state, orbit = orbitState(body, timeMs);
      setText(distance, text.now(precise(orbit.distanceKm)));
      marker.style.left = `${(100 * (orbit.distanceKm - low) / (high - low)).toFixed(1)}%`;
      const size = 2 * Math.asin(BODIES[body === 'moon' ? 'moon' : 'sun'].radiusKm / orbit.distanceKm) / DEG;
      facts.set([
        [S.numbers.speed, S.numbers.kmPerSecond(formatDecimal(orbit.speedKmS, 2), formatWhole(Number((orbit.speedKmS * 3600).toPrecision(3))))],
        [text.size, formatAngle(size)],
        [text.tilt, `${formatDecimal(body === 'earth' ? axisTilt(timeMs) : moonOrbitTilt(timeMs), 1)}°`],
        [S.numbers.eccentricity, formatDecimal(orbit.eccentricity, 3)],
      ]);
      nearest.set(orbit.nearest, state);
      farthest.set(orbit.farthest, state);
    },
  };
}

/** Between the axis of the Earth and the upright on its orbit. */
export const axisTilt = (timeMs: number): number => angleBetweenDeg(rotate(bodyOrientation('earth', timeMs), [0, 1, 0]), [0, 1, 0]);

/** Between the orbit of the Moon and that of the Earth. */
export function moonOrbitTilt(timeMs: number): number {
  const at = (ms: number) => sub(bodyPosition('moon', ms), bodyPosition('earth', ms));
  const a = at(timeMs), b = at(timeMs + 6 * HOUR);
  return angleBetweenDeg(cross(a, b), [0, 1, 0]);
}

/* ------------------------------------------------------------------------------ years */

/** Noon of every day of the year that the clock shows, and where its months begin. */
function yearDays(year: number, zone: string): Omit<YearData, 'values'> {
  const count = daysInYear(year);
  const noon = (month: number, day: number): number => fromWallTime({ year, month, day, hour: 12, minute: 0, second: 0 }, zone);
  return {
    days: Array.from({ length: count }, (_, i) => noon(1, i + 1)),
    months: Array.from({ length: 12 }, (_, i) => {
      const start = noon(i + 1, 1);
      return { fraction: (dayOfYear(start, zone) - 1) / (count - 1), label: formatDate(start, zone, { month: 'short' }) };
    }),
  };
}

const goToDay = (ctx: UiContext) => (noonMs: number): void => {
  const state = ctx.store.get(), zone = displayZone(state);
  const day = toWallTime(noonMs, zone), clock = toWallTime(state.timeMs, zone);
  // Another day at the same hour, so that the view does not jump from night to day.
  ctx.store.set({ timeMs: clampTime(fromWallTime({ ...clock, year: day.year, month: day.month, day: day.day }, zone)) });
};

/* ------------------------------------------------------------------------------ tides */

function tideSection(ctx: UiContext, onLeave: () => void): Section {
  let record: TideRecord | null = null, drawn = '';
  const chart = createYearChart({
    label: S.numbers.tides.title,
    series: [
      { id: 'phase', name: S.numbers.tides.phase, color: '#338ced', mark: 'line' },
      { id: 'distance', name: S.numbers.tides.distance, color: '#e76624', mark: 'line' },
      // Off at first: with all four on, the tangle hides what each one does.
      { id: 'both', name: S.numbers.tides.both, color: '#00a888', mark: 'line', off: true },
      { id: 'measured', name: S.numbers.tides.measured, color: '#eef1f8', mark: 'dots' },
    ],
    min: -0.7, max: 0.7,
    ticks: [-0.5, 0, 0.5].map((value) => ({ value, label: value === 0 ? S.numbers.tides.average : signedPercent(value) })),
    format: signedPercent, missing: S.numbers.tides.missing, onPick: goToDay(ctx),
  });
  const toRecord = h('button', { type: 'button', class: 'button' }, {
    click: () => { if (record) ctx.store.set({ timeMs: clampTime(record.days[0]!.ms + 90 * 24 * HOUR), playing: false }); },
  });
  const table = h('tbody');
  const measured = h('div', { hidden: true }, {},
    h('table', { class: 'numbers-table' }, {}, h('caption', {}, {}, S.numbers.tides.tableTitle), table),
    h('p', {}, {}, S.numbers.tides.finding));
  void loadTideRecord().then((loaded) => {
    record = loaded;
    drawn = '';
    const means = tideMeans(loaded);
    table.replaceChildren(...(Object.keys(means) as (keyof TideMeans)[]).map((key) =>
      h('tr', {}, {}, h('th', { scope: 'row' }, {}, S.numbers.tides.rows[key]), h('td', {}, {}, S.numbers.tides.metres(formatDecimal(means[key], 2))))));
    measured.hidden = false;
  }).catch(() => { /* the computed lines do without it */ });

  return {
    el: h('section', {}, {}, h('h3', {}, {}, S.numbers.tides.title), h('p', {}, {}, S.numbers.tides.intro), chart.el, toRecord, measured,
      h('p', { class: 'note' }, {}, S.numbers.tides.note), seeInSpace(ctx, 'tides', TIDES_VIEW, onLeave)),
    update(state) {
      const zone = displayZone(state), { year } = toWallTime(state.timeMs, zone);
      const key = `${year} ${zone}`;
      const recordYear = record && new Date(record.days[0]!.ms).getUTCFullYear();
      setAttr(toRecord, 'hidden', recordYear === null || recordYear === year);
      if (recordYear !== null) setText(toRecord, S.numbers.tides.showRecord(String(recordYear)));
      if (key !== drawn) {
        drawn = key;
        const frame = yearDays(year, zone);
        const pulls = frame.days.map(tideState);
        chart.setData({ ...frame, values: {
          phase: pulls.map(({ phase }) => phase / AVERAGE_TIDE),
          distance: pulls.map(({ distance }) => distance / AVERAGE_TIDE),
          both: pulls.map(({ combined }) => combined / AVERAGE_TIDE - 1),
          measured: measuredOn(frame.days, record),
        } }, (ms) => formatDate(ms, zone, { day: 'numeric', month: 'long', year: 'numeric' }));
      }
      chart.setNow(dayOfYear(state.timeMs, zone) - 1);
    },
  };
}

const averageOf = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Measured range on each day, as a departure from the average of the record. */
function measuredOn(days: readonly number[], record: TideRecord | null): (number | null)[] {
  if (!record) return days.map(() => null);
  const mean = averageOf(record.days.flatMap(({ rangeM }) => rangeM ?? []));
  const dayNumber = (ms: number): number => Math.round((ms - record.days[0]!.ms) / (24 * HOUR));
  return days.map((ms) => {
    const range = record.days[dayNumber(ms)]?.rangeM;
    return range === null || range === undefined ? null : range / mean - 1;
  });
}

export interface TideMeans { spring: number; neap: number; near: number; far: number }
/** The sea answers this much later than the sky. */
const SEA_LAG_MS = 24 * HOUR;
const NEAR_MOON_KM = 368_000, FAR_MOON_KM = 401_000;

/** Average measured range at new and full Moon, at the quarters, and with the Moon near and far. */
export function tideMeans({ days }: TideRecord): TideMeans {
  const groups: Record<keyof TideMeans, number[]> = { spring: [], neap: [], near: [], far: [] };
  for (const { ms, rangeM } of days) {
    if (rangeM === null) continue;
    const { kind } = tideState(ms - SEA_LAG_MS), { distanceKm } = orbitState('moon', ms - SEA_LAG_MS);
    if (kind !== 'between') groups[kind].push(rangeM);
    if (distanceKm < NEAR_MOON_KM) groups.near.push(rangeM);
    if (distanceKm > FAR_MOON_KM) groups.far.push(rangeM);
  }
  return { spring: averageOf(groups.spring), neap: averageOf(groups.neap), near: averageOf(groups.near), far: averageOf(groups.far) };
}

/* --------------------------------------------------------------------------- sunlight */

function sunlightSection(ctx: UiContext): Section {
  let drawn = '';
  const chart = createYearChart({
    label: S.numbers.sunlight.chart,
    series: [
      { id: 'real', name: S.numbers.sunlight.real, color: '#d28e05', mark: 'line' },
      { id: 'circle', name: S.numbers.sunlight.circle, color: '#338ced', mark: 'dashed' },
    ],
    min: 0, max: 600, ticks: [0, 200, 400, 600].map((value) => ({ value, label: formatNumber(value) })),
    format: (value) => `${formatWhole(value)} W/m²`, missing: '', onPick: goToDay(ctx),
  });
  const title = h('h3'), finding = h('p'), effect = h('p');
  const facts = createFacts();
  return {
    el: h('section', {}, {}, title, h('p', {}, {}, S.numbers.sunlight.intro), chart.el, finding, effect, facts.el,
      h('p', { class: 'note' }, {}, S.numbers.sunlight.note)),
    update(state) {
      const spot = homeOf(state), zone = displayZone(state), { year } = toWallTime(state.timeMs, zone);
      const key = [spot.name, spot.latDeg, year, zone].join();
      if (key !== drawn) {
        drawn = key;
        const frame = yearDays(year, zone), light = frame.days.map((ms) => sunlight(spot.latDeg, ms));
        const real = light.map(({ wattsPerM2 }) => wattsPerM2);
        chart.setData({ ...frame, values: { real, circle: light.map(({ wattsPerM2, distanceFactor }) => wattsPerM2 / distanceFactor) } },
          (ms) => formatDate(ms, zone, { day: 'numeric', month: 'long', year: 'numeric' }));
        const least = Math.min(...real), most = Math.max(...real), nearEquator = Math.abs(spot.latDeg) < 10;
        setText(title, S.numbers.sunlight.title(spot.name));
        setText(finding, least < 1 ? S.numbers.sunlight.polar : S.numbers.sunlight[nearEquator ? 'timesEquator' : 'times'](formatDecimal(most / least, 1)));
        setText(effect, S.numbers.sunlight.effect[nearEquator ? 'equator' : spot.latDeg > 0 ? 'north' : 'south']);
      }
      chart.setNow(dayOfYear(state.timeMs, zone) - 1);
      const now = sunlight(spot.latDeg, state.timeMs);
      facts.set([
        [S.numbers.sunlight.day, S.numbers.sunlight.hours(formatDecimal(now.dayLengthHours, 1))],
        [S.numbers.sunlight.noon, now.noonAltDeg < 0 ? S.info.below : `${formatWhole(now.noonAltDeg)}°`],
        [S.numbers.sunlight.byDistance, signedPercent(now.distanceFactor - 1, 1)],
      ]);
    },
  };
}
