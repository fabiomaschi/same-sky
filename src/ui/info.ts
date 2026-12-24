/** A quiet card about the selected body: one line at first, the facts on request. */
import { BODIES, bodyPosition, moonPhase, riseSet, skyPosition, type RiseSet } from '../astro';
import type { BodyId } from '../core/types';
import { DEG, length, sub } from '../core/vec';
import { portraitOf } from '../render';
import type { State, UiContext } from './context';
import { formatDate } from './describe';
import { createCard, createFacts, type Fact } from './card';
import { h, setAttr, setText } from './dom';
import { compassPoint, formatAltitude, formatAngle, formatDistance, formatLightTime, formatPercent } from './format';
import { flyToTrack } from './look';
import { createMoonDisc, moonTilt, standardTilt } from './moon-disc';
import { activeView, displayZone, earthObserver } from './observer';
import { S } from './strings';
import { MINUTE } from './time';

const distanceBetween = (a: BodyId, b: BodyId, timeMs: number): number =>
  length(sub(bodyPosition(a, timeMs), bodyPosition(b, timeMs)));

const angularSize = (body: BodyId, distanceKm: number): number =>
  2 * Math.asin(Math.min(1, BODIES[body].radiusKm / distanceKm)) / DEG;

export function createInfoCard(ctx: UiContext, showNumbers: () => void): HTMLElement {
  const disc = createMoonDisc();
  const phaseCaption = h('p', { class: 'note' });
  const phase = h('div', { class: 'info-phase', role: 'img' }, {}, disc.el);
  const phaseRow = h('div', { class: 'info-phase-row' }, {}, phase, phaseCaption);
  const blurb = h('p', { class: 'info-blurb' });
  const facts = createFacts();
  const onSelected = (run: (body: BodyId) => void) => () => {
    const { selected } = ctx.store.get();
    if (selected) run(selected);
  };
  const fly = h('button', { type: 'button', class: 'button' },
    { click: onSelected((body) => { void ctx.view.flyTo(portraitOf(body)); }) }, S.info.fly);
  const follow = h('button', { type: 'button', class: 'button' },
    { click: onSelected((body) => { flyToTrack(ctx, body); }) }, S.info.follow);
  const numbers = h('button', { type: 'button', class: 'button' }, { click: showNumbers }, S.numbers.open);
  const card = createCard({
    label: S.info.region,
    onClose: () => { ctx.store.set({ selected: null }); },
    onToggle: () => { update(ctx.store.get()); },
  }, phaseRow, blurb, facts.el, h('div', { class: 'info-actions' }, {}, fly, follow, numbers));

  let shownBody: BodyId | null = null;
  function update(state: State): void {
    const { selected, timeMs } = state;
    const { kind } = activeView(state);
    // From among the stars no planet can be made out.
    card.el.hidden = selected === null || kind === 'galaxy' || kind === 'stars';
    if (selected === null || card.el.hidden) return;
    if (selected !== shownBody) {
      shownBody = selected;
      setText(blurb, BODIES[selected].blurb);
      numbers.hidden = !['sun', 'earth', 'moon'].includes(selected);
    }
    card.setHead(BODIES[selected].name, summarize(state, selected), BODIES[selected].color);
    if (!card.expanded) return;

    phaseRow.hidden = selected !== 'moon';
    if (selected === 'moon') updatePhase(state);
    facts.set(selected === 'earth' ? earthFacts(timeMs) : bodyFacts(state, selected));
    const view = activeView(state);
    follow.hidden = view.kind !== 'surface' || view.body === selected || view.track === selected;
    fly.hidden = view.kind === 'orbit' && view.target === selected;
  }

  function updatePhase(state: State): void {
    const { illuminated, name: phaseName, angleDeg } = moonPhase(state.timeMs);
    const observer = earthObserver(state);
    const tilt = observer && moonTilt(observer, state.timeMs);
    const hemisphere = observer && observer.latDeg < 0 ? 'south' : 'north';
    disc.set({ illuminated, tiltDeg: tilt ?? standardTilt(angleDeg < 180, hemisphere) });
    setText(phaseCaption, tilt !== null ? S.info.phaseNow : hemisphere === 'south' ? S.info.phaseSouth : S.info.phaseNorth);
    setAttr(phase, 'aria-label', S.info.phaseAlt(S.info.phases[phaseName], formatPercent(illuminated)));
  }

  ctx.onTick(update);
  return card.el;
}

