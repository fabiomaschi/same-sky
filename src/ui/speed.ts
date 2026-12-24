import { formatNumber } from './format';
import { S } from './strings';

/** Simulated seconds per real second. A month is an average one. */
export const SPEEDS = [1, 60, 600, 3600, 21_600, 86_400, 604_800, 2_629_800] as const;

/** Steps of exactly one month, week, day, hour and minute per second. */
const SINGLE_UNITS = [7, 6, 5, 3, 1] as const;
const rounded = (value: number): string => formatNumber(Number(value.toPrecision(2)));

/** Index of the step closest to a rate, judged by ratio. Tours may use rates in between. */
export function nearestSpeed(rate: number): number {
  const target = Math.log(Math.max(Math.abs(rate), 1e-3));
  let best = 0;
  SPEEDS.forEach((speed, i) => {
    if (Math.abs(Math.log(speed) - target) < Math.abs(Math.log(SPEEDS[best]!) - target)) best = i;
  });
  return best;
}

/** One step faster (+1) or slower (-1), keeping the direction of time. */
export function changeSpeed(rate: number, step: 1 | -1): number {
  const index = Math.min(SPEEDS.length - 1, Math.max(0, nearestSpeed(rate) + step));
  return SPEEDS[index]! * (rate < 0 ? -1 : 1);
}

/** Direction is shown by its own button, so it is not part of the label. */
export function speedLabel(rate: number, short = false): string {
  const abs = Math.abs(rate);
  const index = SPEEDS.findIndex((speed) => speed === abs);
  if (index >= 0) return (short ? S.time.speedsShort : S.time.speeds)[index]!;
  // Tours use rates in between, such as "1.6 weeks/s". Their unit comes from the step that stands for one of it.
  const base = SINGLE_UNITS.find((i) => abs >= SPEEDS[i]!);
  if (base === undefined) return S.time.perSecond(`${rounded(abs)} ${S.units.second}`);
  return `${rounded(abs / SPEEDS[base]!)} ${S.time.speedsShort[base]!.replace(/^1\s/, '')}`;
}
