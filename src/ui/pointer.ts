/** A small arrow at the edge of the sky, pointing back to what the visitor was looking for. */
import { bodyPosition } from '../astro';
import { normalize, sub } from '../core/vec';
import { cameraPose, locate, type Spot } from '../render';
import { verticalFov } from '../render/view3d';
import type { State, UiContext } from './context';
import { h, setAttr, setText } from './dom';
import type { BodyTarget, Target } from './finder';
import { icon } from './icons';
import { activeView } from './observer';
import { S } from './strings';

const EDGE_PX = 26, TOP_PX = 96;

export function createPointer(ctx: UiContext): HTMLElement {
  const arrow = icon('right');
  const name = h('span');
  const el = h('button', { type: 'button', class: 'pointer', hidden: true }, {
    click: () => {
      const target = ctx.finder.target(ctx.store.get());
      if (!target) return;
      if (target.type === 'body') ctx.finder.goToBody(target.body);
      else ctx.finder.point(target.sky);
    },
  }, arrow, name);

  const place = (): void => {
    const state = ctx.store.get(), target = ctx.finder.target(state);
    const spot = target && spotOf(ctx, state, target);
    setAttr(el, 'hidden', !spot || spot.inside);
    if (!target || !spot || spot.inside) return;
    const rect = ctx.view.paneRects()[state.activePane]!;
    setText(name, target.name);
    setAttr(el, 'aria-label', S.find.back(target.name));
    // The label goes to the side that has room.
    el.classList.toggle('flipped', spot.x > rect.x + rect.width / 2);
    // Clear of the buttons at the top and of the time bar.
    const bottom = innerHeight - (document.querySelector('.timebar')?.clientHeight ?? 0) - EDGE_PX;
    el.style.left = `${spot.x.toFixed(0)}px`;
    el.style.top = `${Math.min(bottom, Math.max(TOP_PX, spot.y)).toFixed(0)}px`;
    arrow.style.transform = `rotate(${spot.angleDeg.toFixed(0)}deg)`;
  };
  // On every frame and not on every change: a camera also moves while time stands still.
  const run = (): void => { requestAnimationFrame(run); place(); };
  run();
  return el;
}

function spotOf({ view }: UiContext, state: State, target: Target): Spot | null {
  if (target.type === 'body') return spotOfBody(view.paneRects()[state.activePane]!, state, target);
  const subject = target.type === 'star' ? { star: state.selectedStar! } : { constellation: target.constellation.id };
  const spot = view.locate(subject, state.activePane, EDGE_PX);
  // Turning would not help: the card says when it rises.
  return spot?.underGround ? null : spot;
}

function spotOfBody(rect: ReturnType<UiContext['view']['paneRects']>[number], state: State, { body }: BodyTarget): Spot | null {
  const view = activeView(state);
  // Among the stars, all the planets are in the middle.
  if (view.kind === 'stars' || view.kind === 'galaxy') return null;
  const { positionKm, orientation, fovDeg } = cameraPose(view, state.timeMs);
  return locate({ rect, orientation, fovDeg: verticalFov(view, fovDeg, rect.width / rect.height) },
    normalize(sub(bodyPosition(body, state.timeMs), positionKm)), EDGE_PX);
}
