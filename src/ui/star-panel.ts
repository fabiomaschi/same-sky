/** "Who sees which stars?": the sky as a ball seen from the side, for any latitude. */
import { directionToAzAlt, starVisibility, surfaceFrame, visibleSkyFraction, type StarVisibility } from '../astro';
import { DEG, raDecToWorld } from '../core/vec';
import type { State, UiContext } from './context';
import { h, s, setAttr, setPressed, setText, uniqueId } from './dom';
import { formatLatitude, formatPercent } from './format';
import { icon } from './icons';
import { placeOf } from './observer';
import type { Panel } from './panels';
import {
  comparePanes, eveningTime, homeOf, outsideView, withoutEnlargement, type CompareDirection, type Evening,
} from './presets';
import { S } from './strings';

const STARS = [
  { name: S.stars.polaris, short: S.stars.polarisShort, raDeg: 37.95, decDeg: 89.26 },
  // The middle star of the belt, almost exactly above the Earth's equator.
  { name: S.stars.orion, short: S.stars.orion, raDeg: 84.05, decDeg: -1.2 },
  { name: S.stars.cross, short: S.stars.cross, raDeg: 187.5, decDeg: -60 },
] as const;

const VISIBILITY_TEXT: Record<StarVisibility, string> = {
  always: S.stars.always, 'rises-and-sets': S.stars.sometimes, never: S.stars.never,
};

const R = 100;
/** Facing east, north on the left. Angles run from the northern horizon over the top to the southern one. */
const point = (angleDeg: number, r = R): [number, number] => [-r * Math.cos(angleDeg * DEG), -r * Math.sin(angleDeg * DEG)];
const at = (angleDeg: number): string => point(angleDeg).map((v) => v.toFixed(2)).join(' ');

function latitudeName(latDeg: number): string {
  if (latDeg >= 89.5) return S.stars.northPole;
  if (latDeg <= -89.5) return S.stars.southPole;
  return formatLatitude(latDeg);
}

/**
 * The north pole of the sky stands above the northern horizon by an angle equal to the latitude. A
 * star keeps its distance from the pole while the sky turns, so its daily circle, seen exactly from
 * the side, is a straight line.
 */
