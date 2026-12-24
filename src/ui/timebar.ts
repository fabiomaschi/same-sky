import { nextMoonPhase, skyPosition } from '../astro';
import { clampTime, MAX_TIME, MIN_TIME, stepsWholeDays } from '../core/store';
import type { UiContext, State } from './context';
import { formatDate } from './describe';
import { h, setAttr, setPressed, setText, uniqueId } from './dom';
import { icon, setIcon } from './icons';
import { displayZone, earthObserver, nearestPlace } from './observer';
import { createRuler, type Tick } from './ruler';
import { changeSpeed, speedLabel, SPEEDS } from './speed';
import { S } from './strings';
import {
  addDays, addMonths, DAY, dayBounds, dayOfYear, daysInYear, fromInputValues, fromWallTime, HOUR, MINUTE,
  offsetLabel, SIDEREAL_DAY, toInputValues, toWallTime, withDayOfYear,
} from './time';

/** The same width as the phone layout in ui.css: shorter labels, a clock without seconds, no weekday. */
const phone = matchMedia('(max-width: 700px)');

export type StepUnit = 'hour' | 'day' | 'sidereal' | 'month';

export function stepTime(state: State, unit: StepUnit, direction: 1 | -1): number {
  const zone = displayZone(state);
  switch (unit) {
    case 'hour': return clampTime(state.timeMs + direction * HOUR);
    case 'sidereal': return clampTime(state.timeMs + direction * SIDEREAL_DAY);
    case 'day': return clampTime(addDays(state.timeMs, zone, direction));
    case 'month': return clampTime(addMonths(state.timeMs, zone, direction));
  }
}

export function goToNow(ctx: UiContext): void {
  ctx.store.set({ timeMs: Date.now(), rate: 1, playing: true });
}

/** Zurich time, (UTC+1); universal time away from the Earth. */
function zoneLabel(state: State, zone: string): [name: string, offset: string] {
  const observer = earthObserver(state);
  if (!observer) return [S.time.utc, '(UTC)'];
  const known = nearestPlace(observer.latDeg, observer.lonDeg);
  const name = known.km < 30 ? S.time.zoneOf(known.place.name) : S.time.localZone;
  return [name, `(${offsetLabel(state.timeMs, zone)})`];
}

/** Colour of the sky at a given height of the Sun, for the day ruler. */
const SKY: [sunAltDeg: number, rgb: [number, number, number]][] = [
  [-18, [16, 23, 40]], [-9, [34, 44, 78]], [-2, [140, 96, 92]], [2, [214, 158, 104]], [9, [122, 158, 190]], [90, [140, 184, 218]],
];
function skyColor(sunAltDeg: number): string {
  let i = 1;
  while (i < SKY.length - 1 && sunAltDeg > SKY[i]![0]) i++;
  const [a0, low] = SKY[i - 1]!, [a1, high] = SKY[i]!;
  const f = Math.min(1, Math.max(0, (sunAltDeg - a0) / (a1 - a0)));
  return `rgb(${low.map((c, k) => Math.round(c + (high[k]! - c) * f)).join(' ')})`;
}

