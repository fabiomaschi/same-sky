/** Going to an event: a moment, a viewpoint and, for as long as the visitor stays, a few extra layers. */
import type { BodyId, Layers, SimState, Viewpoint } from '../core/types';
import type { UiContext } from './context';
import { activeView } from './observer';
import { withoutEnlargement } from './presets';
import { DAY } from './time';

export interface Destination { timeMs: number; view: Viewpoint; layers?: Partial<Layers>; selected?: BodyId }

function sameSubject(a: Viewpoint, b: Viewpoint): boolean {
  if (a.kind === 'orbit' && b.kind === 'orbit') return a.target === b.target;
  if (a.kind === 'surface' && b.kind === 'surface') return a.body === b.body && a.latDeg === b.latDeg && a.lonDeg === b.lonDeg;
  return a.kind === b.kind;
}

/** Another place or another time. Circling the same body, or letting time run around the event, is still the visit. */
export const hasLeft = ({ timeMs, layout, panes }: Readonly<SimState>, to: Destination): boolean =>
  layout !== 'single' || Math.abs(timeMs - to.timeMs) > 2 * DAY || !sameSubject(panes[0]!.view, to.view);

/**
 * Returns the function that goes there, in a single view and with time standing still. The extra
 * layers belong to that view alone, so the visitor's own settings are untouched when they go away.
 */
export function createVisits(ctx: UiContext): (to: Destination) => void {
  let current: Destination | null = null;
  ctx.onChange((state) => {
    if (!current || !hasLeft(state, current)) return;
    const { layers } = current;
    current = null;
    // Anything else, such as a tour, has arranged its own layers by now.
    if (layers && state.panes[0]!.layers === layers) ctx.store.updatePane(0, { layers: undefined });
  });
  return (to) => {
    current = null;
    const state = ctx.store.get();
    ctx.store.set({
      ...withoutEnlargement(state),
      timeMs: to.timeMs, playing: false, rate: 1,
      layout: 'single', panes: [{ id: 'main', view: activeView(state), layers: to.layers }], activePane: 0,
      ...(to.selected && { selected: to.selected, selectedStar: null }),
    });
    void ctx.view.flyTo(to.view);
    current = to;
  };
}