function createSkyBall() {
  const always = s('path', { class: 'ball-always' });
  const never = s('path', { class: 'ball-never' });
  const axis = s('line', { class: 'ball-axis' });
  const paths = STARS.map((star) => ({
    ...star,
    line: s('line', { class: 'ball-path' }),
    dot: s('circle', { r: 3.4, class: 'ball-star' }),
    label: s('text', { class: 'ball-label' }, star.short),
  }));
  const clip = uniqueId('ball');
  const el = s('svg', { class: 'ball', viewBox: '-192 -120 384 240', role: 'img' },
    s('defs', {}, s('clipPath', { id: clip }, s('circle', { r: R }))),
    s('circle', { r: R, class: 'ball-sky' }), always, never,
    s('rect', { x: -R, y: 0, width: 2 * R, height: R, class: 'ball-ground', 'clip-path': `url(#${clip})` }),
    axis, ...paths.map(({ line }) => line),
    s('circle', { r: R, class: 'ball-rim' }),
    s('line', { x1: -R - 10, x2: R + 10, y1: 0, y2: 0, class: 'ball-horizon' }),
    s('path', { d: 'M0-16a3 3 0 1 1 .01 0M0-16V-7M-3.5 0 0-7 3.5 0M-4-12h8', class: 'ball-you' }),
    s('text', { x: -R - 15, y: 4, class: 'ball-side', 'text-anchor': 'end' }, S.compassShort.north),
    s('text', { x: R + 15, y: 4, class: 'ball-side' }, S.compassShort.south),
    ...paths.flatMap(({ dot, label }) => [dot, label]));

  const setLine = (line: Element, [x1, y1]: [number, number], [x2, y2]: [number, number]): void => {
    for (const [name, value] of Object.entries({ x1, y1, x2, y2 })) setAttr(line, name, value.toFixed(2));
  };
  /** Part of the disc within `half` degrees of a direction. */
  const cap = (middleDeg: number, half: number): string =>
    (half < 0.5 ? 'M0 0' : `M${at(middleDeg - half)}A${R} ${R} 0 0 1 ${at(middleDeg + half)}Z`);

  return {
    el,
    setLatitude(latDeg: number): void {
      const raisedPole = latDeg >= 0 ? latDeg : 180 + latDeg;
      setAttr(always, 'd', cap(raisedPole, Math.abs(latDeg)));
      setAttr(never, 'd', cap(raisedPole + 180, Math.abs(latDeg)));
      setLine(axis, point(latDeg, R + 12), point(latDeg + 180, R + 12));
      for (const { line, label, decDeg } of paths) {
        const a = point(latDeg + 90 - decDeg), b = point(latDeg - 90 + decDeg);
        setLine(line, a, b);
        setAttr(line, 'class', `ball-path is-${starVisibility(decDeg, latDeg)}`);
        // Next to the highest point of the path, outside the ball.
        const [x, y] = a[1] < b[1] ? a : b;
        setAttr(label, 'x', (x * 1.07 + Math.sign(x) * 2).toFixed(1));
        // Near the horizon it moves up or down, to leave room for the letter of the compass.
        const besideLetter = Math.abs(y * 1.07) < 13;
        setAttr(label, 'y', (besideLetter ? 4 + (y < 0 ? -14 : 14) : y * 1.07 + 3).toFixed(1));
        setAttr(label, 'text-anchor', Math.abs(x) < 12 ? 'middle' : x > 0 ? 'start' : 'end');
      }
      setAttr(el, 'aria-label', S.stars.diagram(latitudeName(latDeg)));
    },
    /** Where the example stars are at this moment. */
    setTime(latDeg: number, lonDeg: number, timeMs: number): void {
      const frame = surfaceFrame('earth', latDeg, lonDeg, timeMs);
      for (const { dot, raDeg, decDeg } of paths) {
        const { azDeg, altDeg } = directionToAzAlt(frame, raDecToWorld(raDeg, decDeg));
        setAttr(dot, 'cx', (-R * Math.cos(altDeg * DEG) * Math.cos(azDeg * DEG)).toFixed(1));
        setAttr(dot, 'cy', (-R * Math.sin(altDeg * DEG)).toFixed(1));
        setAttr(dot, 'class', altDeg >= 0 ? 'ball-star' : 'ball-star is-down');
      }
    },
  };
}

/** Shown when the visitor is not standing on the Earth. */
const DEFAULT_LATITUDE = 47;