function summarize(state: State, body: BodyId): string {
  const { timeMs } = state;
  if (body === 'moon') {
    const { name, illuminated } = moonPhase(timeMs);
    return `${S.info.phases[name]}, ${S.info.lit(formatPercent(illuminated))}`;
  }
  const observer = earthObserver(state);
  if (observer && body !== 'earth') return positionText(skyPosition(body, observer, timeMs));
  const other = body === 'earth' ? 'sun' : 'earth';
  return S.view.fromBody(formatDistance(distanceBetween(body, other, timeMs)), S.theBody[other]);
}

const positionText = ({ altDeg, azDeg }: { altDeg: number; azDeg: number }): string =>
  (altDeg < 0 ? S.info.below : S.info.inSky(formatAltitude(altDeg), compassPoint(azDeg)));

function earthFacts(timeMs: number): Fact[] {
  const toSun = distanceBetween('earth', 'sun', timeMs);
  return [
    [S.info.distanceSun, formatDistance(toSun)],
    [S.info.sunlight, formatLightTime(toSun)],
    [S.info.distanceMoon, formatDistance(distanceBetween('earth', 'moon', timeMs))],
  ];
}

function bodyFacts(state: State, body: BodyId): Fact[] {
  const { timeMs } = state;
  const observer = earthObserver(state);
  if (!observer) {
    const fromEarth = distanceBetween(body, 'earth', timeMs);
    const facts: Fact[] = [[S.info.distanceEarth, formatDistance(fromEarth)], [S.info.light, formatLightTime(fromEarth)]];
    if (body !== 'sun' && body !== 'moon') facts.push([S.info.distanceSun, formatDistance(distanceBetween(body, 'sun', timeMs))]);
    facts.push([S.info.sizeFromEarth, formatAngle(angularSize(body, fromEarth))]);
    return facts;
  }
  const sky = skyPosition(body, observer, timeMs);
  return [
    [S.info.altitude, positionText(sky)],
    ...passageFacts(passageCached(body, observer.latDeg, observer.lonDeg, timeMs), displayZone(state)),
    [S.info.distanceHere, formatDistance(sky.distanceKm)],
    [S.info.light, formatLightTime(sky.distanceKm)],
    [S.info.size, formatAngle(sky.angularDiameterDeg)],
  ];
}

function passageFacts({ riseMs, transitMs, setMs, transitAltDeg }: RiseSet, zone: string): Fact[] {
  if (transitMs === null || transitAltDeg === null) return [];
  if (riseMs === null && setMs === null) return [[S.info.today, transitAltDeg > 0 ? S.info.neverSets : S.info.neverRises]];
  const clock = (ms: number): string => formatDate(ms, zone, { hour: '2-digit', minute: '2-digit' });
  // Near the poles a body can rise without setting again the same day, or the other way round.
  const facts: Fact[] = [];
  if (riseMs !== null) facts.push([S.info.rises, clock(riseMs)]);
  facts.push([S.info.highest, `${clock(transitMs)}, ${formatAltitude(transitAltDeg)}`]);
  if (setMs !== null) facts.push([S.info.sets, clock(setMs)]);
  return facts;
}

let cached: { key: string; value: RiseSet } | null = null;
/** Searching for rise and set is the slowest thing here, and minutes do not change the answer. */
function passageCached(body: BodyId, latDeg: number, lonDeg: number, timeMs: number): RiseSet {
  const key = [body, latDeg, lonDeg, Math.floor(timeMs / (10 * MINUTE))].join();
  if (cached?.key !== key) cached = { key, value: riseSet(body, { latDeg, lonDeg }, timeMs) };
  return cached.value;
}
