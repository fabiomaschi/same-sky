/** About the star or the constellation that is selected: what it is, and how to see it from here. */
import { starVisibility } from '../astro';
import { clampTime, paneTime } from '../core/store';
import { DISTANCE_QUALITY, distanceText, type StarCatalog } from '../data';
import { createCard, createFacts, type Fact } from './card';
import type { State, UiContext } from './context';
import { formatDate } from './describe';
import { h, setText } from './dom';
import { compassPoint, formatAltitude, formatDecimal, formatNumber } from './format';
import type { FigureTarget, StarTarget } from './finder';
import { activeView, displayZone, placeOf, timeZoneAt, type Spot } from './observer';
import { axisView, homeOf } from './presets';
import { comparedToSun, lightLeft, skyNeeded, starColor, SUN_CELSIUS, temperature, timesTheSun, type StarColor } from './star-facts';
import {
  bestEveningMonth, declination, figureVisibility, isDaylight, nextGoodView, passage, visibleLatitudes, worldToRaDec,
} from './star-math';
import { S } from './strings';

type SkyThing = StarTarget | FigureTarget;

/** Close to what the scene draws, but strong enough for a small dot. */
const DOT_COLORS: Record<StarColor, string> = {
  blueWhite: '#a9c4ff', white: '#dfe7ff', yellowWhite: '#fff6e0', yellow: '#ffe9b8', orange: '#ffc98a', red: '#ff9d6b',
};
const FIGURE_COLOR = '#b0bace';

/** Closer to the axis of the Earth than this, a bright star shows where the sky turns. Only Polaris does, and only in our times. */
const NEAR_AXIS_DEG = 1.5, POLE_STAR_MAGNITUDE = 3;

/** Fast enough to see the sky turn, slow enough for the short nights of June. */
const CIRCLING_RATE = 1200;

/** Room for the open card without covering what it is about. */
const roomy = matchMedia('(min-width: 701px) and (min-height: 621px)');

