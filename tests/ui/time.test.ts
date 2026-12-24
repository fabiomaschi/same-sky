import { describe, expect, it } from 'vitest';
import {
  addDays, addMonths, DAY, dayBounds, dayOfYear, daysInYear, fromInputValues, fromWallTime, HOUR,
  offsetLabel, toInputValues, toWallTime, withDayOfYear, type WallTime,
} from '../../src/ui/time';

const iso = (ms: number): string => new Date(ms).toISOString().slice(0, 19) + 'Z';
const wall = (year: number, month: number, day: number, hour = 0, minute = 0, second = 0): WallTime =>
  ({ year, month, day, hour, minute, second });

describe('wall time in a zone', () => {
  it('follows daylight saving', () => {
    expect(toWallTime(Date.UTC(2026, 0, 15, 12), 'Europe/Zurich')).toEqual(wall(2026, 1, 15, 13));
    expect(toWallTime(Date.UTC(2026, 6, 15, 12), 'Europe/Zurich')).toEqual(wall(2026, 7, 15, 14));
    expect(toWallTime(Date.UTC(2026, 0, 15, 12), 'Australia/Sydney')).toEqual(wall(2026, 1, 15, 23));
    expect(toWallTime(Date.UTC(2026, 6, 15, 12), 'Asia/Kathmandu')).toEqual(wall(2026, 7, 15, 17, 45));
  });

  it('writes midnight as hour 0 of the new day', () => {
    expect(toWallTime(Date.UTC(2026, 5, 1), 'UTC')).toEqual(wall(2026, 6, 1));
  });

  it('round-trips every hour of a year, in both hemispheres', () => {
    for (const zone of ['UTC', 'Europe/Zurich', 'Australia/Lord_Howe', 'America/St_Johns']) {
      let repeated = 0;
      for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += HOUR) {
        const back = fromWallTime(toWallTime(t, zone), zone);
        // The hour that happens twice in autumn resolves to its first occurrence.
        if (back !== t) { repeated++; expect(t - back).toBeLessThanOrEqual(HOUR); expect(back).toBeLessThan(t); }
      }
      expect(repeated).toBeLessThanOrEqual(1);
    }
  });

  it('moves a time skipped in spring forward', () => {
    // Zurich, 29 March 2026: clocks jump from 02:00 to 03:00.
    const t = fromWallTime(wall(2026, 3, 29, 2, 30), 'Europe/Zurich');
    expect(iso(t)).toBe('2026-03-29T01:30:00Z');
    expect(toWallTime(t, 'Europe/Zurich')).toEqual(wall(2026, 3, 29, 3, 30));
  });

  it('takes the first of two equal times in autumn', () => {
    expect(iso(fromWallTime(wall(2026, 10, 25, 2, 30), 'Europe/Zurich'))).toBe('2026-10-25T00:30:00Z');
    expect(iso(fromWallTime(wall(2026, 11, 1, 1, 30), 'America/New_York'))).toBe('2026-11-01T05:30:00Z');
  });

  it('copes with the far ends of the supported range', () => {
    for (const t of [Date.UTC(1600, 0, 2, 5), Date.UTC(1850, 5, 1, 5), Date.UTC(2399, 11, 30, 5)]) {
      expect(fromWallTime(toWallTime(t, 'Europe/Zurich'), 'Europe/Zurich')).toBe(t);
    }
  });
});

describe('calendar steps', () => {
  it('knows days of 23 and 25 hours', () => {
    const length = (ms: number): number => { const { start, end } = dayBounds(ms, 'Europe/Zurich'); return (end - start) / HOUR; };
    expect(length(Date.UTC(2026, 2, 29, 12))).toBe(23);
    expect(length(Date.UTC(2026, 9, 25, 12))).toBe(25);
    expect(length(Date.UTC(2026, 5, 1, 12))).toBe(24);
  });

  it('keeps the clock time when stepping days across a change', () => {
    const before = fromWallTime(wall(2026, 3, 28, 22), 'Europe/Zurich');
    const after = addDays(before, 'Europe/Zurich', 1);
    expect(toWallTime(after, 'Europe/Zurich')).toEqual(wall(2026, 3, 29, 22));
    expect(after - before).toBe(DAY - HOUR);
  });

  it('clamps to the end of shorter months', () => {
    const from = fromWallTime(wall(2028, 1, 31, 20), 'UTC');
    expect(iso(addMonths(from, 'UTC', 1))).toBe('2028-02-29T20:00:00Z');
    expect(iso(addMonths(from, 'UTC', -2))).toBe('2027-11-30T20:00:00Z');
    expect(iso(addMonths(from, 'UTC', 12))).toBe('2029-01-31T20:00:00Z');
  });

  it('moves through the year at a constant clock time', () => {
    const t = fromWallTime(wall(2026, 1, 1, 22), 'Europe/Zurich');
    expect(dayOfYear(t, 'Europe/Zurich')).toBe(1);
    const summer = withDayOfYear(t, 'Europe/Zurich', 172);
    expect(toWallTime(summer, 'Europe/Zurich')).toEqual(wall(2026, 6, 21, 22));
    expect(dayOfYear(summer, 'Europe/Zurich')).toBe(172);
    expect([daysInYear(2026), daysInYear(2028), daysInYear(2100)]).toEqual([365, 366, 365]);
  });
});

describe('inputs and labels', () => {
  it('converts input fields both ways', () => {
    const t = Date.UTC(2026, 11, 24, 23, 30);
    expect(toInputValues(t, 'Europe/Zurich')).toEqual({ date: '2026-12-25', time: '00:30' });
    expect(fromInputValues('2026-12-25', '00:30', 'Europe/Zurich')).toBe(t);
    expect(fromInputValues('', '00:30', 'UTC')).toBeNull();
    expect(fromInputValues('2026-12-25', '', 'UTC')).toBeNull();
  });

  it('labels offsets', () => {
    const january = Date.UTC(2026, 0, 1), july = Date.UTC(2026, 6, 1);
    expect(offsetLabel(january, 'Europe/London')).toBe('UTC');
    expect(offsetLabel(july, 'Europe/London')).toBe('UTC+1');
    expect(offsetLabel(january, 'America/St_Johns')).toBe('UTC−3:30');
    expect(offsetLabel(january, 'Asia/Kathmandu')).toBe('UTC+5:45');
  });
});
