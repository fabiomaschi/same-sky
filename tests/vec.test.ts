import { describe, expect, it } from 'vitest';
import { conjugate, latLonToBody, multiply, quatFromAxes, raDecToWorld, rotate } from '../src/core/vec';
import type { Vec3 } from '../src/core/types';

const close = (a: readonly number[], b: readonly number[], digits = 9) =>
  a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, digits));

describe('vector conventions', () => {
  it('builds quaternions from axes, in every branch', () => {
    const cases: [Vec3, Vec3, Vec3][] = [
      [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[1, 0, 0], [0, -1, 0], [0, 0, -1]],
      [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[-1, 0, 0], [0, -1, 0], [0, 0, 1]],
      [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
    ];
    for (const [x, y, z] of cases) {
      const q = quatFromAxes(x, y, z);
      close(rotate(q, [1, 0, 0]), x); close(rotate(q, [0, 1, 0]), y); close(rotate(q, [0, 0, 1]), z);
      close(multiply(q, conjugate(q)), [0, 0, 0, 1]);
    }
  });
  it('maps the sky to the world frame', () => {
    close(raDecToWorld(0, 0), [1, 0, 0]);                 // vernal equinox
    close(raDecToWorld(270, 66.5607089), [0, 1, 0], 7);   // ecliptic north pole
    close(raDecToWorld(90, 23.4392911), [0, 0, -1], 7);   // June solstice
  });
  it('maps latitude and longitude to the body frame', () => {
    close(latLonToBody(90, 0), [0, 1, 0]); close(latLonToBody(0, 0), [1, 0, 0]);
    close(latLonToBody(0, 90), [0, 0, -1]);
  });
});