/** `onOpen` hears when the card opens to its full size, and when it no longer is. */
export function createTargetCard(ctx: UiContext, onOpen: (open: boolean) => void): { el: HTMLElement; collapse(): void } {
  const { finder } = ctx;
  const kind = h('p', { class: 'target-kind' });
  const visibility = h('p', { class: 'target-visibility' });
  const facts = createFacts();
  const axis = h('p', { class: 'note target-axis' });
  const story = h('p', { class: 'note' });

  const onTarget = (run: (target: SkyThing) => void) => () => {
    const target = finder.target(ctx.store.get());
    if (target && target.type !== 'body') run(target);
  };
  const lookButton = h('button', { type: 'button', class: 'button primary' }, {
    click: onTarget(({ sky }) => { finder.lookFromGround(sky); }),
  }, S.star.look);
  const waitButton = h('button', { type: 'button', class: 'button primary' }, {
    click: onTarget(({ sky }) => {
      const state = ctx.store.get();
      const timeMs = nextGoodView(sky.direction, homeOf(state), state.timeMs);
      if (timeMs === null) { ctx.toast(S.star.neverDark); return; }
      ctx.store.set({ timeMs: clampTime(timeMs), playing: false });
      finder.lookFromGround(sky);
    }),
  }, S.star.wait);
  const outsideButton = h('button', { type: 'button', class: 'button' }, {
    click: onTarget(({ sky }) => { finder.showAmongStars(sky); }),
  }, S.star.amongStars);
  const brightest = h('button', { type: 'button', class: 'button' }, {
    click: onTarget((target) => {
      if (target.type === 'constellation') finder.goToStar(brightestOf(target));
    }),
  });

  /** On a small screen the open card would hide what the button shows. */
  const makeRoom = (): void => { if (!roomy.matches) card.setExpanded(false); };
  const axisButton = h('button', { type: 'button', class: 'button' }, {
    click: () => {
      const state = ctx.store.get();
      void ctx.view.flyTo(axisView(homeOf(state), paneTime(state)));
      makeRoom();
    },
  }, S.star.axis);
  const circleButton = h('button', { type: 'button', class: 'button' }, {
    click: onTarget(({ sky }) => {
      const state = ctx.store.get(), place = homeOf(state);
      ctx.store.set({ timeMs: clampTime(nextGoodView(sky.direction, place, state.timeMs) ?? state.timeMs), playing: true, rate: CIRCLING_RATE });
      ctx.store.setLayers({ starTrails: true });
      finder.lookFromGround(sky);
      makeRoom();
    }),
  }, S.star.circle);
  const axisActions = h('div', { class: 'info-actions' }, {}, axisButton, circleButton);

  const card = createCard({
    label: S.star.region,
    onClose: () => { finder.clear(); },
    onToggle: () => { update(ctx.store.get()); },
  }, kind, visibility, axis, axisActions, facts.el, story, h('div', { class: 'info-actions' }, {}, lookButton, waitButton, outsideButton, brightest));

  let shown = '', wasOpen = false;
  function update(state: State): void {
    fill(state);
    const open = card.expanded && !card.el.hidden;
    if (open !== wasOpen) onOpen(open);
    wasOpen = open;
  }
  function fill(state: State): void {
    const target = finder.target(state), { stars } = finder;
    card.el.hidden = !target || target.type === 'body' || !stars;
    if (!target || target.type === 'body' || !stars) { shown = ''; return; }
    if (shown !== target.name) {
      shown = target.name;
      card.setExpanded(roomy.matches);
    }

    const place = homeOf(state), timeMs = paneTime(state);
    const offAxis = 90 - Math.abs(declination(target.sky.direction, timeMs)), nearAxis = target.type === 'star'
      && offAxis < NEAR_AXIS_DEG && stars.magnitudes[target.index]! < POLE_STAR_MAGNITUDE;
    const now = passage(target.sky.direction, place, timeMs);
    const color = target.type === 'star' ? DOT_COLORS[starColor(stars.colorIndex[target.index]!)] : FIGURE_COLOR;
    const position = now.altDeg >= 0 ? S.info.inSky(formatAltitude(now.altDeg), compassPoint(now.azDeg)) : S.info.below;
    card.setHead(target.name, placeOf(state) ? position : S.star.fromPlace(position, place.name), color);
    if (!card.expanded) return;

    const visible = target.type === 'star'
      ? starVisibility(declination(target.sky.direction, timeMs), place.latDeg)
      : figureVisibility(target.corners, place.latDeg, timeMs);
    setText(visibility, S.star.visibility[visible](place.name));
    const here: Fact[] = [[S.star.nowIn(place.name), nowText(now, position, isDaylight(place, timeMs))]];
    if (visible === 'never') {
      here.push([S.star.where, S.star.latitudes(visibleLatitudes(target.type === 'star' ? [target.sky.direction] : target.corners, timeMs))]);
    } else {
      if (now.nextRiseMs !== null && now.altDeg < 0) here.push([S.star.nextRise, moment(now.nextRiseMs, timeMs, place, displayZone(state))]);
      if (now.nextSetMs !== null && now.altDeg >= 0) here.push([S.star.nextSet, moment(now.nextSetMs, timeMs, place, displayZone(state))]);
      if (visible !== 'always') here.push([S.star.evenings, S.star.month(monthName(bestEveningMonth(worldToRaDec(target.sky.direction).raDeg)))]);
    }

    if (target.type === 'star') {
      setText(kind, [target.pattern && S.star.partOf(target.pattern), starKind(target, stars, ctx)].filter(Boolean).join(' · '));
      facts.set([...here, ...starFacts(target.index, stars, timeMs)]);
      setText(story, '');
    } else {
      const what = target.constellation.name === target.name ? S.star.constellation : S.star.constellationNamed(target.constellation.name);
      setText(kind, [target.pattern && S.star.contains(target.pattern), what].filter(Boolean).join(' · '));
      facts.set(here);
      setText(story, figureStory(target, stars));
      setText(brightest, S.star.brightest(finder.starTarget(stars, brightestOf(target)).name));
    }
    setText(axis, nearAxis ? axisStory(offAxis, place.latDeg) : '');
    axisActions.hidden = !nearAxis;
    circleButton.hidden = visible === 'never';
    const view = activeView(state);
    const fromGround = view.kind === 'surface' && view.body === 'earth';
    lookButton.hidden = now.altDeg < 0 || (isDaylight(place, timeMs) && !fromGround);
    waitButton.hidden = visible === 'never' || !(now.altDeg < 0 || isDaylight(place, timeMs));
    outsideButton.hidden = view.kind === 'stars';
    brightest.hidden = target.type !== 'constellation';
  }
  ctx.onTick(update);
  card.el.classList.add('target-card');
  return { el: card.el, collapse: () => { card.setExpanded(false); wasOpen = false; } };
}

