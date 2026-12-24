/** How much sunlight a place gets, and why: the tilt of the Earth against its distance from the Sun. */
import { Body, Equator, Observer } from 'astronomy-engine';
import { DEG } from '../core/vec';
import { toTime } from './ephemeris';

/** Sunlight at the mean distance of the Earth, W/m² (IAU 2015 nominal value). */
export const SOLAR_CONSTANT = 1361;

export interface Sunlight {
  /**
   * Average over the whole day and night on level ground, above the air: clouds and air are left out.
   * Divide by distanceFactor to get the value for a perfectly circular orbit.
   */
  wattsPerM2: number;
  /** Strength of the sunlight because of the distance alone: 1 at the mean distance, 1.034 in January, 0.967 in July. */
  distanceFactor: number;
  /** Sunrise to sunset as almanacs count them, with the bending of light in the air. 24 or 0 in polar summer or winter. */
  dayLengthHours: number;
  /** Height of the Sun at noon. Negative in the polar night. */
  noonAltDeg: number;
}

/** The centre of the Sun is this far below the horizon at sunrise: refraction plus the Sun's radius. */
const SUNRISE_ALT_DEG = -0.833;

export function sunlight(latDeg: number, timeMs: number): Sunlight {
  const sun = Equator(Body.Sun, toTime(timeMs), new Observer(0, 0, 0), true, true);
  const lat = latDeg * DEG, dec = sun.dec * DEG;
  const rise = Math.sin(lat) * Math.sin(dec), swing = Math.cos(lat) * Math.cos(dec);

  /** Half the time, as an angle, that the Sun spends above an altitude. */
  const halfDay = (altDeg: number): number => {
    const cosine = (Math.sin(altDeg * DEG) - rise) / Math.max(swing, 1e-12);
    return Math.acos(Math.min(1, Math.max(-1, cosine)));
  };
  const lit = halfDay(0);
  const distanceFactor = 1 / sun.dist ** 2;
  return {
    wattsPerM2: (SOLAR_CONSTANT * distanceFactor * (lit * rise + swing * Math.sin(lit))) / Math.PI,
    distanceFactor,
    dayLengthHours: (halfDay(SUNRISE_ALT_DEG) / Math.PI) * 24,
    noonAltDeg: 90 - Math.abs(latDeg - sun.dec),
  };
}
