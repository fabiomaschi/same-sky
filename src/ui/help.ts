import { h, uniqueId } from './dom';
import { icon } from './icons';
import { S } from './strings';

export function createHelp(): { el: HTMLDialogElement; open(): void } {
  const id = uniqueId('help');
  const table = (rows: readonly (readonly string[])[]): HTMLElement => h('dl', { class: 'keys' }, {},
    ...rows.map(([key, action]) => h('div', {}, {}, h('dt', {}, {}, key!), h('dd', {}, {}, action!))));
  const el = h('dialog', { class: 'help', 'aria-labelledby': id }, {
    // The dialog itself is only hit outside its content, on the backdrop.
    click: (event) => { if (event.target === el) el.close(); },
  },
  h('div', { class: 'help-content' }, {},
    h('header', {}, {}, h('h2', { id }, {}, S.help.title),
      h('button', { type: 'button', class: 'icon-button', 'aria-label': S.close }, { click: () => { el.close(); } }, icon('close'))),
    h('div', { class: 'help-columns' }, {},
      h('div', {}, {},
        h('h3', {}, {}, S.help.mouse), table([S.help.drag, S.help.wheel, S.help.click, S.help.steer]),
        h('h3', {}, {}, S.help.honest), h('p', {}, {}, S.help.honestText)),
      h('div', {}, {}, h('h3', {}, {}, S.help.keys), table(S.help.shortcuts)))));
  return { el, open: () => { el.showModal(); } };
}
