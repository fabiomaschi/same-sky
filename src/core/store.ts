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
});

export type Listener = (state: Readonly<SimState>, previous: Readonly<SimState>) => void;

/**
 * Single source of truth. State objects are replaced, never mutated, so consumers can compare
 * with `===`. The clock ticks through here too: listeners run every frame, so keep them cheap.
 */
export class Store {
  private state: SimState;
  private listeners = new Set<Listener>();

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
    if (this.state.playing) this.set({ timeMs: clampTime(this.state.timeMs + elapsedMs * this.state.rate) });
  }
}

/** The ephemeris stays trustworthy well beyond this; textures and star positions less so. */
export const MIN_TIME = Date.UTC(1600, 0, 1);
export const MAX_TIME = Date.UTC(2400, 0, 1);
export const clampTime = (t: number): number => Math.min(MAX_TIME, Math.max(MIN_TIME, t));
