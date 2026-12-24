/** Controls for the stars from outside, cut in two by the horizon of a place: what the colours mean, and what to change. */
import { STAR_COLORS } from '../core/palette';
import type { StarsView } from '../core/types';
import type { State, UiContext } from './context';
import { h, setAttr, setPressed, setText, uniqueId } from './dom';
import { formatWhole } from './format';
import { icon, setIcon } from './icons';
import { activeView } from './observer';
import { GLOBE_DISTANCE_LY, homeOf, outsideView, STAR_ZOOMS, standAt, type StarZoom } from './presets';
import { countEver, countNow, isDaylight } from './star-math';
import { S } from './strings';

/** Fast enough to see the horizon sweep, slow enough to follow it with the eyes. */
const TURNING_RATE = 3600;

/** Out among the stars, or from there down to the ground of the same place. */
export function toggleOutside(ctx: UiContext): void {
  const state = ctx.store.get(), view = activeView(state), spot = homeOf(state);
  void ctx.view.flyTo(view.kind === 'stars' ? standAt(spot) : outsideView(spot, state.timeMs));
}

const small = matchMedia('(max-width: 700px), (max-height: 620px)');

type Choice<K extends 'colorBy' | 'arrangement' | 'frame'> = { key: K; value: StarsView[K]; text: string; hint: string };

export function createOutsideControls(ctx: UiContext, onExpand: () => void): { el: HTMLElement; makeRoom(needed: boolean): void } {
  const change = (patch: Partial<StarsView>): void => {
    const view = activeView(ctx.store.get());
    if (view.kind === 'stars') void ctx.view.flyTo({ ...view, ...patch });
    // On a small screen the options cover the stars they change.
    if (small.matches) { wanted = false; setExpanded(false); toggle.focus(); }
  };

  const buttons: { pressed(view: StarsView): boolean; button: HTMLElement }[] = [];
  const choice = <K extends 'colorBy' | 'arrangement' | 'frame'>({ key, value, text, hint }: Choice<K>): HTMLElement => {
    const button = h('button', { type: 'button', title: hint }, { click: () => {
      const view = activeView(ctx.store.get());
      if (view.kind !== 'stars' || view[key] === value) return;
      // Each arrangement has a distance from which it is best seen.
      const distanceLy = key !== 'arrangement' ? view.distanceLy : value === 'dome' ? GLOBE_DISTANCE_LY : STAR_ZOOMS.visible;
      change({ [key]: value, distanceLy });
    } }, text);
    buttons.push({ button, pressed: (view) => view[key] === value });
    return button;
  };
  const group = (label: string, ...children: HTMLElement[]): HTMLElement =>
    h('div', { class: 'segments', role: 'group', 'aria-label': label }, {}, ...children);

  const zoom = (name: StarZoom): HTMLElement => {
    const button = h('button', { type: 'button', title: S.outside.zoomHints[name] }, {
      click: () => {
        // The whole galaxy looks best from a fixed side, a little from above.
        change({ arrangement: 'space', distanceLy: STAR_ZOOMS[name], ...(name === 'galaxy' && { frame: 'stars', azimuthDeg: 150, elevationDeg: 25 }) });
      },
    }, S.outside.zooms[name]);
    buttons.push({ button, pressed: ({ arrangement, distanceLy }) => arrangement === 'space' && Math.abs(distanceLy / STAR_ZOOMS[name] - 1) < 0.02 });
    return button;
  };

  const legend = h('ul', { class: 'outside-legend' });
  const day = h('p', { class: 'note outside-day' });
  const turnText = h('span');
  const turnIcon = icon('play');
  const turn = h('button', { type: 'button', class: 'button primary' }, {
    click: () => {
      const state = ctx.store.get();
      ctx.store.set(isTurning(state) ? { playing: false } : { playing: true, rate: state.rate < 0 ? -TURNING_RATE : TURNING_RATE });
    },
  }, turnIcon, turnText);
  const standText = h('span');
  const stand = h('button', { type: 'button', class: 'button' }, { click: () => { toggleOutside(ctx); } }, icon('down'), standText);

  const moreId = uniqueId('outside');
  const more = h('div', { class: 'outside-more', id: moreId }, {},
    group(S.outside.colorBy,
      choice({ key: 'colorBy', value: 'now', text: S.outside.now, hint: S.outside.nowHint }),
      choice({ key: 'colorBy', value: 'ever', text: S.outside.ever, hint: S.outside.everHint })),
    group(S.outside.arrangement,
      choice({ key: 'arrangement', value: 'dome', text: S.outside.dome, hint: S.outside.domeHint }),
      choice({ key: 'arrangement', value: 'space', text: S.outside.space, hint: S.outside.spaceHint })),
    group(S.outside.frame,
      choice({ key: 'frame', value: 'stars', text: S.outside.sweeps, hint: S.outside.sweepsHint }),
      choice({ key: 'frame', value: 'horizon', text: S.outside.level, hint: S.outside.levelHint })),
    h('p', { class: 'outside-label' }, {}, S.outside.zoomTo),
    group(S.outside.zoomTo, zoom('nearest'), zoom('visible'), zoom('galaxy')));
  const chevron = icon('down');
  const toggle = h('button', { type: 'button', class: 'icon-button', 'aria-label': S.outside.options, 'aria-controls': moreId }, {
    click: () => {
      wanted = more.hidden === true;
      setExpanded(wanted);
      if (wanted) onExpand();
    },
  }, chevron);
  const el = h('section', { class: 'outside', 'aria-label': S.outside.region, hidden: true }, {},
    h('div', { class: 'outside-head' }, {}, legend, toggle), day,
    h('div', { class: 'outside-row' }, {}, turn, stand), more);

  function setExpanded(open: boolean): void {
    more.hidden = !open;
    setAttr(toggle, 'aria-expanded', String(open));
    setIcon(chevron, open ? 'down' : 'up');
  }
  /** What the visitor chose, to come back to when another card no longer needs the room. */
  let wanted = !small.matches;
  setExpanded(wanted);

  ctx.onChange((state) => {
    const view = activeView(state);
    setAttr(el, 'hidden', view.kind !== 'stars');
    if (view.kind !== 'stars') return;
    for (const { button, pressed } of buttons) setPressed(button, pressed(view));
    const turning = isTurning(state);
    setText(turnText, turning ? S.outside.stop : S.outside.turn);
    setIcon(turnIcon, turning ? 'pause' : 'play');
    setText(standText, S.outside.stand(view.placeName));
  });

  ctx.onTick((state) => {
    const view = activeView(state), { stars } = ctx.finder;
    if (view.kind !== 'stars' || !stars) return;
    setLegend(legend, view, stars.directions, state.timeMs);
    setText(day, view.colorBy === 'now' && isDaylight(view, state.timeMs) ? S.outside.daytime(view.placeName) : '');
  });
  return { el, makeRoom: (needed) => { setExpanded(wanted && !needed); } };
}

