import type { Store } from '../core/store';
import type { View3D } from '../render';
import { mountTourCard, type TourPlayer } from '../tours';
import { createSchedule, type UiContext } from './context';
import { h, setAttr } from './dom';
import { createEventsPanel } from './events';
import { createFindPanel } from './find';
import { Finder } from './finder';
import { createHelp } from './help';
import { createHorizonNotice } from './horizon-notice';
import { createInfoCard } from './info';
import { createLayersPanel } from './layers';
import { createLookStrip } from './look';
import { createNumbersPanel } from './numbers';
import { createOutsideControls } from './outside';
import { createPaneTitles } from './pane-titles';
import { PanelHost } from './panels';
import { createPointer } from './pointer';
import { rememberPlace } from './presets';
import { bindShortcuts } from './shortcuts';
import { createStarPanel } from './star-panel';
import { createTargetCard } from './target-card';
import { createTimeBar } from './timebar';
import { createTopBar } from './topbar';
import { createTourMenu } from './tour-menu';
import './ui.css';
import { createViewpointPanel } from './viewpoint';
import { createWelcome } from './welcome';

export { localName } from './place-names';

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
  const ctx: UiContext = { ...deps, ...createSchedule(store), finder: new Finder(store, deps.view), toast: toast.show };

  /** Get the panel out of the way once a choice is made. */
  const closeIfCovering = (): void => {
    if (smallScreen.matches || store.get().layout !== 'single') panels.close();
  };
  const viewpoint = createViewpointPanel(ctx, closeIfCovering);
  const find = createFindPanel(ctx, closeIfCovering);
  const panels = new PanelHost(ctx, {
    viewpoint,
    find,
    tours: createTourMenu(ctx),
    events: createEventsPanel(ctx, closeIfCovering),
    stars: createStarPanel(ctx, () => { panels.close(); }),
    layers: createLayersPanel(ctx),
    numbers: createNumbersPanel(ctx, () => { panels.close(); }),
  });
  const help = createHelp();
  const welcome = createWelcome(ctx, {
    toCity: () => { panels.open('viewpoint'); viewpoint.findCity(); },
    toTours: () => { panels.open('tours'); },
  });

  // Only one of the two is open at a time: together they would cover half the stars.
  const outside = createOutsideControls(ctx, () => { targetCard.collapse(); });
  const targetCard = createTargetCard(ctx, (open) => { outside.makeRoom(open); });

  const timeBar = createTimeBar(ctx);
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--timebar', `${timeBar.offsetHeight}px`);
  }).observe(timeBar);

  root.append(
    createPaneTitles(ctx),
    createPointer(ctx),
    createTopBar(ctx, panels, help.open),
    panels.el,
    h('div', { class: 'dock' }, {}, createHorizonNotice(ctx), createInfoCard(ctx, () => { panels.open('numbers'); }),
      targetCard.el, outside.el, createLookStrip(ctx)),
    timeBar,
    ...(welcome ? [welcome.el] : []),
    toast.el, help.el);
  mountTourCard(root, player);

  const openFind = (): void => { panels.open('find'); find.focus(); };
  bindShortcuts(ctx, { panels, find: openFind, openHelp: help.open, dismissWelcome: () => { welcome?.dismiss(); } });
  player.subscribe(() => {
    if (!player.current) { ctx.finder.restoreHighlight(); return; }
    panels.close();
    welcome?.dismiss();
  });
  ctx.onChange(rememberPlace);
  ctx.onChange(({ layout }) => { setAttr(document.documentElement, 'data-layout', layout); });
}
