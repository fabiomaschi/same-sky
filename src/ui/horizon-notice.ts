/** Says so when the followed body is below the horizon, and offers the time at which it rises. */
import { skyPosition } from '../astro';
import { clampTime } from '../core/store';
import type { BodyId, SurfaceView } from '../core/types';
import type { UiContext } from './context';
import { formatDate } from './describe';
import { h, setAttr, setText } from './dom';
import { activeView, displayZone } from './observer';
import { S } from './strings';
import { DAY, HOUR, MINUTE } from './time';
import { nextRise } from './sky-times';

let cached: { key: string; fromMs: number; riseMs: number | null } | null = null;
/** The search is slow, and its answer holds until that moment. */
function nextRiseCached(body: BodyId, view: SurfaceView, timeMs: number): number | null {
  const key = [body, view.body, view.latDeg, view.lonDeg].join();
  if (!cached || cached.key !== key || timeMs < cached.fromMs || timeMs > (cached.riseMs ?? cached.fromMs + 6 * HOUR)) {
    cached = { key, fromMs: timeMs, riseMs: nextRise(body, view, timeMs) };
  }
  return cached.riseMs;
}

export function createHorizonNotice(ctx: UiContext): HTMLElement {
  let riseMs: number | null = null;
  const text = h('span', { role: 'status' });
  const go = h('button', { type: 'button', class: 'button' }, {
    click: () => {
      const view = activeView(ctx.store.get());
      if (riseMs === null || view.kind !== 'surface') return;
      // A little later, when it stands clear of the ground.
      ctx.store.set({ timeMs: clampTime(riseMs + (view.body === 'earth' ? 20 * MINUTE : DAY)), playing: false });
    },
  }, S.look.goToRise);
  const el = h('div', { class: 'horizon-notice', hidden: true }, {}, text, go);

  ctx.onTick((state) => {
    const view = activeView(state);
    const body = view.kind === 'surface' && view.track !== view.body ? view.track : undefined;
    const sky = view.kind === 'surface' && body ? skyPosition(body, view, state.timeMs) : null;
    const down = sky !== null && sky.altDeg < -sky.angularDiameterDeg / 2;
    setAttr(el, 'hidden', !down);
    if (!down || view.kind !== 'surface' || !body) { setText(text, ''); return; }
    riseMs = nextRiseCached(body, view, state.timeMs);
    setAttr(go, 'hidden', riseMs === null);
    const rises = riseMs === null ? S.look.staysDown : S.look.rises(formatDate(riseMs, displayZone(state), {
      weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    }));
    setText(text, `${S.look.isDown(S.theBody[body])} ${rises}`);
  });
  return el;
}
