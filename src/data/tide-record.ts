import { fetchJson } from './assets';

/** What a tide gauge measured: how much the water rose and fell, day by day for one year. */
export interface TideRecord {
  station: string;
  latDeg: number;
  lonDeg: number;
  /** `ms` is noon UTC of the day. `rangeM`: high water minus low water in metres, null when the gauge was out of order. */
  days: { ms: number; rangeM: number | null }[];
}

interface TideFile { station: string; latDeg: number; lonDeg: number; firstDay: number; rangesM: (number | null)[] }

const DAY_MS = 86_400_000;
let record: Promise<TideRecord> | undefined;

/** Boston, 2025. Loaded once and shared: treat the result as read-only. */
export function loadTideRecord(): Promise<TideRecord> {
  record ??= fetchJson<TideFile>('data/tides.json')
    .then(({ station, latDeg, lonDeg, firstDay, rangesM }) => ({
      station, latDeg, lonDeg, days: rangesM.map((rangeM, i) => ({ ms: firstDay + i * DAY_MS, rangeM })),
    }))
    .catch((error: unknown) => {
      record = undefined; // let the next call try again
      throw error;
    });
  return record;
}