const axisStory = (offAxisDeg: number, latDeg: number): string =>
  [S.star.axisStory(`${formatDecimal(offAxisDeg, 1)}°`), ...(latDeg > 1 ? [S.star.axisHeight(formatAltitude(latDeg))] : [])].join(' ');

const brightestOf = ({ constellation }: FigureTarget): number => Math.min(...constellation.starIndices.flat());

const nowText = ({ altDeg }: { altDeg: number }, position: string, daylight: boolean): string =>
  (altDeg >= 0 && daylight ? S.star.hiddenByDay(position) : position);

/** Local time at the place: "22:14" today, with the date when it is on another day. */
function moment(timeMs: number, nowMs: number, { latDeg, lonDeg }: Spot, clockZone: string): string {
  const zone = timeZoneAt(latDeg, lonDeg), clock = { hour: '2-digit', minute: '2-digit' } as const;
  const day = { day: 'numeric', month: 'short' } as const;
  const sameDay = formatDate(timeMs, zone, day) === formatDate(nowMs, zone, day);
  const text = formatDate(timeMs, zone, sameDay ? clock : { ...day, ...clock });
  // From space, the clock shows universal time.
  return clockZone === zone ? text : `${text} (${S.time.localZone.toLowerCase()})`;
}

const monthName = (month: number): string => formatDate(Date.UTC(2026, month, 15), 'UTC', { month: 'long' });

/** "Alpha Orionis, in Orion". */
function starKind({ name, index }: StarTarget, stars: StarCatalog, { finder }: UiContext): string {
  const constellation = finder.constellations.find(({ id }) => id === stars.constellationIds[index]);
  const designation = stars.designations[index];
  const other = designation && designation !== name ? designation : '';
  return constellation ? S.star.inConstellation(other, constellation.localName) : other || S.star.star;
}

function starFacts(index: number, stars: StarCatalog, timeMs: number): Fact[] {
  const magnitude = stars.magnitudes[index]!, colorIndex = stars.colorIndex[index]!;
  const quality = stars.distanceQuality[index]!, distanceLy = stars.distancesLy[index]!;
  const heat = temperature(colorIndex);
  const left = lightLeft(distanceLy, quality, timeMs);
  return [
    [S.star.distance, distanceText(stars, index) ?? S.star.distanceUnknown],
    ...(left ? [[S.star.lightLeft, left.kind === 'year' ? S.star.aroundYear(String(left.year)) : S.star.yearsAgo(formatNumber(left.years))] as const] : []),
    [S.star.color, S.star.colors[starColor(colorIndex)]],
    [S.star.temperature, S.star.heat[comparedToSun(colorIndex)](heat.atLeast
      ? S.star.moreThan(formatNumber(heat.celsius)) : S.star.about(formatNumber(heat.celsius)), formatNumber(SUN_CELSIUS))],
    // Beyond the first few, a rank says less than whether one will find it.
    [S.star.brightness, index < 30 ? S.star.rank(index + 1) : S.star.needs[skyNeeded(magnitude)]],
    ...(quality === DISTANCE_QUALITY.unknown ? []
      : [[S.star.trueBrightness, S.star.suns(formatNumber(timesTheSun(magnitude, distanceLy)))] as const]),
  ];
}

/** The most surprising thing about a constellation: its stars have nothing to do with each other. */
function figureStory({ constellation }: FigureTarget, stars: StarCatalog): string {
  const distances = [...new Set(constellation.starIndices.flat())]
    .filter((index) => stars.distanceQuality[index] !== DISTANCE_QUALITY.unknown)
    .map((index) => stars.distancesLy[index]!);
  const nearest = Math.min(...distances), farthest = Math.max(...distances);
  return distances.length < 3 || farthest < 1.5 * nearest ? ''
    : S.star.notNeighbours(formatNumber(Number(nearest.toPrecision(2))), formatNumber(Number(farthest.toPrecision(2))));
}
