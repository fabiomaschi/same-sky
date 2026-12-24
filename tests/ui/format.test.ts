import { describe, expect, it } from 'vitest';
import {
  compassPoint, formatAltitude, formatAngle, formatDistance, formatLatitude, formatLatLon, logScale, parseCoordinate,
} from '../../src/ui/format';
import { changeSpeed, nearestSpeed, SPEEDS, speedLabel } from '../../src/ui/speed';

describe('speed steps', () => {
  it('climbs and descends through all steps and stops at the ends', () => {
    let rate: number = SPEEDS[0];
    for (const expected of SPEEDS.slice(1)) { rate = changeSpeed(rate, 1); expect(rate).toBe(expected); }
    expect(changeSpeed(rate, 1)).toBe(rate);
    expect(changeSpeed(1, -1)).toBe(1);
  });
  it('keeps the direction of time', () => {
    expect(changeSpeed(-60, 1)).toBe(-600);
    expect(changeSpeed(-60, -1)).toBe(-1);
  });
  it('handles rates set by a tour', () => {
    expect(SPEEDS[nearestSpeed(4000)]).toBe(3600);
    expect(speedLabel(-3600)).toBe('1 hour per second');
    expect(speedLabel(7200)).toBe('2 h/s');
    expect(speedLabel(43_200)).toBe('12 h/s');
    expect(speedLabel(1.6 * 604_800)).toBe('1.6 weeks/s');
  });
});

describe('formatting', () => {
  it('rounds distances for people', () => {
    expect(formatDistance(384_400)).toBe('384,400 km');
    expect(formatDistance(149_597_870)).toBe('150 million km');
    expect(formatDistance(4.35e9)).toBe('4.35 billion km');
    expect(formatDistance(9.46e13)).toBe('10 light years');
  });
  it('picks a readable angle unit', () => {
    expect(formatAngle(45)).toBe('45°');
    expect(formatAngle(0.5181)).toBe('31.1′');
    expect(formatAngle(0.005)).toBe('18″');
  });
  it('names directions', () => {
    expect([0, 44, 90, 200, 359, -90].map(compassPoint)).toEqual(['north', 'north-east', 'east', 'south', 'north', 'west']);
    expect(formatAltitude(-0.4)).toBe('0°');
    expect(formatAltitude(-12.3)).toBe('−12°');
  });
  it('writes and reads coordinates', () => {
    expect(formatLatitude(-33.9)).toBe('34° S');
    expect(formatLatitude(0.2)).toBe('Equator');
    expect(formatLatLon(47.37, 8.54)).toBe('47.4° N, 8.5° E');
    expect(parseCoordinate('47.4', 'lat')).toBe(47.4);
    expect(parseCoordinate('-33,9', 'lat')).toBe(-33.9);
    expect(parseCoordinate('33.9 s', 'lat')).toBe(-33.9);
    expect(parseCoordinate('33°51\'S', 'lat')).toBeCloseTo(-33.85);
    expect(parseCoordinate('70° W', 'lon')).toBe(-70);
    for (const bad of ['', 'north', '91', '12 E', '10°75\'']) expect(parseCoordinate(bad, 'lat')).toBeNull();
  });
  it('maps sliders evenly in ratio', () => {
    const scale = logScale(0.3, 100);
    expect(scale.toValue(0)).toBeCloseTo(0.3);
    expect(scale.toValue(1)).toBeCloseTo(100);
    expect(scale.toValue(scale.toFraction(7))).toBeCloseTo(7);
    expect(scale.toFraction(500)).toBe(1);
  });
});
