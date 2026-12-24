import { language, LANGUAGES, switchLanguage, type Language } from '../core/i18n';
import { encodeState } from '../core/url';
import type { UiContext } from './context';
import { viewSubtitle, viewTitle } from './describe';
import { h, setAttr, setText, uniqueId } from './dom';
import { icon, type IconName } from './icons';
import { activeView } from './observer';
import { resetView } from './presets';
import type { PanelHost, PanelId } from './panels';
import { S } from './strings';

/** The current viewpoint on the left, which is also the way to change it; everything else on the right. */
export function createTopBar(ctx: UiContext, panels: PanelHost, openHelp: () => void): HTMLElement {
  const title = h('span', { class: 'here-title' });
  const subtitle = h('span', { class: 'here-subtitle' });
  const here = h('button', { type: 'button', class: 'here' }, {},
    h('span', { class: 'here-text' }, {}, title, subtitle),
    h('span', { class: 'here-change' }, {}, h('span', { class: 'here-change-text' }, {}, S.nav.viewpoint), icon('down')));
  panels.addTrigger('viewpoint', here);
  ctx.onChange((state) => {
    const view = activeView(state);
    setText(title, viewTitle(view));
    setText(subtitle, viewSubtitle(view));
  });

  const item = (id: PanelId, picture: IconName, long: string, short: string): HTMLButtonElement => {
    const button = h('button', { type: 'button', class: 'nav-button', 'aria-label': long }, {}, icon(picture),
      h('span', { class: 'long' }, {}, long), h('span', { class: 'short' }, {}, short));
    panels.addTrigger(id, button);
    return button;
  };
  const layers = item('layers', 'layers', S.nav.layers, S.nav.layersShort);
  layers.classList.add('wide-only');
  const reset = (): void => { panels.close(); resetView(ctx); };
  return h('div', { class: 'topbar' }, {}, here,
    h('nav', { 'aria-label': S.nav.label }, {},
      item('find', 'find', S.nav.find, S.nav.find),
      item('tours', 'tours', S.nav.tours, S.nav.tours),
      item('events', 'events', S.nav.events, S.nav.events),
      item('stars', 'stars', S.nav.stars, S.nav.starsShort),
      layers,
      h('button', { type: 'button', class: 'nav-button wide-only', title: S.nav.resetHint }, { click: reset }, icon('home'), S.nav.reset),
      createMoreMenu(ctx, panels, openHelp, reset)));
}

export function toggleFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
}

/** The languages one can switch to, each by its own name. */
export const otherLanguages = (): { id: Language; name: string }[] =>
  (Object.keys(LANGUAGES) as Language[]).filter((id) => id !== language).map((id) => ({ id, name: LANGUAGES[id].name }));

async function share(ctx: UiContext): Promise<void> {
  const link = location.href.split('#')[0] + encodeState(ctx.store.get());
  try {
    await navigator.clipboard.writeText(link);
    ctx.toast(S.share.copied);
  } catch {
    // Not allowed, or not served over HTTPS: let the visitor copy by hand.
    window.prompt(S.share.manual, link);
  }
}

function createMoreMenu(ctx: UiContext, panels: PanelHost, openHelp: () => void, reset: () => void): HTMLElement {
  const id = uniqueId('more');
  const entry = (picture: IconName, text: string, run: () => void): HTMLButtonElement =>
    h('button', { type: 'button' }, { click: () => { setOpen(false); run(); } }, icon(picture), h('span', {}, {}, text));
  const fullscreen = entry('fullscreen', S.nav.fullscreen, toggleFullscreen);
  // Phones that cannot do it (iPhone) simply do not get the button.
  fullscreen.hidden = !document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', () => {
    setText(fullscreen.querySelector('span')!, document.fullscreenElement ? S.nav.exitFullscreen : S.nav.fullscreen);
  });

  // On phones there is no room for these in the bar.
  const narrowOnly = [entry('layers', S.nav.layers, () => { panels.open('layers'); }), entry('home', S.nav.reset, reset)];
  for (const item of narrowOnly) item.classList.add('narrow-only');
  const languages = otherLanguages().map(({ name, id: lang }) => {
    const item = entry('language', name, () => { switchLanguage(lang, encodeState(ctx.store.get())); });
    item.lang = lang;
    return item;
  });
  const menu = h('div', { class: 'more-menu', id, hidden: true }, {}, ...narrowOnly,
    entry('numbers', S.numbers.title, () => { panels.open('numbers'); }),
    entry('link', S.nav.share, () => { void share(ctx); }), fullscreen, ...languages, entry('help', S.nav.help, openHelp));
  const button = h('button', {
    type: 'button', class: 'nav-button', 'aria-label': S.nav.more, 'aria-expanded': 'false', 'aria-controls': id,
  }, { click: () => { setOpen(menu.hidden === true); } },
  icon('more'), h('span', { class: 'long' }, {}, S.nav.more), h('span', { class: 'short' }, {}, S.nav.more));

  function setOpen(open: boolean): void {
    menu.hidden = !open;
    setAttr(button, 'aria-expanded', String(open));
  }
  const root = h('div', { class: 'more' }, {
    keydown: (event) => {
      if (event.key !== 'Escape' || menu.hidden) return;
      event.stopPropagation();
      setOpen(false);
      button.focus();
    },
    focusout: (event) => { if (event.relatedTarget && !root.contains(event.relatedTarget as Node)) setOpen(false); },
  }, button, menu);
  addEventListener('pointerdown', (event) => { if (!root.contains(event.target as Node)) setOpen(false); });
  return root;
}
