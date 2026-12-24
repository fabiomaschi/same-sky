/**
 * Wall-clock arithmetic in any IANA time zone, on top of Intl (which knows every daylight-saving
 * rule), so the app needs no date library.
 */
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** One turn of the Earth relative to the stars: about 4 minutes shorter than a day. */
export const SIDEREAL_DAY = 86_164_090.5;

/** What a clock and a calendar on the wall show. Months count from 1. */
export interface WallTime {
  year: number; month: number; day: number;
  hour: number; minute: number; second: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(zone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    formatters.set(zone, formatter);
  }
  return formatter;
}

export function toWallTime(ms: number, zone: string): WallTime {
  const wall: WallTime = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
  for (const { type, value } of partsFormatter(zone).formatToParts(ms)) {
    if (type in wall) wall[type as keyof WallTime] = Number(value);
  }
  return wall;
}

const asIfUtc = (w: WallTime): number => Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);

/** How far the local clock is ahead of UTC at this instant. */
export function zoneOffsetMs(ms: number, zone: string): number {
  return asIfUtc(toWallTime(ms, zone)) - Math.floor(ms / SECOND) * SECOND;
}

/**
 * The instant at which clocks in `zone` show `wall`. Fields may overflow (day 32 = next month).
 * When clocks go back a wall time happens twice: the first one is returned. When they go forward
 * some wall times never happen: the result is then shifted by the skipped amount, as phones do.
 */
export function fromWallTime(wall: WallTime, zone: string): number {
  const naive = asIfUtc(wall);
  const offsetBefore = zoneOffsetMs(naive - DAY, zone);
  const offsetAfter = zoneOffsetMs(naive + DAY, zone);
  const first = naive - offsetBefore;
  if (zoneOffsetMs(first, zone) === offsetBefore) return first;
  const second = naive - offsetAfter;
  return zoneOffsetMs(second, zone) === offsetAfter ? second : first;
}

/** Start of the local day containing `ms`, and of the next one. 23 to 25 hours apart. */
export function dayBounds(ms: number, zone: string): { start: number; end: number } {
  const midnight = { ...toWallTime(ms, zone), hour: 0, minute: 0, second: 0 };
  return {
    start: fromWallTime(midnight, zone),
    end: fromWallTime({ ...midnight, day: midnight.day + 1 }, zone),
  };
}

/** Same clock time, n days later. */
export function addDays(ms: number, zone: string, n: number): number {
  const wall = toWallTime(ms, zone);
  return fromWallTime({ ...wall, day: wall.day + n }, zone);
}

const daysInMonth = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Same clock time and day, n months later; 31 January + 1 month = last day of February. */
export function addMonths(ms: number, zone: string, n: number): number {
  const wall = toWallTime(ms, zone);
  const months = wall.year * 12 + wall.month - 1 + n;
  const year = Math.floor(months / 12);
  const month = months - year * 12 + 1;
  return fromWallTime({ ...wall, year, month, day: Math.min(wall.day, daysInMonth(year, month)) }, zone);
}

export const daysInYear = (year: number): number => (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;

/** 1 = 1 January. */
export function dayOfYear(ms: number, zone: string): number {
  const { year, month, day } = toWallTime(ms, zone);
  return (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / DAY + 1;
}

/** Move to another day of the same year, keeping the clock time. */
export function withDayOfYear(ms: number, zone: string, n: number): number {
  return fromWallTime({ ...toWallTime(ms, zone), month: 1, day: n }, zone);
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** Values for <input type="date"> and <input type="time">. */
export function toInputValues(ms: number, zone: string): { date: string; time: string } {
  const w = toWallTime(ms, zone);
  return { date: `${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)}`, time: `${pad(w.hour)}:${pad(w.minute)}` };
}

/** Null when a field is empty or malformed, which browsers report as ''. */
export function fromInputValues(date: string, time: string, zone: string): number | null {
  const d = /^(\d{4,6})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})(?::(\d{2}))?/.exec(time);
  if (!d || !t) return null;
  return fromWallTime({
    year: Number(d[1]), month: Number(d[2]), day: Number(d[3]),
    hour: Number(t[1]), minute: Number(t[2]), second: Number(t[3] ?? 0),
  }, zone);
}

/** "UTC", "UTC+1", "UTC−3:30". */
export function offsetLabel(ms: number, zone: string): string {
  const minutes = Math.round(zoneOffsetMs(ms, zone) / MINUTE);
  if (minutes === 0) return 'UTC';
  const abs = Math.abs(minutes);
  const rest = abs % 60;
  return `UTC${minutes < 0 ? '−' : '+'}${Math.floor(abs / 60)}${rest ? `:${pad(rest)}` : ''}`;
}
