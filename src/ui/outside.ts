/** Controls for the stars from outside, cut in two by the horizon of a place: what the colours mean, and what to change. */
import { STAR_COLORS } from '../core/palette';
import { nightOf, skyOfNight } from '../astro';
import { paneTime } from '../core/store';
import type { StarsView } from '../core/types';
import type { State, UiContext } from './context';
import { h, setAttr, setPressed, setText, uniqueId } from './dom';
import { formatPercent, formatWhole } from './format';
import { icon, setIcon } from './icons';
import { activeView } from './observer';
import { arrange, compareNights, GLOBE_DISTANCE_LY, homeOf, isComparingNights, outsideView, STAR_ZOOMS, standAt, type StarZoom } from './presets';
import { countEver, countNow, isDaylight } from './star-math';
import { S } from './strings';

/** Fast enough to see the horizon sweep, slow enough to follow it with the eyes. */
const TURNING_RATE = 3600;
/** A year in 52 seconds. The clock then moves in whole days, so the horizon glides instead of whirling. */
const YEAR_RATE = 7 * 86_400;

/** Out among the stars, or from there down to the ground of the same place. */
export function toggleOutside(ctx: UiContext): void {
  const state = ctx.store.get(), view = activeView(state), spot = homeOf(state);
  void ctx.view.flyTo(view.kind === 'stars' ? standAt(spot) : outsideView(spot, paneTime(state)));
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
      const rate = showsNight(state) ? YEAR_RATE : TURNING_RATE;
      ctx.store.set(isTurning(state) ? { playing: false } : { playing: true, rate: state.rate < 0 ? -rate : rate });
    },
  }, turnIcon, turnText);
  const compareText = h('span');
  const compare = h('button', { type: 'button', class: 'button' }, {
    click: () => {
      const state = ctx.store.get();
      ctx.store.set(isComparingNights(state) ? arrange('single', state) : compareNights(state));
      // Two globes need the room.
      setExpanded(wanted && !isComparingNights(ctx.store.get()));
    },
  }, compareText);
  const standText = h('span');
  const stand = h('button', { type: 'button', class: 'button' }, { click: () => { toggleOutside(ctx); } }, icon('down'), standText);

  const moreId = uniqueId('outside');
  const more = h('div', { class: 'outside-more', id: moreId }, {},
    group(S.outside.colorBy,
      choice({ key: 'colorBy', value: 'now', text: S.outside.now, hint: S.outside.nowHint }),
      choice({ key: 'colorBy', value: 'night', text: S.outside.night, hint: S.outside.nightHint }),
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
    h('div', { class: 'outside-row' }, {}, turn, compare, stand), more);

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
    const night = showsNight(state), comparing = isComparingNights(state);
    setText(turnText, night ? (turning ? S.outside.stopYear : S.outside.year) : turning ? S.outside.stop : S.outside.turn);
    setText(compareText, comparing ? S.outside.oneNight : S.outside.compare);
    setAttr(compare, 'hidden', !night);
    el.classList.toggle('comparing', comparing);
    setAttr(stand, 'hidden', comparing);
    setAttr(toggle, 'hidden', comparing);
    setIcon(turnIcon, turning ? 'pause' : 'play');
    setText(standText, S.outside.stand(view.placeName));
  });

  ctx.onTick((state) => {
    const view = activeView(state), { stars } = ctx.finder;
    if (isComparingNights(state)) {
      // The shares stand above each globe.
      setRows(legend, [
        [STAR_COLORS.night.seen, S.outside.seen('')], [STAR_COLORS.night.byDay, S.outside.byDay('')],
        [STAR_COLORS.night.never, S.outside.notHere('', homeOf(state).name)]]);
      setText(day, '');
      return;
    }
    if (view.kind !== 'stars' || !stars) return;
    const timeMs = paneTime(state), daylight = isDaylight(view, timeMs);
    setLegend(legend, view, stars.directions, timeMs, daylight);
    setText(day, view.colorBy === 'night' ? darkness(view, timeMs)
      : view.colorBy === 'now' && daylight ? S.outside.daytime(view.placeName) : '');
  });
  return { el, makeRoom: (needed) => { setExpanded(wanted && !needed); } };
}

const showsNight = (state: State): boolean => {
  const view = activeView(state);
  return view.kind === 'stars' && view.colorBy === 'night';
};

function darkness({ latDeg, placeName }: StarsView, timeMs: number): string {
  const { darkHours } = nightOf(latDeg, timeMs), minutes = Math.round(darkHours * 6) * 10;
  return minutes === 0 ? S.outside.neverDark(placeName) : S.outside.darkFor(placeName, Math.floor(minutes / 60), minutes % 60);
}

/** Real time turns the Earth too, but nobody can see it. */
const isTurning = ({ playing, rate }: State): boolean => playing && Math.abs(rate) >= 600;

function setLegend(list: HTMLElement, view: StarsView, directions: Float32Array, timeMs: number, daylight: boolean): void {
  const rows: [color: string, text: string][] = [];
  if (view.colorBy === 'now') {
    const { up, below } = countNow(directions, view, timeMs);
    rows.push(
      [daylight ? STAR_COLORS.now.hidden : STAR_COLORS.now.up, S.outside.up(up, formatWhole(up), view.placeName)],
      [STAR_COLORS.now.below, S.outside.below(below, formatWhole(below))]);
  } else if (view.colorBy === 'night') {
    const sky = skyOfNight(view.latDeg, timeMs), whole = (share: number): number => Math.round(share * 100) / 100;
    // Rounded so that they add up to 100%.
    const seen = whole(sky.seen), never = whole(sky.never), byDay = Math.max(0, 1 - seen - never);
    // Shares of the sky, not numbers of stars: the question is how much of it one night uncovers.
    rows.push(
      [STAR_COLORS.night.seen, S.outside.seen(formatPercent(seen))],
      [STAR_COLORS.night.byDay, S.outside.byDay(formatPercent(byDay))],
      [STAR_COLORS.night.never, S.outside.notHere(formatPercent(never), view.placeName)]);
  } else {
    const { always, sometimes, never } = countEver(directions, view.latDeg, timeMs);
    rows.push(
      [STAR_COLORS.ever.always, S.outside.always(always, formatWhole(always), view.placeName)],
      [STAR_COLORS.ever.sometimes, S.outside.sometimes(sometimes, formatWhole(sometimes))],
      [STAR_COLORS.ever.never, S.outside.never(never, formatWhole(never))]);
  }
  setRows(list, rows);
}

function setRows(list: HTMLElement, rows: [color: string, text: string][]): void {
  while (list.children.length > rows.length) list.lastChild!.remove();
  rows.forEach(([color, text], i) => {
    const row = list.children[i] ?? list.appendChild(h('li', {}, {}, h('span', { class: 'dot' }), h('span')));
    (row.firstChild as HTMLElement).style.background = color;
    setText(row.lastElementChild!, text);
  });
}
