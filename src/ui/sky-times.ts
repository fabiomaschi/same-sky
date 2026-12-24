/** When something in the sky can be seen from a place: "up" and "dark enough", not just "it happens". */
import { BODIES, bodyPosition, skyPosition, type SkyObserver } from '../astro';
import type { BodyId } from '../core/types';
import { add, dot, length, normalize, scale, sub } from '../core/vec';
import type { Spot } from './observer';
import { DAY, HOUR, MINUTE } from './time';

const altitude = (body: BodyId, observer: SkyObserver, timeMs: number): number => skyPosition(body, observer, timeMs).altDeg;
const onEarth = ({ latDeg, lonDeg }: { latDeg: number; lonDeg: number }): SkyObserver => ({ body: 'earth', latDeg, lonDeg });

/** The moment between `lowMs` and `highMs` at which `test` turns from false to true. */
function turningPoint(test: (timeMs: number) => boolean, lowMs: number, highMs: number): number {
  while (Math.abs(highMs - lowMs) > 10_000) {
    const middle = (lowMs + highMs) / 2;
    if (test(middle)) highMs = middle; else lowMs = middle;
  }
  return highMs;
}

/* ----------------------------------------------------------------------- moonlit nights */

/** The Sun this far down, the sky is dark but for the Moon itself. */
const DARK_SUN_ALT = -10;

/**
 * A good time to look at the Moon in the evening or night around `eventMs`: dark, with the Moon close
 * to its highest. Null when there is none, as at New Moon or in a polar summer.
 */
export function moonlitNight(spot: Spot, eventMs: number): number | null {
  const observer = onEarth(spot);
  const nights: { timeMs: number; altDeg: number }[] = [];
  // Mostly after the event: "Full Moon on Thursday at 13:17" means Thursday evening.
  for (let timeMs = eventMs - 6 * HOUR; timeMs <= eventMs + DAY; timeMs += 10 * MINUTE) {
    const altDeg = altitude('moon', observer, timeMs);
    if (altDeg > 5 && altitude('sun', observer, timeMs) < DARK_SUN_ALT) nights.push({ timeMs, altDeg });
  }
  if (nights.length === 0) return null;
  const highest = Math.max(...nights.map(({ altDeg }) => altDeg));
  return nights
    .filter(({ altDeg }) => altDeg >= 0.7 * highest)
    .reduce((a, b) => (Math.abs(b.timeMs - eventMs) < Math.abs(a.timeMs - eventMs) ? b : a)).timeMs;
}

/* ----------------------------------------------------------------------------- eclipses */

/** High enough to be found above a flat horizon. */
const CLEAR_ALT = 1;

/** The time closest to `peakMs` within an eclipse at which the body is up at this place, or null. */
export function watchableAt(
  body: 'sun' | 'moon', spot: Spot, { startMs, peakMs, endMs }: { startMs: number; peakMs: number; endMs: number },
): number | null {
  const isUp = (timeMs: number): boolean =>
    timeMs >= startMs && timeMs <= endMs && altitude(body, onEarth(spot), timeMs) > CLEAR_ALT;
  for (let away = 0; away <= Math.max(peakMs - startMs, endMs - peakMs); away += 2 * MINUTE) {
    if (isUp(peakMs - away)) return peakMs - away;
    if (isUp(peakMs + away)) return peakMs + away;
  }
  return null;
}

/** The air around the Earth makes its shadow this much larger than the ball alone would. */
const SHADOW_ENLARGEMENT = 1.02;

/** First and last touch of the shadow that the eclipse is named after: the full one, or the half shadow. */
export function lunarEclipseSpan(peakMs: number, kind: string): { startMs: number; peakMs: number; endMs: number } {
  const inShadow = (timeMs: number): boolean => {
    const earth = bodyPosition('earth', timeMs);
    const fromSun = sub(earth, bodyPosition('sun', timeMs));
    const axis = normalize(fromSun);
    const moon = sub(bodyPosition('moon', timeMs), earth);
    const behindKm = dot(moon, axis);
    const offAxisKm = length(add(moon, scale(axis, -behindKm)));
    const { sun: { radiusKm: sunKm }, earth: { radiusKm: earthKm }, moon: { radiusKm: moonKm } } = BODIES;
    // The full shadow narrows with distance, the half shadow around it widens.
    const slope = (kind === 'penumbral' ? sunKm + earthKm : earthKm - sunKm) / length(fromSun);
    return behindKm > 0 && offAxisKm < earthKm * SHADOW_ENLARGEMENT + behindKm * slope + moonKm;
  };
  return {
    startMs: turningPoint(inShadow, peakMs - 4 * HOUR, peakMs),
    peakMs,
    endMs: turningPoint(inShadow, peakMs + 4 * HOUR, peakMs),
  };
}

/* ------------------------------------------------------------------------------- rising */

/**
 * Next time the upper edge of a body comes over the horizon, or null when that takes more than a few
 * days on Earth, or more than a lunar month on the Moon, where everything rises 30 times as slowly.
 */
export function nextRise(body: BodyId, observer: SkyObserver, fromMs: number): number | null {
  const [step, limit] = observer.body === 'earth' ? [15 * MINUTE, 3 * DAY] : [6 * HOUR, 40 * DAY];
  // The almanac convention: half a degree of disc, and air that lifts everything near the horizon.
  const horizon = observer.body === 'earth' ? -0.833 : 0;
  const isUp = (timeMs: number): boolean => altitude(body, observer, timeMs) > horizon;
  let wasUp = isUp(fromMs);
  for (let timeMs = fromMs + step; timeMs <= fromMs + limit; timeMs += step) {
    const up = isUp(timeMs);
    if (up && !wasUp) return turningPoint(isUp, timeMs - step, timeMs);
    wasUp = up;
  }
  return null;
}
