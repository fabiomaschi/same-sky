import { TOURS } from '../tours';
import type { UiContext } from './context';
import { h } from './dom';
import type { Panel } from './panels';
import { S } from './strings';

export function createTourMenu(ctx: UiContext): Panel {
  const items = TOURS.map((tour) => h('li', {}, {},
    h('button', { type: 'button', class: 'tour-item' }, { click: () => { ctx.player.start(tour.id); } },
      h('span', { class: 'tour-item-title' }, {}, tour.title),
      h('span', { class: 'tour-item-minutes' }, {}, S.tours.minutes(tour.minutes)),
      h('small', {}, {}, tour.summary))));
  return {
    title: S.tours.title,
    body: h('div', {}, {}, h('p', { class: 'intro' }, {}, S.tours.intro), h('ul', { class: 'tour-items' }, {}, ...items)),
  };
}
