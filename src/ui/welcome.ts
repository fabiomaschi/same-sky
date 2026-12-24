import { APP_NAME } from '../core/config';
import { switchLanguage } from '../core/i18n';
import { encodeState } from '../core/url';
import type { UiContext } from './context';
import { h, uniqueId } from './dom';
import { icon } from './icons';
import { S } from './strings';
import { otherLanguages } from './topbar';

const SEEN_KEY = 'welcome-seen';

/** Storage can be switched off or full; then the card simply shows again next time. */
function seenBefore(): boolean {
  try { return localStorage.getItem(SEEN_KEY) !== null; } catch { return false; }
}
function remember(): void {
  try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* see above */ }
}

/** Null when the visitor has been here before or follows a link to a particular view. */
export function createWelcome(ctx: UiContext, go: { toCity(): void; toTours(): void }): { el: HTMLElement; dismiss(): void } | null {
  if (seenBefore() || location.hash.startsWith('#s=')) return null;
  const id = uniqueId('welcome');
  const dismiss = (): void => { remember(); el.remove(); };
  const el = h('section', { class: 'welcome', 'aria-labelledby': id }, {},
    h('button', { type: 'button', class: 'icon-button', 'aria-label': S.close }, { click: dismiss }, icon('close')),
    h('p', { class: 'welcome-name' }, {}, APP_NAME, ...otherLanguages().map(({ id: lang, name }) =>
      h('button', { type: 'button', class: 'link-button', lang }, {
        click: () => { switchLanguage(lang, encodeState(ctx.store.get())); },
      }, name))),
    h('h2', { id }, {}, S.welcome.title),
    h('p', {}, {}, S.welcome.text),
    h('div', { class: 'welcome-actions' }, {},
      h('button', { type: 'button', class: 'button primary' }, { click: () => { dismiss(); go.toCity(); } }, S.welcome.city),
      h('button', { type: 'button', class: 'button' }, { click: () => { dismiss(); go.toTours(); } }, S.welcome.tour),
      h('button', { type: 'button', class: 'button' }, { click: dismiss }, S.welcome.explore)));
  return { el, dismiss };
}
