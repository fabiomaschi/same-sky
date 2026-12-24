/**
 * Shareable links: the whole simulation state lives in the URL hash.
 *
 * Links come from strangers, so nothing in them is trusted. A value of the wrong type rejects the link;
 * a number outside its range is brought back into it.
 */
import { language } from './i18n';
import { clampTime } from './store';
import {
  BODY_IDS, DEFAULT_LAYERS,
  type BodyId, type Layers, type Layout, type Pane, type Quat, type SimState, type StarsView, type SurfaceView, type Vec3,
  type Viewpoint,
} from './types';

const KEYS = ['timeMs', 'playing', 'rate', 'layout', 'panes', 'activePane', 'layers', 'bodyScale', 'selected', 'selectedStar'] as const;

export function encodeState(state: Readonly<SimState>): string {
  const picked = Object.fromEntries(KEYS.map((k) => [k, state[k]]));
  return '#s=' + encodeURIComponent(JSON.stringify({ ...picked, lang: language }));
}

/** A view that carries the name of a place. */
export type NamedView = SurfaceView | StarsView;

/**
 * Returns null for anything malformed. `radiiKm` keeps orbiting cameras out of the inside of bodies.
 * `localName` gives the name of a place in our language, for links made in another one.
 */
export function decodeState(
  hash: string, radiiKm: Readonly<Record<BodyId, number>>, localName: (view: NamedView) => string,
): Partial<SimState> | null {
  if (!hash.startsWith('#s=')) return null;
  try {
    const raw = record(JSON.parse(decodeURIComponent(hash.slice(3))));
    const state = readState(raw, radiiKm);
    // Links from before there was a second language do not name theirs.
    const foreign = raw.lang !== undefined && text(raw.lang) !== language;
    if (foreign && state.panes) state.panes = state.panes.map((pane) => translate(pane, localName));
    return state;
  } catch {
    return null;
  }
}

type Fields = Record<string, unknown>;

const MAX_RATE = 31_557_600; // a year per second
const MAX_PANES = 4;
const MAX_TEXT = 80;
/** Highest number in the Hipparcos catalogue. */
const MAX_HIP = 120_416;
/** Well beyond Neptune, well short of where doubles lose the Earth's radius. */
const MAX_DISTANCE_KM = 1e11;

function readState(raw: Fields, radiiKm: Readonly<Record<BodyId, number>>): Partial<SimState> {
  const state: Partial<SimState> = {};
  if (raw.timeMs !== undefined) state.timeMs = clampTime(number(raw.timeMs));
  if (raw.playing !== undefined) state.playing = boolean(raw.playing);
  if (raw.rate !== undefined) state.rate = clamp(number(raw.rate), -MAX_RATE, MAX_RATE);
  if (raw.bodyScale !== undefined) state.bodyScale = clamp(number(raw.bodyScale), 1, 1500);
  if (raw.selected !== undefined) state.selected = raw.selected === null ? null : body(raw.selected);
  if (raw.selectedStar !== undefined) {
    state.selectedStar = raw.selectedStar === null ? null : clamp(Math.trunc(number(raw.selectedStar)), 1, MAX_HIP);
    if (state.selectedStar !== null) state.selected = null;
  }
  if (raw.layers !== undefined) state.layers = { ...DEFAULT_LAYERS, ...layers(raw.layers) };
  if (raw.panes !== undefined) {
    if (!Array.isArray(raw.panes) || raw.panes.length < 1 || raw.panes.length > MAX_PANES) fail();
    state.panes = raw.panes.map((entry, index) => pane(entry, index, radiiKm));
    state.layout = 'single';
    if (raw.layout !== undefined && state.panes.length > 1) state.layout = oneOf<Layout>(raw.layout, ['single', 'inset', 'columns', 'pair']);
    state.activePane = clamp(Math.trunc(number(raw.activePane ?? 0)), 0, state.panes.length - 1);
  }
  return state;
}

/** Without its title, which is in the other language, a pane is called after what it shows. */
function translate({ title: _, view, ...pane }: Pane, localName: (view: NamedView) => string): Pane {
  return { ...pane, view: view.kind === 'surface' || view.kind === 'stars' ? { ...view, placeName: localName(view) } : view };
}

