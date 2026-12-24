import { describe, expect, it } from 'vitest';
import { bodyPosition, tideState } from '../../src/astro';
import type { Vec3 } from '../../src/core/types';
import { dot, length, normalize, sub } from '../../src/core/vec';
import { EXAGGERATION, MOON_CREST, tideShape, waterHeight } from '../../src/render/solid/tide-shape';

const DAY = 86_400_000, START = Date.UTC(2026, 0, 1);
const DAYS = Array.from({ length: 73 }, (_, i) => START + i * 5 * DAY);

describe('the drawn tide', () => {
  it('raises a Moon-only ocean by 36 cm below the Moon', () => {
    expect(MOON_CREST * 6_378_137).toBeCloseTo(0.36, 2);
  });

  it('is as strong as tideState says, from high to low water', () => {
    for (const time of DAYS) {
      const shape = tideShape(time), range = waterHeight(shape, shape.high) - waterHeight(shape, shape.low);
      // tideState measures the angle along the ecliptic; the Moon strays up to 5 degrees from it.
      expect(range / (1.5 * MOON_CREST * EXAGGERATION) / tideState(time).combined).toBeCloseTo(1, 1);
    }
  });

  it('has its tops and hollows where they are marked', () => {
    for (const time of DAYS) {
      const shape = tideShape(time), high = waterHeight(shape, shape.high);
      expect(length(shape.high)).toBeCloseTo(1, 9);
      expect(dot(shape.high, shape.low)).toBeCloseTo(0, 9);
      for (let i = 0; i < 400; i++) {
        const y = 1 - 2 * (i + 0.5) / 400, r = Math.sqrt(1 - y * y), a = i * 2.39996;
        const place: Vec3 = [r * Math.cos(a), y, r * Math.sin(a)];
        expect(waterHeight(shape, place)).toBeLessThanOrEqual(high + 1e-9);
      }
    }
  });

  it('never dives below the ground, which is 0.18 radii down', () => {
    for (let time = START; time < START + 19 * 365 * DAY; time += 1.3 * DAY) {
      const shape = tideShape(time);
      expect(shape.moon.crest / 2 + shape.sun.crest / 2).toBeLessThan(0.18);
    }
  });

  it('points at the real Moon', () => {
    const time = DAYS[7], { moon } = tideShape(time);
    expect(dot(moon.towards, normalize(sub(bodyPosition('moon', time), bodyPosition('earth', time))))).toBeCloseTo(1, 12);
  });
});
