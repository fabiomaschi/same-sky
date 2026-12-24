/** Moon phases and seasons. */
import { MoonPhase, SearchMoonPhase, Seasons } from 'astronomy-engine';
import { angleBetweenDeg, DEG, sub } from '../core/vec';
import { bodyPosition, toTime } from './ephemeris';

const DAY_MS = 86_400_000;

export type MoonPhaseName =
  | 'New Moon' | 'Waxing Crescent' | 'First Quarter' | 'Waxing Gibbous'
  | 'Full Moon' | 'Waning Gibbous' | 'Last Quarter' | 'Waning Crescent';

export interface MoonPhaseInfo {
  /** How far the Moon is ahead of the Sun along the ecliptic: 0 new, 90 first quarter, 180 full, 270 last. */
  angleDeg: number;
  /** Lit fraction of the disc, seen from the centre of the Earth. */
  illuminated: number;
  name: MoonPhaseName;
  /** Days since the last new moon. */
  ageDays: number;
}

/**
 * New, full and the quarters are instants, but people use the words for the whole day. Half a day
 * either side is about 6° of phase angle.
 */
const NAMED_HALF_WIDTH_DEG = 6.1;
const EXACT: readonly MoonPhaseName[] = ['New Moon', 'First Quarter', 'Full Moon', 'Last Quarter'];
const BETWEEN: readonly MoonPhaseName[] = ['Waxing Crescent', 'Waxing Gibbous', 'Waning Gibbous', 'Waning Crescent'];

export function moonPhaseName(angleDeg: number): MoonPhaseName {
  const angle = ((angleDeg % 360) + 360) % 360;
  const nearest = Math.round(angle / 90);
  return Math.abs(angle - nearest * 90) <= NAMED_HALF_WIDTH_DEG ? EXACT[nearest % 4] : BETWEEN[Math.floor(angle / 90)];
}

export function moonPhase(timeMs: number): MoonPhaseInfo {
  const angleDeg = MoonPhase(toTime(timeMs));
  const moon = bodyPosition('moon', timeMs);
  const sunMoonEarth = angleBetweenDeg(sub(bodyPosition('sun', timeMs), moon), sub(bodyPosition('earth', timeMs), moon));
  return {
    angleDeg,
    illuminated: (1 + Math.cos(sunMoonEarth * DEG)) / 2,
    name: moonPhaseName(angleDeg),
    ageDays: (timeMs - lunationStart(timeMs)) / DAY_MS,
  };
}

/** The search is slow for something shown every frame, and the answer only changes once a month. */
let lunation = { startMs: 0, endMs: 0 };
function lunationStart(timeMs: number): number {
  if (timeMs < lunation.startMs || timeMs >= lunation.endMs) {
    const startMs = searchPhase(0, timeMs, -1);
    lunation = { startMs, endMs: searchPhase(0, startMs + DAY_MS, 1) };
  }
  return lunation.startMs;
}

function searchPhase(targetAngleDeg: number, fromMs: number, direction: 1 | -1): number {
  const found = SearchMoonPhase(targetAngleDeg, toTime(fromMs), direction * 40);
  if (!found) throw new Error(`No Moon phase ${targetAngleDeg} within 40 days of ${fromMs}`);
  return found.date.getTime();
}

/** Skipping a minute lets a caller step from one event to the next by passing the previous result. */
export const STEP_MS = 60_000;

/**
 * The first new (0), first quarter (90), full (180) or last quarter (270) moon after `fromMs`, or before it.
 * This is when `moonPhase` reaches the angle. Almanacs correct the Sun's place for aberration as
 * well, which makes their times about 45 seconds earlier.
 */
export function nextMoonPhase(targetAngleDeg: 0 | 90 | 180 | 270, fromMs: number, direction: 1 | -1 = 1): number {
  return searchPhase(targetAngleDeg, fromMs + direction * STEP_MS, direction);
}

export interface SeasonTimes {
  marchEquinox: number;
  juneSolstice: number;
  septemberEquinox: number;
  decemberSolstice: number;
}

/** Instants (ms) at which the seasons begin in a calendar year (UTC). */
export function seasons(year: number): SeasonTimes {
  const s = Seasons(year);
  return {
    marchEquinox: s.mar_equinox.date.getTime(),
    juneSolstice: s.jun_solstice.date.getTime(),
    septemberEquinox: s.sep_equinox.date.getTime(),
    decemberSolstice: s.dec_solstice.date.getTime(),
  };
}