function daylight(state: State, start: number, end: number): string {
  const observer = earthObserver(state);
  if (!observer) return '';
  const samples = 48;
  const stops = Array.from({ length: samples + 1 }, (_, i) => {
    const { altDeg } = skyPosition('sun', observer, start + ((end - start) * i) / samples);
    return `${skyColor(altDeg)} ${((100 * i) / samples).toFixed(1)}%`;
  });
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

function hourTicks(start: number, end: number, zone: string): Tick[] {
  const ticks: Tick[] = [];
  for (let t = start + HOUR; t < end; t += HOUR) {
    const { hour } = toWallTime(t, zone);
    ticks.push({
      fraction: (t - start) / (end - start), strong: hour % 6 === 0,
      ...(hour % 6 === 0 && { label: `${String(hour).padStart(2, '0')}:00` }),
    });
  }
  return ticks;
}

function yearMarks(year: number, zone: string): { ticks: Tick[]; fullMoons: number[] } {
  const instant = (month: number): number => fromWallTime({ year, month, day: 1, hour: 0, minute: 0, second: 0 }, zone);
  const start = instant(1), end = instant(13);
  const ticks = Array.from({ length: 12 }, (_, i) => ({
    fraction: (instant(i + 1) - start) / (end - start), strong: true,
    label: formatDate(instant(i + 1) + 5 * DAY, zone, { month: 'short' }),
  }));
  const fullMoons: number[] = [];
  for (let t = nextMoonPhase(180, start); t < end; t = nextMoonPhase(180, t + DAY)) fullMoons.push((t - start) / (end - start));
  return { ticks, fullMoons };
}

export function createTimeBar(ctx: UiContext): HTMLElement {
  const { store } = ctx;
  const setTime = (timeMs: number): void => { store.set({ timeMs: clampTime(timeMs) }); };

  /* ------------------------------------------------------------------ running time */
  const playIcon = icon('play');
  const play = h('button', { type: 'button', class: 'play' }, {
    click: () => { store.set({ playing: !store.get().playing }); },
  }, playIcon);
  const reverse = h('button', {
    type: 'button', class: 'icon-button', 'aria-label': S.time.reverse, title: S.time.reverse,
  }, { click: () => { store.set({ rate: -store.get().rate, playing: true }); } }, icon('reverse'));

  const custom = h('option', { value: 'custom', hidden: true });
  const speed = h('select', { class: 'speed', 'aria-label': S.time.speed }, {
    change: () => {
      const { rate } = store.get();
      if (speed.value !== 'custom') store.set({ rate: Number(speed.value) * (rate < 0 ? -1 : 1), playing: true });
    },
  }, ...SPEEDS.map((value) => h('option', { value })), custom);
  const labelSpeeds = (): void => {
    SPEEDS.forEach((value, i) => { setText(speed.options[i]!, speedLabel(value, phone.matches)); });
  };
  labelSpeeds();
  phone.addEventListener('change', labelSpeeds);
  const wholeDays = h('p', { class: 'whole-days', role: 'status', title: S.time.wholeDaysHint });
  const speedButton = (step: 1 | -1): HTMLButtonElement => {
    const label = step > 0 ? S.time.faster : S.time.slower;
    return h('button', { type: 'button', class: 'icon-button', 'aria-label': label, title: label }, {
      click: () => { store.set({ rate: changeSpeed(store.get().rate, step), playing: true }); },
    }, icon(step > 0 ? 'plus' : 'minus'));
  };
  const slower = speedButton(-1), faster = speedButton(1);

  /* ------------------------------------------------------------------------- clock */
  const detailsId = uniqueId('time');
  const clockTime = h('span', { class: 'clock-time' });
  const clockDate = h('span', { class: 'clock-date' });
  const zoneName = h('span', { class: 'zone-name' }), zoneOffset = h('span');
  const clockZone = h('span', { class: 'clock-zone' }, {}, zoneName, ' ', zoneOffset);
  const clock = h('button', {
    type: 'button', class: 'clock', title: S.time.edit, 'aria-expanded': 'false', 'aria-controls': detailsId,
  }, { click: () => { setExpanded(details.hidden === true); } },
  clockTime, h('span', { class: 'clock-rest' }, {}, clockDate, clockZone), icon('up'));
  const now = h('button', { type: 'button', class: 'button now', title: S.time.nowHint }, { click: () => { goToNow(ctx); } }, S.time.now);

  /* ----------------------------------------------------------------- date and steps */
  const onInput = (): void => {
    const t = fromInputValues(dateInput.value, timeInput.value, displayZone(store.get()));
    if (t !== null && t >= MIN_TIME && t <= MAX_TIME) store.set({ timeMs: t, playing: false });
  };
  const dateInput = h('input', { type: 'date', min: '1600-01-01', max: '2399-12-31' }, { change: onInput });
  const timeInput = h('input', { type: 'time' }, { change: onInput });
  const stepControl = (unit: StepUnit, name: string, hint?: string): HTMLElement => {
    const button = (direction: 1 | -1): HTMLButtonElement => {
      const label = direction > 0 ? S.time.forwardBy(name) : S.time.backBy(name);
      return h('button', { type: 'button', class: 'icon-button', 'aria-label': label }, {
        click: () => { store.set({ timeMs: stepTime(store.get(), unit, direction) }); },
      }, icon(direction > 0 ? 'right' : 'left'));
    };
    return h('div', { class: 'step', role: 'group', 'aria-label': name, title: hint }, {},
      button(-1), h('span', {}, {}, name), button(1));
  };
  const details = h('div', { class: 'time-details', id: detailsId, hidden: true }, {},
    h('label', { class: 'field' }, {}, h('span', {}, {}, S.time.date), dateInput),
    h('label', { class: 'field' }, {}, h('span', {}, {}, S.time.clock), timeInput),
    h('div', { class: 'steps' }, {},
      stepControl('hour', S.time.stepHour),
      stepControl('day', S.time.stepDay),
      stepControl('sidereal', S.time.stepSidereal, S.time.stepSiderealHint),
      stepControl('month', S.time.stepMonth)),
    h('p', { class: 'note' }, {}, S.time.stepSiderealHint));

  function setExpanded(open: boolean): void {
    details.hidden = !open;
    setAttr(clock, 'aria-expanded', String(open));
    bar.classList.toggle('expanded', open);
    if (!open) return;
    fillInputs(true);
    dateInput.focus();
  }

  /** Leaves a field alone while someone is typing in it, unless forced. */
  function fillInputs(force = false): void {
    const values = toInputValues(store.get().timeMs, displayZone(store.get()));
    for (const [input, value] of [[dateInput, values.date], [timeInput, values.time]] as const) {
      if ((force || document.activeElement !== input) && input.value !== value) input.value = value;
    }
  }

  /* ------------------------------------------------------------------------ rulers */
  const day = createRuler({
    label: S.time.day, hint: S.time.dayHint, step: 10 / (24 * 60),
    onInput: (fraction) => {
      const { start, end } = dayBounds(store.get().timeMs, displayZone(store.get()));
      // Stop just short of midnight, or the ruler would flip to the next day under the finger.
      setTime(Math.min(end - MINUTE, start + fraction * (end - start)));
    },
  });
  const year = createRuler({
    label: S.time.year, hint: S.time.yearHint, step: 1 / 365,
    onInput: (fraction) => {
      const { timeMs } = store.get();
      const zone = displayZone(store.get());
      const days = daysInYear(toWallTime(timeMs, zone).year);
      setTime(withDayOfYear(timeMs, zone, Math.min(days, Math.floor(fraction * days + 1e-6) + 1)));
    },
  });
  year.el.classList.add('ruler-year');

  const bar = h('section', { class: 'timebar', 'aria-label': S.time.region }, {
    keydown: (event) => {
      if (event.key !== 'Escape' || details.hidden) return;
      event.stopPropagation();
      setExpanded(false);
      clock.focus();
    },
  },
  details,
  h('div', { class: 'time-row' }, {},
    h('div', { class: 'transport' }, {}, reverse, play),
    h('div', { class: 'speed-group' }, {}, slower, speed, faster),
    wholeDays,
    clock, now),
  h('div', { class: 'rulers' }, {}, day.el, year.el));

  /* ----------------------------------------------------------------------- updates */
  ctx.onChange((state) => {
    const zone = displayZone(state);
    const { timeMs, rate, playing } = state;
    const seconds = Math.abs(rate) < 60 && playing && !phone.matches;
    setIcon(playIcon, playing ? 'pause' : 'play');
    setAttr(play, 'aria-label', playing ? S.time.pause : S.time.play);
    setAttr(play, 'title', playing ? S.time.pause : S.time.play);
    setPressed(reverse, rate < 0);

    const known = SPEEDS.some((value) => value === Math.abs(rate));
    if (!known) setText(custom, speedLabel(rate, phone.matches));
    setText(wholeDays, playing && stepsWholeDays(state) ? S.time.wholeDays : '');
    const option = known ? String(Math.abs(rate)) : 'custom';
    if (speed.value !== option) speed.value = option;
    slower.disabled = Math.abs(rate) <= SPEEDS[0];
    faster.disabled = Math.abs(rate) >= SPEEDS[SPEEDS.length - 1]!;

    const time = formatDate(timeMs, zone, { hour: '2-digit', minute: '2-digit', ...(seconds && { second: '2-digit' }) });
    const date = formatDate(timeMs, zone, {
      ...(!phone.matches && { weekday: 'short' }), day: 'numeric', month: 'short', year: 'numeric',
    });
    setText(clockTime, time);
    setText(clockDate, date);

    const { start, end } = dayBoundsCached(timeMs, zone);
    day.setValue((timeMs - start) / (end - start), time);
    const wall = toWallTime(timeMs, zone);
    year.setValue((dayOfYear(timeMs, zone) - 1 + (wall.hour + wall.minute / 60) / 24) / daysInYear(wall.year), date);
  });

  let drawnDay = '', drawnYear = '';
  ctx.onTick((state) => {
    const zone = displayZone(state);
    const observer = earthObserver(state);
    const { start, end } = dayBoundsCached(state.timeMs, zone);
    const [name, offset] = zoneLabel(state, zone);
    setText(zoneName, name);
    setText(zoneOffset, offset);

    const dayKey = [start, zone, observer?.latDeg, observer?.lonDeg].join();
    if (dayKey !== drawnDay) {
      drawnDay = dayKey;
      day.setMarks(hourTicks(start, end, zone));
      day.setBand(daylight(state, start, end));
      day.setHint(observer ? S.time.dayHint : S.time.dayHintUtc);
    }
    const wallYear = toWallTime(state.timeMs, zone).year;
    const yearKey = `${wallYear},${zone}`;
    if (yearKey !== drawnYear) {
      drawnYear = yearKey;
      const { ticks, fullMoons } = yearMarks(wallYear, zone);
      year.setMarks(ticks, fullMoons);
    }
    if (!details.hidden) fillInputs();
  });

  return bar;
}

let cachedDay = { start: 0, end: 0, zone: '' };
/** The bounds change once per simulated day but are needed on every frame. */
function dayBoundsCached(ms: number, zone: string): { start: number; end: number } {
  if (cachedDay.zone !== zone || ms < cachedDay.start || ms >= cachedDay.end) cachedDay = { ...dayBounds(ms, zone), zone };
  return cachedDay;
}
