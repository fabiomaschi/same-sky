/** Which stars can be seen from which latitude. Pure geometry: a flat horizon and no refraction. */
import { DEG } from '../core/vec';

export type StarVisibility = 'always' | 'rises-and-sets' | 'never';

/**
 * 'always' = above the horizon day and night, all year (circumpolar); 'never' = always below it.
 * Only latitude and declination matter. The time of year decides something else: whether the
 * star is up during the night or during the day.
 */
export function starVisibility(decDeg: number, latDeg: number): StarVisibility {
  const highestAlt = 90 - Math.abs(latDeg - decDeg);
  const lowestAlt = Math.abs(latDeg + decDeg) - 90;
  if (highestAlt < 0) return 'never';
  // Near a pole of the other hemisphere |lat + dec| is large too, but those stars were ruled out above.
  return lowestAlt > 0 ? 'always' : 'rises-and-sets';
}

/** Share of the whole celestial sphere in each class. The three add up to 1. */
export function visibleSkyFraction(latDeg: number): { always: number; sometimes: number; never: number } {
  const sometimes = Math.cos(latDeg * DEG);
  const cap = (1 - sometimes) / 2;
  return { always: cap, sometimes, never: cap };
}
