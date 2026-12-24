import type { Store } from '../core/store';
import type { SimState, Tour, Viewpoint } from '../core/types';
import { resolveStep } from './resolve';

/**
 * The only parts of View3D a tour needs, which also keeps the player testable without WebGL.
 * flyTo starts from what is on screen, not from the store, and respects "reduced motion".
 */
export interface CameraPilot {
  flyTo(view: Viewpoint, opts?: { pane?: number; ms?: number }): Promise<void>;
  /** Draws one constellation brighter than the rest; null = none. */
  highlightConstellation(id: string | null): void;
}

/** Longest gap between two clock ticks (see main.ts), plus some slack. */
const MAX_TICK_MS = 1000;
/** Free exploration counts as "live" when its clock ran at normal speed this close to now. */
const LIVE_TOLERANCE_MS = 60_000;

const wait = (ms: number): Promise<void> => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * Plays a tour by writing to the same store as every other control. The reader can drag the
 * camera and change the clock during a step; the next step simply takes over again.
 */
export class TourPlayer {
  private active: { tour: Tour; index: number } | null = null;
  private beforeTour: { state: Readonly<SimState>; live: boolean } | null = null;
  private listeners = new Set<() => void>();
  /** Changes with every step, so that a slow transition can tell it has been overtaken. */
  private run = 0;
  private stopAtMs: number | null = null;

  constructor(private store: Store, private view: CameraPilot, private tours: readonly Tour[]) {
    store.subscribe((now, before) => { this.pauseAtStop(now, before); });
  }

  get current(): Readonly<{ tour: Tour; index: number }> | null { return this.active; }

  /** Called whenever the current step changes, and when a tour ends. */
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  start(tourId: string, step = 0): void {
    const tour = this.tours.find((t) => t.id === tourId);
    if (!tour) throw new Error(`Unknown tour "${tourId}"`);
    if (!this.beforeTour) {
      const state = this.store.get();
      const live = state.playing && state.rate === 1
        && Math.abs(state.timeMs - Date.now()) < LIVE_TOLERANCE_MS;
      this.beforeTour = { state, live };
    }
    this.show(tour, step);
  }

  next(): void {
    if (this.active && this.active.index < this.active.tour.steps.length - 1) this.goTo(this.active.index + 1);
  }

  previous(): void {
    if (this.active && this.active.index > 0) this.goTo(this.active.index - 1);
  }

  /** Also restarts the current step when given its own index. */
  goTo(index: number): void {
    if (this.active) this.show(this.active.tour, index);
  }

  /** End the tour and put free exploration back the way it was. */
  stop(): void {
    if (!this.active || !this.beforeTour) return;
    const { state, live } = this.beforeTour;
    this.run++;
    this.active = null;
    this.beforeTour = null;
    this.stopAtMs = null;
    this.store.set({ ...state, timeMs: live ? Date.now() : state.timeMs });
    this.view.highlightConstellation(null);
    // A flight may still be under way; a zero-length one replaces it.
    state.panes.forEach((pane, i) => { void this.view.flyTo(pane.view, { pane: i, ms: 0 }); });
    this.notify();
  }

  private show(tour: Tour, requested: number): void {
    const index = Math.min(Math.max(0, Math.trunc(requested) || 0), tour.steps.length - 1);
    const run = ++this.run;
    this.active = { tour, index };
    const step = resolveStep(tour, index, this.beforeTour?.state ?? this.store.get());
    const ms = step.transitionMs;

    this.stopAtMs = null;
    this.store.set({
      timeMs: step.timeMs,
      rate: step.rate,
      playing: false,
      layout: step.layout,
      panes: step.panes,
      activePane: 0,
      layers: step.layers,
      bodyScale: step.bodyScale,
      selected: null,
      selectedStar: null,
    });
    // Unlike the rest of a step, a pointing finger does not stay for the next one.
    this.view.highlightConstellation(tour.steps[index]!.highlight ?? null);
    const flights = step.panes.map((pane, i) => this.view.flyTo(pane.view, { pane: i, ms }));
    this.notify();

    // The clock waits for the camera: motion on top of motion is hard to read. The timeout is a
    // safety net for flights that the reader interrupted by dragging.
    void Promise.race([Promise.allSettled(flights), wait(ms + 500)]).then(() => {
      if (run !== this.run) return;
      this.stopAtMs = step.stopAtMs;
      if (step.playing) this.store.set({ playing: true });
    });
  }

  /** Halts the running clock exactly at stopAt. Pressing play again carries on beyond it. */
  private pauseAtStop(now: Readonly<SimState>, before: Readonly<SimState>): void {
    const stop = this.stopAtMs;
    if (stop === null || !now.playing || !before.playing || now.timeMs === before.timeMs) return;
    const direction = Math.sign(now.rate);
    const crossed = (before.timeMs - stop) * direction < 0 && (now.timeMs - stop) * direction >= 0;
    // A larger jump than the clock can make is the reader moving the time slider: leave it alone.
    const ticked = Math.abs(now.timeMs - before.timeMs) <= MAX_TICK_MS * Math.abs(now.rate);
    if (!crossed || !ticked) return;
    this.stopAtMs = null;
    this.store.set({ timeMs: stop, playing: false });
  }

  private notify(): void {
    for (const fn of [...this.listeners]) fn();
  }
}
