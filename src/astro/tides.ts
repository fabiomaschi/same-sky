/**
 * How hard the Moon and the Sun pull at the sea. This is the cause of the tides, not a forecast: what a coast makes
 * of it depends on the shape of the shore and the sea floor. The sea also answers late, usually by one to two days.
 */
import { Body, GeoMoon, HelioDistance, MoonPhase } from 'astronomy-engine';
import { AU_KM, DEG } from '../core/vec';
import { toTime } from './ephemeris';

export const MEAN_MOON_DISTANCE_KM = 384_400;

/** Masses in Earth masses (IAU 2015 / JPL DE440). */
const SUN_MASS = 332_946.05, MOON_MASS = 0.012_300_037;

/**
 * The Sun's part when both are at their mean distance: 0.46. It pulls the Earth far harder than the Moon does, but a
 * tide comes from the DIFFERENCE of the pull between the near and the far side, which falls with the cube of the distance.
 */
export const SUN_TIDE = (SUN_MASS / MOON_MASS) * (MEAN_MOON_DISTANCE_KM / AU_KM) ** 3;

export interface TideState {
  /** Tide-raising strength, relative to the Moon at its mean distance. */
  moon: number;
  sun: number;
  /** Both together: their sum when they are in line, their difference at a right angle. */
  combined: number;
  /** combined = AVERAGE_TIDE + phase + distance. This part comes from the angle between Moon and Sun... */
  phase: number;
  /** ...and this part from how near they are, above all the Moon. */
  distance: number;
  /** Named for the shape of the sky now; the sea follows one to two days later. */
  kind: 'spring' | 'neap' | 'between';
}

/**
 * Two waves with two crests a day each, `angle` apart in the sky, add up to one wave of this height. Leaves out how far
 * north or south the two stand, which mainly makes one of the day's two tides higher than the other.
 */
const together = (moon: number, sun: number, angleDeg: number): number =>
  Math.sqrt(moon ** 2 + sun ** 2 + 2 * moon * sun * Math.cos(2 * angleDeg * DEG));

/** `combined` averaged over all phases, with both bodies at their mean distance. */
export const AVERAGE_TIDE = Array.from({ length: 360 }, (_, angle) => together(1, SUN_TIDE, angle))
  .reduce((sum, height) => sum + height) / 360;

/** Closest to new and full Moon, or to the quarters, by less than a quarter of the way: about two days either side. */
const NAMED_HALF_WIDTH_DEG = 22.5;

export function tideState(timeMs: number): TideState {
  const time = toTime(timeMs);
  const angle = MoonPhase(time);
  const moon = (MEAN_MOON_DISTANCE_KM / (GeoMoon(time).Length() * AU_KM)) ** 3;
  const sun = SUN_TIDE / HelioDistance(Body.Earth, time) ** 3;
  const combined = together(moon, sun, angle);
  const atMeanDistance = together(1, SUN_TIDE, angle);
  const fromLine = Math.abs((((angle + 90) % 180) + 180) % 180 - 90); // 0 = in line, 90 = at a right angle
  return {
    moon, sun, combined,
    phase: atMeanDistance - AVERAGE_TIDE,
    distance: combined - atMeanDistance,
    kind: fromLine < NAMED_HALF_WIDTH_DEG ? 'spring' : fromLine > 90 - NAMED_HALF_WIDTH_DEG ? 'neap' : 'between',
  };
}
