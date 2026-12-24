import { expect, it } from 'vitest';
import { loadTideRecord } from '../../src/data';
import { fetchFromDisk } from './public-fetch';

it('holds a year of tides measured at Boston', async () => {
  fetchFromDisk();
  const { station, latDeg, lonDeg, days } = await loadTideRecord();
  expect(station).toBe('Boston');
  expect([Math.round(latDeg), Math.round(lonDeg)]).toEqual([42, -71]);
  expect(days).toHaveLength(365);
  expect(new Date(days[0]!.ms).toISOString()).toBe('2025-01-01T12:00:00.000Z');
  expect(new Date(days.at(-1)!.ms).toISOString()).toBe('2025-12-31T12:00:00.000Z');

  const ranges = days.flatMap(({ rangeM }) => (rangeM === null ? [] : [rangeM]));
  expect(ranges.length).toBeGreaterThan(350);
  expect(Math.min(...ranges)).toBeGreaterThan(1);
  expect(Math.max(...ranges)).toBeLessThan(5);
  // NOAA gives a mean range of 2.9 m for this gauge.
  const mean = ranges.reduce((sum, range) => sum + range) / ranges.length;
  expect(mean).toBeGreaterThan(2.7);
  expect(mean).toBeLessThan(3.1);
});