/** Real time turns the Earth too, but nobody can see it. */
const isTurning = ({ playing, rate }: State): boolean => playing && Math.abs(rate) >= 600;

function setLegend(list: HTMLElement, view: StarsView, directions: Float32Array, timeMs: number): void {
  const rows: [color: string, text: string][] = [];
  if (view.colorBy === 'now') {
    const { up, below } = countNow(directions, view, timeMs);
    rows.push(
      [STAR_COLORS.now.up, S.outside.up(up, formatWhole(up), view.placeName)],
      [STAR_COLORS.now.below, S.outside.below(below, formatWhole(below))]);
  } else {
    const { always, sometimes, never } = countEver(directions, view.latDeg, timeMs);
    rows.push(
      [STAR_COLORS.ever.always, S.outside.always(always, formatWhole(always), view.placeName)],
      [STAR_COLORS.ever.sometimes, S.outside.sometimes(sometimes, formatWhole(sometimes))],
      [STAR_COLORS.ever.never, S.outside.never(never, formatWhole(never))]);
  }
  while (list.children.length > rows.length) list.lastChild!.remove();
  rows.forEach(([color, text], i) => {
    const row = list.children[i] ?? list.appendChild(h('li', {}, {}, h('span', { class: 'dot' }), h('span')));
    (row.firstChild as HTMLElement).style.background = color;
    setText(row.lastElementChild!, text);
  });
}
