import { paneTime } from '../core/store';
import type { SimState } from '../core/types';
import { paneRects } from '../render';
import type { UiContext } from './context';
import { datedTitle, paneTitle } from './describe';
import { h, setAttr, setPressed, setText } from './dom';
import { formatNumber } from './format';
import { isComparingNights, LOW_INSET_PX } from './presets';
import { S } from './strings';
import { DAY } from './time';

const MARGIN_PX = 8;

/** Lower edge of the buttons at the top right, or 0 while they are hidden (during a tour). */
const topBarBottom = (): number => document.querySelector('.topbar nav')?.getBoundingClientRect().bottom ?? 0;

/** A title on each pane. With several panes it is also the button that makes one the active one. */
export function createPaneTitles(ctx: UiContext): HTMLElement {
  // The panes fill this element, which a tour makes smaller than the window.
  const canvasHost = document.querySelector<HTMLElement>('#view')!;
  const root = h('div', { class: 'pane-titles' });
  const titles: HTMLButtonElement[] = [];

  const place = (state: Readonly<SimState>): void => {
    const { offsetLeft, offsetTop, clientWidth, clientHeight } = canvasHost;
    const rects = paneRects(state.layout, state.panes.length, clientWidth, clientHeight);
    const clearTop = topBarBottom() + MARGIN_PX;
    while (titles.length < rects.length) {
      const index = titles.length;
      const button = h('button', { type: 'button', class: 'pane-title' }, {
        click: () => { ctx.store.set({ activePane: index }); },
      });
      titles.push(button);
      root.append(button);
    }
    titles.forEach((button, i) => {
      const rect = rects[i], pane = state.panes[i];
      // A view that fills the window is already named at the top left, unless a tour gave it a title.
      const fillsWindow = state.layout === 'single' || (state.layout === 'inset' && i === 0);
      const enlarged = state.layout === 'inset' && i === 0 && state.bodyScale > 1 && !ctx.player.current;
      button.hidden = !rect || !pane || (fillsWindow && !pane.title && !enlarged);
      if (!rect || !pane || button.hidden) return;
      const active = i === state.activePane;
      const title = enlarged ? S.view.enlarged(formatNumber(state.bodyScale))
        : isComparingNights(state) && !pane.title ? datedTitle(pane, paneTime(state, i)) : paneTitle(pane);
      const above = state.layout === 'inset' && i === 1 && rect.height < LOW_INSET_PX;
      button.classList.toggle('above', above);
      setText(button, title);
      setPressed(button, active);
      setAttr(button, 'aria-label', active ? S.view.paneActive(title) : S.view.paneActivate(title));
      Object.assign(button.style, {
        top: `${Math.round(above ? offsetTop + rect.y : Math.max(clearTop, offsetTop + rect.y + MARGIN_PX))}px`,
        left: `${Math.round(offsetLeft + rect.x + rect.width / 2)}px`,
        maxWidth: `${Math.round(rect.width - 2 * MARGIN_PX)}px`,
      });
    });
  };

  let previous: Readonly<SimState> | null = null;
  ctx.onChange((state) => {
    const sameDate = !isComparingNights(state) || Math.floor(state.timeMs / DAY) === Math.floor((previous?.timeMs ?? 0) / DAY);
    if (previous && sameDate && previous.layout === state.layout && previous.panes === state.panes
      && previous.activePane === state.activePane && previous.bodyScale === state.bodyScale) return;
    previous = state;
    place(state);
  });
  // Also reports once at the start, when the rest of the interface is in place.
  new ResizeObserver(() => { place(ctx.store.get()); }).observe(canvasHost);
  return root;
}
