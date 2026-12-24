/** What the numbers of the star catalogue mean. Rounded as coarsely as the measurements deserve. */
import { DISTANCE_QUALITY } from '../data';

/** Surface of the Sun, rounded: 5,772 K. */
export const SUN_CELSIUS = 5500;
/** Bluer than this, the colour says little about the temperature: a small difference means thousands of degrees. */
const BLUEST = -0.2;

/** Two significant digits. */
const rounded = (value: number, digits = 2): number => Number(value.toPrecision(digits));

/** Temperature of the surface from the colour index (Ballesteros 2012). `atLeast` for the hottest stars. */
export function temperature(colorIndex: number): { celsius: number; atLeast: boolean } {
  const c = 0.92 * Math.max(colorIndex, BLUEST);
  return { celsius: rounded(4600 * (1 / (c + 1.7) + 1 / (c + 0.62)) - 273), atLeast: colorIndex <= BLUEST };
}

export type StarColor = 'blueWhite' | 'white' | 'yellowWhite' | 'yellow' | 'orange' | 'red';

/** The colour as eyes see it: pale, except for the coolest stars. */
export const starColor = (colorIndex: number): StarColor =>
  (colorIndex < 0 ? 'blueWhite' : colorIndex < 0.3 ? 'white' : colorIndex < 0.58 ? 'yellowWhite'
    : colorIndex < 0.81 ? 'yellow' : colorIndex < 1.4 ? 'orange' : 'red');

/** The Sun is yellow by this scale (B-V = 0.65). Differences of a few hundred degrees are not worth a word. */
export const comparedToSun = (colorIndex: number): 'hotter' | 'similar' | 'cooler' =>
  (colorIndex < 0.55 ? 'hotter' : colorIndex > 0.75 ? 'cooler' : 'similar');

export type SkyNeeded = 'city' | 'town' | 'village' | 'dark';
/** How dark the sky must be for the naked eye. */
export const skyNeeded = (magnitude: number): SkyNeeded =>
  (magnitude < 2.2 ? 'city' : magnitude < 3.8 ? 'town' : magnitude < 5 ? 'village' : 'dark');

/** Absolute visual magnitude of the Sun, and the distance at which it is defined (10 parsecs). */
const SUN_MAGNITUDE = 4.83, REFERENCE_LY = 32.6156;
/** How much visible light the star gives off, 1 = the Sun. One significant digit: the distance enters squared. */
export const timesTheSun = (magnitude: number, distanceLy: number): number =>
  rounded(10 ** ((SUN_MAGNITUDE - magnitude + 5 * Math.log10(distanceLy / REFERENCE_LY)) / 2.5), 1);

const NICE_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

export type LightLeft = { kind: 'year'; year: number } | { kind: 'ago'; years: number } | null;

/**
 * When the light that arrives now set out. Null when the distance is only a guess. The error of the distance is an error
 * in years as well, so the answer is rounded to about a tenth of the travel time, or a third for rough distances.
 */
export function lightLeft(distanceLy: number, quality: number, nowMs: number): LightLeft {
  if (quality === DISTANCE_QUALITY.unknown) return null;
  const error = distanceLy * (quality === DISTANCE_QUALITY.good ? 0.1 : 0.35);
  const step = [...NICE_STEPS].reverse().find((candidate) => candidate <= error) ?? 1;
  const year = new Date(nowMs).getUTCFullYear() - distanceLy;
  // Beyond that, a year on the calendar means less than how long ago it was.
  if (year < 1000) return { kind: 'ago', years: Math.round(distanceLy / step) * step };
  return { kind: 'year', year: Math.round(year / step) * step };
}
