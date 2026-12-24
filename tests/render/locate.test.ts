import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../src/core/types';
import { locate } from '../../src/render/locate';

const rect = { x: 100, y: 50, width: 400, height: 200 };
/** Looks along -z, with x to the right and y up. */
const spot = (direction: Vec3, marginPx = 20): ReturnType<typeof locate> =>
  locate({ rect, orientation: [0, 0, 0, 1], fovDeg: 60 }, direction, marginPx);

describe('where is a star in the picture?', () => {
  it('finds what is inside', () => {
    expect(spot([0, 0, -1])).toMatchObject({ inside: true, x: 300, y: 150 });
    const upRight = spot([0.2, 0.1, -1]);
    expect(upRight.inside).toBe(true);
    expect(upRight.x).toBeGreaterThan(300);
    expect(upRight.y).toBeLessThan(150);
  });

  it('points at the edge otherwise, as CSS measures angles', () => {
    const right = spot([1, 0, -0.1]);
    expect(right).toMatchObject({ inside: false, x: 480, y: 150 });
    expect(right.angleDeg).toBeCloseTo(0);
    const below = spot([0, -1, 0]);
    expect(below).toMatchObject({ inside: false, y: 230, angleDeg: 90 });
    expect(below.x).toBeCloseTo(300);
    expect(spot([-1, 1, 0]).angleDeg).toBeCloseTo(-135);
  });

  it('knows which way to turn for something behind', () => {
    const behind = spot([-0.1, 0, 1]);
    expect(behind.inside).toBe(false);
    expect(behind.x).toBeCloseTo(120);
    expect(spot([0, 0, 1]).inside).toBe(false);
  });

  it('keeps the margin all around', () => {
    for (let turn = 0; turn < 360; turn += 7) {
      const a = turn * Math.PI / 180, { x, y, inside } = spot([Math.cos(a), Math.sin(a), 0.2], 30);
      expect(inside).toBe(false);
      expect(x).toBeGreaterThanOrEqual(130 - 1e-6);
      expect(x).toBeLessThanOrEqual(470 + 1e-6);
      expect(y).toBeGreaterThanOrEqual(80 - 1e-6);
      expect(y).toBeLessThanOrEqual(220 + 1e-6);
    }
  });
});
