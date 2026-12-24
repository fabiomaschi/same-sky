/** "Find": one search for stars, constellations and the bodies of the solar system. */
import { BODIES } from '../astro';
import { LANGUAGES } from '../core/i18n';
import { BODY_IDS, type BodyId } from '../core/types';
import { searchSky, type SkyMatch } from '../data';
import { fold } from '../data/fold';
import { createCombobox } from './combobox';
import type { UiContext } from './context';
import { h } from './dom';
import type { Panel } from './panels';
import { S, TEXTS } from './strings';

type Match = SkyMatch | { type: 'body'; label: string; detail: string; body: BodyId };

const SHOWN = 8;

const ARTICLE = /^(the|le|la) /;
/** "the Moon", "Lune": the name in every language, without its article. */
const BODY_KEYS = new Map(BODY_IDS.map((body) => [body, [
  fold(BODIES[body].name),
  ...(Object.keys(LANGUAGES) as (keyof typeof LANGUAGES)[]).map((language) => fold(TEXTS[language].theBody[body]).replace(ARTICLE, '')),
]]));

export function searchBodies(query: string): Match[] {
  const wanted = fold(query).replace(ARTICLE, '');
  return wanted === '' ? [] : BODY_IDS
    .filter((body) => BODY_KEYS.get(body)!.some((key) => key.startsWith(wanted)))
    .map((body) => ({ type: 'body', body, label: BODIES[body].name, detail: S.find.inSolarSystem }));
}

async function search(query: string): Promise<Match[]> {
  return [...searchBodies(query), ...await searchSky(query, SHOWN)].slice(0, SHOWN);
}

export function createFindPanel(ctx: UiContext, onGo: () => void): Panel & { focus(): void } {
  const go = (match: Match): void => {
    if (match.type === 'body') ctx.finder.goToBody(match.body);
    else if (match.type === 'star') ctx.finder.goToStar(match.index, match.pattern);
    else ctx.finder.goToConstellation(match.id, match.pattern);
    onGo();
  };
  const box = createCombobox<Match>({
    label: S.find.label, placeholder: S.find.placeholder, nothing: S.find.nothing,
    search, onChoose: go, row: ({ label, detail }) => ({ title: label, detail }),
  });
  /** Goes to the best match for a name, so that a suggestion always does what typing it would do. */
  const suggestion = ({ text, query }: { text: string; query: string }): HTMLElement =>
    h('button', { type: 'button', class: 'chip' }, {
      click: () => { void search(query).then(([match]) => { if (match) go(match); }); },
    }, text);
  const body = h('div', {}, {}, box.el, ...S.find.suggestions.flatMap(({ title, items }) => [
    h('h3', {}, {}, title), h('div', { class: 'chips' }, {}, ...items.map(suggestion)),
  ]));
  return { title: S.find.title, body, focus: box.focus };
}
