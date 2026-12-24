/** A quiet card at the bottom left: one line at first, the facts on request. */
import { h, setAttr, setText, uniqueId } from './dom';
import { icon, setIcon } from './icons';
import { S } from './strings';

export type Fact = readonly [term: string, value: string];

export function createCard(options: { label: string; onClose(): void; onToggle(): void }, ...body: HTMLElement[]) {
  const detailsId = uniqueId('card');
  const name = h('span', { class: 'info-name' });
  const summary = h('span', { class: 'info-summary' });
  const chevron = icon('up');
  const dot = h('span', { class: 'dot' });
  const toggle = h('button', {
    type: 'button', class: 'info-toggle', 'aria-expanded': 'false', 'aria-controls': detailsId,
  }, { click: () => { setExpanded(details.hidden === true); options.onToggle(); } },
  dot, h('span', { class: 'info-line' }, {}, name, summary), chevron);
  const details = h('div', { class: 'info-details', id: detailsId, hidden: true }, {}, ...body);
  const close = h('button', { type: 'button', class: 'icon-button', 'aria-label': S.close }, { click: options.onClose }, icon('close'));

  const el = h('section', { class: 'info', 'aria-label': options.label, hidden: true }, {
    keydown: (event) => {
      if (event.key === 'Escape' && !details.hidden) { event.stopPropagation(); setExpanded(false); toggle.focus(); }
    },
  }, h('div', { class: 'info-head' }, {}, toggle, close), details);

  function setExpanded(open: boolean): void {
    details.hidden = !open;
    setAttr(toggle, 'aria-expanded', String(open));
    setIcon(chevron, open ? 'down' : 'up');
    el.classList.toggle('expanded', open);
  }
  return {
    el, setExpanded,
    get expanded(): boolean { return !details.hidden; },
    setHead(title: string, line: string, color: string): void {
      setText(name, title);
      setText(summary, line);
      if (dot.dataset.color !== color) { dot.dataset.color = color; dot.style.background = color; }
    },
  };
}

/** A list of facts. Rows are reused as long as the same facts are listed, so selecting text keeps working. */
export function createFacts(): { el: HTMLElement; set(list: readonly Fact[]): void } {
  const el = h('dl', { class: 'facts' });
  return {
    el,
    set(list) {
      const terms = list.map(([term]) => term).join('|');
      if (el.dataset.terms !== terms) {
        el.dataset.terms = terms;
        el.replaceChildren(...list.map(([term]) => h('div', {}, {}, h('dt', {}, {}, term), h('dd'))));
      }
      el.querySelectorAll('dd').forEach((dd, i) => { setText(dd, list[i]![1]); });
    },
  };
}
