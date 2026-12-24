import {
  DEFAULT_LAYERS, type Layers, type Layout, type Pane, type SimState, type Tour,
} from '../core/types';

/** Everything the simulation needs to show one step, whichever step the reader came from. */
export interface ResolvedStep {
  timeMs: number;
  rate: number;
  playing: boolean;
  stopAtMs: number | null;
  layout: Layout;
  panes: Pane[];
  layers: Layers;
  bodyScale: number;
  transitionMs: number;
}

export const DEFAULT_TRANSITION_MS = 1500;

/**
 * A step only writes down what changes, so its full picture is the sum of all steps before it.
 * Adding them up from the start, instead of patching the live state, makes Back, Next and
 * jumping straight to a step all end in the same place.
 */
export function resolveStep(tour: Tour, index: number, base: Readonly<SimState>): ResolvedStep {
  let resolved: ResolvedStep = {
    timeMs: base.timeMs,
    rate: 1,
    playing: false,
    stopAtMs: null,
    layout: 'single',
    panes: base.panes.slice(0, 1),
    layers: { ...DEFAULT_LAYERS },
    bodyScale: 1,
    transitionMs: DEFAULT_TRANSITION_MS,
  };
  for (const step of tour.steps.slice(0, index + 1)) {
    // A step that ran until stopAt leaves the clock there, paused.
    const stopped = resolved.stopAtMs !== null;
    resolved = {
      timeMs: step.time !== undefined ? Date.parse(step.time) : resolved.stopAtMs ?? resolved.timeMs,
      rate: step.rate ?? resolved.rate,
      playing: step.playing ?? (resolved.playing && !stopped),
      stopAtMs: step.stopAt !== undefined ? Date.parse(step.stopAt) : null,
      layout: step.layout ?? resolved.layout,
      panes: step.panes ?? resolved.panes,
      layers: { ...resolved.layers, ...step.layers },
      bodyScale: step.bodyScale ?? resolved.bodyScale,
      transitionMs: step.transitionMs ?? DEFAULT_TRANSITION_MS,
    };
  }
  return resolved;
}
