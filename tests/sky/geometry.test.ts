import { Matrix3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { angleBetweenDeg, length, raDecToWorld, rotate } from '../../src/core/vec';
import { bodyOrientation } from '../../src/astro';
import { parallel } from '../../src/render/sky/celestial-grid';
import { nearestOnCircle } from '../../src/render/sky/conditions';
import { withGaps } from '../../src/render/sky/constellations';
import { setAxes } from '../../src/render/sky/lines';
import { ARMS, armRadius, buildGalaxy, ORION_SPUR, SUN_RADIUS } from '../../src/render/sky/galaxy-model';

describe('lines on the sphere', () => {
  it('shortens constellation lines at both ends', () => {
    const a = raDecToWorld(80, 10), b = raDecToWorld(90, 10);
    const [p, q] = withGaps(a, b);
    expect(angleBetweenDeg(a, p)).toBeCloseTo(0.7, 1);
    expect(angleBetweenDeg(q, b)).toBeCloseTo(0.7, 1);
    const near = raDecToWorld(80.5, 10);
    const [s, t] = withGaps(a, near);
    expect(angleBetweenDeg(s, t)).toBeGreaterThan(0.45 * angleBetweenDeg(a, near));
  });
  it('closes circles', () => {
    const circle = parallel(30);
    expect(angleBetweenDeg(circle[0], circle[circle.length - 1])).toBeLessThan(1e-9);
    for (const p of circle) expect(length(p)).toBeCloseTo(1);
  });
  it('finds the nearest point on a great circle', () => {
    const pole = raDecToWorld(0, 90);
    expect(angleBetweenDeg(nearestOnCircle(pole, raDecToWorld(123, 40)), raDecToWorld(123, 0))).toBeLessThan(1e-5);
  });
  it('maps axes to matrix columns', () => {
    const m = setAxes(new Matrix3(), [1, 2, 3], [4, 5, 6], [7, 8, 9]);
    expect(new Vector3(0, 1, 0).applyMatrix3(m).toArray()).toEqual([4, 5, 6]);
  });
});

describe('star trails', () => {
  // Same turn as in the trail shader: the ground pattern of a star `hours` ago, drawn on today's sky.
  it('turn the right way round the pole of the Earth', () => {
    const now = Date.UTC(2025, 0, 15, 21), hours = 5;
    const before = now - hours * 3_600_000;
    const star = raDecToWorld(100, 25);
    const qNow = bodyOrientation('earth', now), qBefore = bodyOrientation('earth', before);
    const inverse = (q: typeof qNow) => [-q[0], -q[1], -q[2], q[3]] as const;
    const expected = rotate(qNow, rotate(inverse(qBefore), star));
    const pole = new Vector3(...rotate(qNow, [0, 1, 0]));
    const turned = new Vector3(...star).applyAxisAngle(pole, (hours / 23.9345) * 2 * Math.PI);
    expect(angleBetweenDeg(expected, [turned.x, turned.y, turned.z])).toBeLessThan(0.01);
  });
});

describe('galaxy model', () => {
  const galaxy = buildGalaxy();
  it('puts the Sun in the Orion Spur, between two main arms', () => {
    expect(armRadius(ORION_SPUR, 0)).toBeCloseTo(SUN_RADIUS, 0);
    const crossings = ARMS.map((arm) => armRadius(arm, 0)).sort((a, b) => a - b);
    expect(crossings.some((r) => r < SUN_RADIUS - 2)).toBe(true);
    expect(crossings.some((r) => r > SUN_RADIUS + 2)).toBe(true);
  });
  it('is finite, repeatable and about 100 000 light years across', () => {
    expect(galaxy.positions.every(Number.isFinite)).toBe(true);
    expect(galaxy.positions.slice(0, 30)).toEqual(buildGalaxy().positions.slice(0, 30));
    let inside = 0;
    for (let i = 0; i < galaxy.count; i++) if (Math.hypot(galaxy.positions[i * 3], galaxy.positions[i * 3 + 2]) < 51) inside++;
    expect(inside / galaxy.count).toBeGreaterThan(0.97);
  });
});
