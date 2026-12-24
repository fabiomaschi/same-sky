import { DEFAULT_LAYERS, type Layers, type Pane, type SimState, type Viewpoint } from './types';

export const defaultState = (): SimState => ({
  timeMs: Date.now(),
  playing: true,
  rate: 1,
  layout: 'single',
  panes: [{
    id: 'main',
    view: {
      kind: 'orbit', target: 'earth', distanceKm: 32_000, azimuthDeg: 35, elevationDeg: 18,
      frame: 'sun', fovDeg: 45,
    },
  }],
  activePane: 0,
  layers: { ...DEFAULT_LAYERS },
  bodyScale: 1,
  selected: 'earth',
  selectedStar: null,
});

export type Listener = (state: Readonly<SimState>, previous: Readonly<SimState>) => void;

/**
 * Single source of truth. State objects are replaced, never mutated, so consumers can compare
 * with `===`. The clock ticks through here too: listeners run every frame, so keep them cheap.
 */
export class Store {
  private state: SimState;
  private listeners = new Set<Listener>();
  /** Simulated time that has passed but is not on the clock yet. */
  private owedMs = 0;

  constructor(initial: SimState = defaultState()) { this.state = initial; }

  get(): Readonly<SimState> { return this.state; }

  set(patch: Partial<SimState>): void {
    const previous = this.state;
    this.state = { ...previous, ...patch };
    for (const listener of [...this.listeners]) listener(this.state, previous);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  setLayers(patch: Partial<Layers>): void {
    this.set({ layers: { ...this.state.layers, ...patch } });
  }

  updatePane(index: number, patch: Partial<Pane>): void {
    this.set({ panes: this.state.panes.map((p, i) => (i === index ? { ...p, ...patch } : p)) });
  }

  /** Change the view of one pane immediately (no animation). */
  setView(view: Viewpoint, index = this.state.activePane): void {
    this.updatePane(index, { view });
  }

  /** Advance the clock by real elapsed milliseconds. */
  tick(elapsedMs: number): void {
    if (!this.state.playing) return;
    this.owedMs += elapsedMs * this.state.rate;
    // Under a daylight sky, very fast time would flash day and night many times a second, which can
    // trigger seizures. Whole days keep the hour, and show how the sky changes over the year instead.
    const step = stepsWholeDays(this.state) ? Math.trunc(this.owedMs / DAY_MS) * DAY_MS : this.owedMs;
    if (step === 0) return;
    this.owedMs -= step;
    this.set({ timeMs: clampTime(this.state.timeMs + step) });
  }
}

const DAY_MS = 86_400_000;
/** Three flashes per second is the accepted safety limit (WCAG 2.3.1). */
const MAX_DAYS_PER_SECOND = 2.5;

/**
 * True when the clock advances in whole days, so that the sky does not flash. Among the stars the horizon would whirl
 * around several times a second; in whole days it moves on by one degree each, and the seasons pass.
 */
export function stepsWholeDays({ rate, panes, layers }: Readonly<SimState>): boolean {
  return Math.abs(rate) > MAX_DAYS_PER_SECOND * 86_400 && panes.some(({ view, layers: own }) =>
    view.kind === 'stars' || isCloseToEarth(view) || view.kind === 'surface' && view.body === 'earth' && (own?.atmosphere ?? layers.atmosphere));
}

/** Close enough for the turning Earth to fill much of the picture: at such speeds its clouds and continents flicker. */
const isCloseToEarth = (view: Viewpoint): boolean => view.kind === 'orbit' && view.target === 'earth' && view.distanceKm < 100_000;

/** The moment that a pane shows. */
export const paneTime = ({ timeMs, panes, activePane }: Readonly<SimState>, index = activePane): number =>
  clampTime(timeMs + (panes[index]?.daysLater ?? 0) * DAY_MS);

/** The ephemeris stays trustworthy well beyond this; textures and star positions less so. */
export const MIN_TIME = Date.UTC(1600, 0, 1);
export const MAX_TIME = Date.UTC(2400, 0, 1);
export const clampTime = (t: number): number => Math.min(MAX_TIME, Math.max(MIN_TIME, t));
