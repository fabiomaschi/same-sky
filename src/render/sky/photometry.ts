/** How bright is the sky, and what can the eye still see in it? Pure functions, no graphics. */

/** Piecewise-linear lookup in a table of [x, y] rows sorted by x. Clamped at both ends. */
export function interpolate(table: readonly (readonly [number, number])[], x: number): number {
  const first = table[0], last = table[table.length - 1];
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  const i = table.findIndex((row) => row[0] > x);
  const [x0, y0] = table[i - 1], [x1, y1] = table[i];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

/**
 * Daylight on the ground under a clear sky, as log10(lux), by altitude of the Sun in degrees.
 * After the classic twilight tables: 3.4 lux at the end of civil twilight, 0.008 at the end of
 * nautical twilight, 0.0006 (starlight and airglow) from -18 degrees down.
 */
const LOG_LUX: readonly (readonly [number, number])[] = [
  [-18, -3.2], [-15, -2.95], [-12, -2.1], [-9, -0.9], [-6, 0.53], [-3, 1.6], [0, 2.85],
  [5, 3.7], [10, 4.05], [20, 4.5], [40, 4.85], [60, 5.0], [90, 5.1],
];
const ALTITUDE_BY_LOG_LUX = LOG_LUX.map(([alt, log]) => [log, alt] as const);

export const logIlluminance = (sunAltDeg: number): number => interpolate(LOG_LUX, sunAltDeg);

/**
 * Light that still arrives in the Moon's shadow, scattered in from the sunlit air around it,
 * as a fraction of normal daylight. It makes totality as bright as deep civil twilight.
 */
const TOTALITY_LIGHT = 5e-5;

/**
 * The altitude the Sun would need, without an eclipse, for the ground to be this dark.
 * One number then drives everything the eye adapts to: exposure, stars, landscape.
 */
export function effectiveSunAltitude(sunAltDeg: number, uncovered: number): number {
  if (uncovered >= 1) return sunAltDeg;
  const dimmed = logIlluminance(sunAltDeg) + Math.log10(uncovered + TOTALITY_LIGHT);
  return Math.min(sunAltDeg, interpolate(ALTITUDE_BY_LOG_LUX, dimmed));
}

/** Faintest star seen with the naked eye, by (effective) altitude of the Sun. */
const EYE_LIMIT: readonly (readonly [number, number])[] = [
  [-18, 6.5], [-15, 6.2], [-12, 5.2], [-9, 3.6], [-6, 1.6], [-3, -0.8], [0, -2.8], [10, -5],
];
export const nakedEyeLimit = (effectiveAltDeg: number): number => interpolate(EYE_LIMIT, effectiveAltDeg);

/** A narrow field of view acts as a telescope: it collects more light, so fainter stars show up. */
export const telescopeGain = (fovDeg: number): number =>
  Math.min(4, Math.max(-0.6, 2.5 * Math.log10(55 / fovDeg)));

/** B-V colour index to temperature (Ballesteros 2012), kelvin. */
export const colorTemperature = (bv: number): number => {
  const c = 0.92 * Math.min(2, Math.max(-0.35, bv));
  return 4600 * (1 / (c + 1.7) + 1 / (c + 0.62));
};

/** Approximate display colour of a black body (fit by Tanner Helland), brightest channel = 1. */
export function temperatureToRgb(kelvin: number): [number, number, number] {
  const t = kelvin / 100;
  const r = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
  const g = t <= 66 ? 99.47 * Math.log(t) - 161.1 : 288.1 * (t - 60) ** -0.0755;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305;
  const clamp = (v: number): number => Math.min(255, Math.max(0, v));
  const max = Math.max(clamp(r), clamp(g), clamp(b));
  return [clamp(r) / max, clamp(g) / max, clamp(b) / max];
}