export function createStarPanel(ctx: UiContext, onGo: () => void): Panel {
  const ball = createSkyBall();
  const parts = (['always', 'sometimes', 'never'] as const).map((part) => {
    const share = h('strong');
    const bar = h('span', { class: `share share-${part}` });
    return { part, share, bar, legend: h('li', { class: `legend-${part}` }, {}, share, S.stars[part]) };
  });
  const verdicts = STARS.map((star) => {
    const verdict = h('span', { class: 'verdict' });
    return { star, verdict, row: h('li', {}, {}, h('span', {}, {}, star.name), verdict) };
  });

  /** Latitude picked with the slider; null = that of the place where the visitor stands. */
  let picked: number | null = null;
  const id = uniqueId('latitude');
  const value = h('output', { for: id });
  const slider = h('input', { type: 'range', id, min: -90, max: 90, step: 1 }, {
    input: () => { picked = Number(slider.value); update(ctx.store.get()); },
  });
  const reset = h('button', { type: 'button', class: 'link-button' }, {
    click: () => { picked = null; update(ctx.store.get()); slider.focus(); },
  });

  /** For the latitude on the slider, along the meridian of the place where the visitor is. */
  const outside = h('button', { type: 'button', class: 'button primary wide' }, {
    click: () => {
      const state = ctx.store.get(), home = homeOf(state);
      const spot = picked === null ? home : { name: latitudeName(picked), latDeg: picked, lonDeg: home.lonDeg };
      void ctx.view.flyTo(outsideView(spot, state.timeMs));
      onGo();
    },
  }, icon('globe'), S.stars.outside);

  let drawn = NaN;
  function update(state: State): void {
    const here = placeOf(state);
    const latDeg = picked ?? here?.latDeg ?? DEFAULT_LATITUDE;
    ball.setTime(latDeg, here?.lonDeg ?? 0, state.timeMs);
    reset.hidden = picked === null || !here;
    if (here) setText(reset, S.stars.here(here.name));
    if (latDeg === drawn) return;
    drawn = latDeg;
    ball.setLatitude(latDeg);
    slider.value = String(Math.round(latDeg));
    setText(value, latitudeName(latDeg));
    setAttr(slider, 'aria-valuetext', latitudeName(latDeg));
    const fractions = visibleSkyFraction(latDeg);
    for (const { part, share, bar } of parts) {
      setText(share, formatPercent(fractions[part]));
      bar.style.flexGrow = String(fractions[part]);
    }
    for (const { star, verdict } of verdicts) {
      const visibility = starVisibility(star.decDeg, latDeg);
      setText(verdict, VISIBILITY_TEXT[visibility]);
      setAttr(verdict, 'data-visibility', visibility);
    }
  }

  const body = h('div', {}, {},
    outside, h('p', { class: 'note outside-note' }, {}, S.stars.outsideNote),
    ball.el,
    h('div', { class: 'slider' }, {}, h('label', { for: id }, {}, S.stars.latitude), slider, value),
    reset,
    h('div', { class: 'shares', 'aria-hidden': 'true' }, {}, ...parts.map(({ bar }) => bar)),
    h('ul', { class: 'legend' }, {}, ...parts.map(({ legend }) => legend)),
    h('ul', { class: 'verdicts' }, {}, ...verdicts.map(({ row }) => row)),
    h('p', { class: 'answer' }, {}, S.stars.answer),
    compareSection(ctx, onGo));
  return { title: S.stars.title, body, onOpen: () => { picked = null; }, update };
}

function compareSection(ctx: UiContext, onGo: () => void): HTMLElement {
  let direction: CompareDirection = 'south';
  const show = (): void => {
    ctx.store.set({
      ...withoutEnlargement(ctx.store.get()), layout: 'columns', panes: comparePanes(direction), activePane: 0, playing: false,
      timeMs: eveningTime(evening.value as Evening, ctx.store.get().timeMs),
    });
  };
  /** Once the three places are on screen, the choices below act at once. */
  const change = (): void => { if (ctx.store.get().panes[0]!.id.startsWith('compare')) show(); };

  const evening = h('select', {}, { change },
    ...Object.entries(S.stars.evenings).map(([value, text]) => h('option', { value }, {}, text)));
  const directions = (Object.keys(S.stars.directions) as CompareDirection[]).map((name) => {
    const button = h('button', { type: 'button' }, {
      click: () => {
        direction = name;
        for (const other of directions) setPressed(other, other === button);
        change();
      },
    }, S.stars.directions[name]);
    setPressed(button, name === direction);
    return button;
  });
  return h('div', { class: 'compare' }, {},
    h('h3', {}, {}, S.stars.compare),
    h('p', { class: 'note' }, {}, S.stars.compareHint),
    h('label', { class: 'field' }, {}, h('span', {}, {}, S.stars.evening), evening),
    h('div', { class: 'field' }, {}, h('span', {}, {}, S.stars.looking),
      h('div', { class: 'segments', role: 'group', 'aria-label': S.stars.looking }, {}, ...directions)),
    h('button', { type: 'button', class: 'button primary wide' }, { click: () => { show(); onGo(); } }, S.stars.compareGo));
}
