import { describe, expect, it } from 'vitest';
import { BODIES, bodyPosition } from '../../src/astro';
import { length, sub } from '../../src/core/vec';
import { BODY_IDS, type Viewpoint } from '../../src/core/types';
import { cameraPose, type Pose } from '../../src/render/camera';
import { blendViews, flightPose, focusOf, slerp, zoomPath } from '../../src/render/flight';
import { portraitOf } from '../../src/render/navigate';

const T = Date.UTC(2025, 2, 20);
const place = (latDeg: number, lonDeg: number): Viewpoint =>
  ({ kind: 'surface', body: 'earth', latDeg, lonDeg, placeName: '', lookAzDeg: 180, lookAltDeg: 20, fovDeg: 60 });
const fly = (from: Viewpoint, to: Viewpoint, e: number): Pose =>
  flightPose(cameraPose(from, T), focusOf(from, T), cameraPose(to, T), focusOf(to, T), e, T);
const lowest = (p: Pose): number =>
  Math.min(...BODY_IDS.map((id) => length(sub(p.positionKm, bodyPosition(id, T))) / BODIES[id].radiusKm));

const TRIPS: Record<string, [Viewpoint, Viewpoint]> = {
  'Earth to Saturn': [portraitOf('earth'), portraitOf('saturn')],
  'Sun to Moon': [portraitOf('sun'), portraitOf('moon')],
  'space to Zurich': [portraitOf('earth'), place(47.4, 8.5)],
  'Zurich to Sydney': [place(47.4, 8.5), place(-33.9, 151.2)],
  'Zurich to Jupiter': [place(47.4, 8.5), portraitOf('jupiter')],
  'free camera to Mars': [{ kind: 'free', positionKm: [2e8, 3e7, 1e8], orientation: [0, 0.6, 0, 0.8], fovDeg: 60 }, portraitOf('mars')],
};

describe('flights', () => {
  for (const [name, [from, to]] of Object.entries(TRIPS)) {
    it(`${name}: starts and ends exactly, continuously, without touching the ground`, () => {
      const a = cameraPose(from, T), b = cameraPose(to, T);
      const near = fly(from, to, 1e-6), end = fly(from, to, 1 - 1e-6);
      const closeness = (p: Pose, q: Pose): number =>
        length(sub(p.positionKm, q.positionKm)) / Math.max(length(sub(q.positionKm, bodyPosition(focusOf(q === a ? from : to, T), T))), 1);
      expect(closeness(near, a)).toBeLessThan(1e-3);
      expect(closeness(end, b)).toBeLessThan(1e-3);
      let previous = a;
      for (let i = 1; i <= 200; i++) {
        const pose = fly(from, to, i / 200);
        expect(pose.positionKm.every(Number.isFinite)).toBe(true);
        expect(lowest(pose)).toBeGreaterThan(0.996); // the poles are a little closer to the centre
        // The camera never jerks round.
        const q = previous.orientation, r = pose.orientation;
        const cos = Math.min(1, Math.abs(q[0] * r[0] + q[1] * r[1] + q[2] * r[2] + q[3] * r[3]));
        expect(2 * Math.acos(cos) * 180 / Math.PI).toBeLessThan(6);
        previous = pose;
      }
    });
  }

  it('zooms out to cross a gap and in again', () => {
    const path = zoomPath(1e9, 3e4, 3e5);
    expect(path.at(0).distance).toBeCloseTo(3e4, 0);
    expect(path.at(1).distance / 3e5).toBeCloseTo(1, 6);
    expect(path.at(0).moved).toBeCloseTo(0, 9);
    expect(path.at(1).moved).toBeCloseTo(1, 9);
    expect(path.at(0.5).distance).toBeGreaterThan(1e8);
  });
  it('without a gap the distance changes by equal factors', () => {
    const path = zoomPath(0, 100, 10_000);
    expect(path.at(0.5).distance).toBeCloseTo(1000, 6);
  });
  it('turning the head takes the short way round', () => {
    const at = (lookAzDeg: number): Viewpoint => ({ ...place(10, 10), lookAzDeg } as Viewpoint);
    expect(blendViews(at(350), at(10), 0.5, T)).toMatchObject({ kind: 'surface', lookAzDeg: 360 });
    expect(blendViews(at(350), place(11, 10), 0.5, T)).toBeNull();
  });
  it('slerp takes the short way and stays a rotation', () => {
    const q = slerp([0, 0, 0, 1], [0, 0, 0, -1], 0.5);
    expect(Math.abs(q[3])).toBeCloseTo(1, 9);
  });
});