function pane(value: unknown, index: number, radiiKm: Readonly<Record<BodyId, number>>): Pane {
  const raw = record(value);
  return {
    // Our own ids, because two panes with the same one would share a camera.
    id: index === 0 ? 'main' : `pane-${index}`,
    ...(raw.title !== undefined && { title: text(raw.title) }),
    view: view(record(raw.view), radiiKm),
    ...(raw.layers !== undefined && { layers: layers(raw.layers) }),
    ...(raw.daysLater !== undefined && { daysLater: clamp(Math.trunc(number(raw.daysLater)), -366, 366) }),
  };
}

function view(raw: Fields, radiiKm: Readonly<Record<BodyId, number>>): Viewpoint {
  const fovDeg = clamp(number(raw.fovDeg), 0.3, 100);
  switch (raw.kind) {
    case 'orbit': {
      const target = body(raw.target);
      return {
        kind: 'orbit', target, fovDeg,
        distanceKm: clamp(number(raw.distanceKm), radiiKm[target] * 1.04, MAX_DISTANCE_KM),
        azimuthDeg: wrap(number(raw.azimuthDeg)),
        elevationDeg: clamp(number(raw.elevationDeg), -90, 90),
        frame: oneOf(raw.frame, ['inertial', 'sun', 'body']),
      };
    }
    case 'surface':
      return {
        kind: 'surface', fovDeg,
        body: oneOf(raw.body, ['earth', 'moon']),
        latDeg: clamp(number(raw.latDeg), -90, 90),
        lonDeg: wrap(number(raw.lonDeg)),
        placeName: text(raw.placeName),
        lookAzDeg: wrap(number(raw.lookAzDeg)),
        lookAltDeg: clamp(number(raw.lookAltDeg), -90, 90),
        ...(raw.track !== undefined && { track: body(raw.track) }),
      };
    case 'free': {
      const position = numbers(raw.positionKm, 3).map((v) => clamp(v, -MAX_DISTANCE_KM, MAX_DISTANCE_KM));
      const orientation = numbers(raw.orientation, 4);
      const size = Math.hypot(...orientation);
      if (!(size > 1e-6 && Number.isFinite(size))) fail();
      return {
        kind: 'free', fovDeg,
        positionKm: position as unknown as Vec3,
        orientation: orientation.map((v) => v / size) as unknown as Quat,
      };
    }
    case 'galaxy':
      return {
        kind: 'galaxy', fovDeg,
        distanceLy: clamp(number(raw.distanceLy), 1000, 1_000_000),
        azimuthDeg: wrap(number(raw.azimuthDeg)),
        elevationDeg: clamp(number(raw.elevationDeg), -90, 90),
      };
    case 'stars':
      return {
        kind: 'stars', fovDeg,
        latDeg: clamp(number(raw.latDeg), -90, 90),
        lonDeg: wrap(number(raw.lonDeg)),
        placeName: text(raw.placeName),
        arrangement: oneOf(raw.arrangement, ['dome', 'space']),
        colorBy: oneOf(raw.colorBy, ['now', 'night', 'ever']),
        frame: oneOf(raw.frame, ['stars', 'horizon']),
        distanceLy: clamp(number(raw.distanceLy), 1, 1_000_000),
        azimuthDeg: wrap(number(raw.azimuthDeg)),
        elevationDeg: clamp(number(raw.elevationDeg), -90, 90),
      };
    default: return fail();
  }
}

function layers(value: unknown): Partial<Layers> {
  const raw = record(value);
  const known = (Object.keys(DEFAULT_LAYERS) as (keyof Layers)[]).filter((key) => raw[key] !== undefined);
  return Object.fromEntries(known.map((key) => [key, boolean(raw[key])]));
}

function fail(): never { throw new Error('Malformed link'); }
function record(value: unknown): Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Fields : fail();
}
function number(value: unknown): number { return typeof value === 'number' && Number.isFinite(value) ? value : fail(); }
function numbers(value: unknown, count: number): number[] {
  return Array.isArray(value) && value.length === count ? value.map(number) : fail();
}
function boolean(value: unknown): boolean { return typeof value === 'boolean' ? value : fail(); }
function text(value: unknown): string { return typeof value === 'string' ? value.slice(0, MAX_TEXT) : fail(); }
function oneOf<T extends string>(value: unknown, options: readonly T[]): T {
  return options.find((option) => option === value) ?? fail();
}
function body(value: unknown): BodyId { return oneOf(value, BODY_IDS); }
function clamp(value: number, min: number, max: number): number { return Math.min(max, Math.max(min, value)); }
/** Any angle to -180 … 180. */
function wrap(deg: number): number { return deg >= -180 && deg <= 180 ? deg : ((deg % 360) + 540) % 360 - 180; }
