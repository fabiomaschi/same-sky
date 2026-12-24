import { S } from './strings';

/** Simulated seconds per real second. A month is an average one. */
export const SPEEDS = [1, 60, 600, 3600, 21_600, 86_400, 604_800, 2_629_800] as const;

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
  const units: [number, string][] = [
    [2_629_800, S.units.month], [604_800, S.units.week], [86_400, S.units.day],
    [3600, S.units.hour], [60, S.units.minute], [1, S.units.second],
  ];
  const [size, unit] = units.find(([s]) => abs >= s) ?? units[units.length - 1]!;
  return S.time.perSecond(`${Number((abs / size).toPrecision(2))} ${unit}`);
}
