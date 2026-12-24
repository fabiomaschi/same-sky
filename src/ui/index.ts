import type { Store } from '../core/store';
import type { View3D } from '../render';
import { mountTourCard, type TourPlayer } from '../tours';
import { createSchedule, type UiContext } from './context';
import { h, setAttr } from './dom';
import { createEventsPanel } from './events';
import { createHelp } from './help';
import { createHorizonNotice } from './horizon-notice';
import { createInfoCard } from './info';
import { createLayersPanel } from './layers';
import { createLookStrip } from './look';
import { createPaneTitles } from './pane-titles';
import { PanelHost } from './panels';
import { bindShortcuts } from './shortcuts';
import { createStarPanel } from './star-panel';
import { createTimeBar } from './timebar';
import { createTopBar } from './topbar';
import { createTourMenu } from './tour-menu';
import './ui.css';
import { createViewpointPanel } from './viewpoint';
import { createWelcome } from './welcome';

const TOAST_MS = 4500;
/** Up to the size of a laptop, an open panel covers part of what one has just asked to see. */
const smallScreen = matchMedia('(max-width: 1500px)');

function createToast(): { el: HTMLElement; show(message: string): void } {
  const el = h('p', { class: 'toast', role: 'status' });
  let timer = 0;
  return {
    el,
    show(message) {
      el.textContent = message;
      clearTimeout(timer);
      timer = window.setTimeout(() => { el.textContent = ''; }, TOAST_MS);
    },
  };
}

/** Builds the whole interface. Everything in it reads from the store and writes to the store. */
export function mountUI(root: HTMLElement, deps: { store: Store; view: View3D; player: TourPlayer }): void {
  const { store, player } = deps;
  const toast = createToast();
  const ctx: UiContext = { ...deps, ...createSchedule(store), toast: toast.show };

  /** Get the panel out of the way once a choice is made. */
  const closeIfCovering = (): void => {
    if (smallScreen.matches || store.get().layout !== 'single') panels.close();
  };
  const viewpoint = createViewpointPanel(ctx, closeIfCovering);
  const panels = new PanelHost(ctx, {
    viewpoint,
    tours: createTourMenu(ctx),
    events: createEventsPanel(ctx, closeIfCovering),
    stars: createStarPanel(ctx, () => { panels.close(); }),
    layers: createLayersPanel(ctx),
  });
  const help = createHelp();
  const welcome = createWelcome({
    toCity: () => { panels.open('viewpoint'); viewpoint.findCity(); },
    toTours: () => { panels.open('tours'); },
  });

  const timeBar = createTimeBar(ctx);
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--timebar', `${timeBar.offsetHeight}px`);
  }).observe(timeBar);

  root.append(
    createPaneTitles(ctx),
    createTopBar(ctx, panels, help.open),
    panels.el,
    h('div', { class: 'dock' }, {}, createHorizonNotice(ctx), createInfoCard(ctx), createLookStrip(ctx)),
    timeBar,
    ...(welcome ? [welcome.el] : []),
    toast.el, help.el);
  mountTourCard(root, player);

  bindShortcuts(ctx, { panels, openHelp: help.open, dismissWelcome: () => { welcome?.dismiss(); } });
  player.subscribe(() => {
    if (!player.current) return;
    panels.close();
    welcome?.dismiss();
  });
  ctx.onChange(({ layout }) => { setAttr(document.documentElement, 'data-layout', layout); });
}
