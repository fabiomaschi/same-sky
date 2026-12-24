import { describe, expect, it } from 'vitest';
import { BODIES, bodyOrientation, bodyPosition, skyPosition, surfaceFrame } from '../../src/astro';
import { angleBetweenDeg, cross, dot, latLonToBody, length, normalize, rotate, scale, sub } from '../../src/core/vec';
import type { OrbitView, Quat, SurfaceView, Vec3, Viewpoint } from '../../src/core/types';
import { cameraPose, isUsablePose, LIMITS, lookAngles, orbitViewFrom, wrapDeg, zoomOrbit } from '../../src/render/camera';
import { GALACTIC_CENTRE_KM, GALACTIC_NORTH } from '../../src/render/galaxy-frame';

const T = Date.UTC(2026, 7, 12, 17, 46);
const forward = (q: Quat): Vec3 => rotate(q, [0, 0, -1]);
const up = (q: Quat): Vec3 => rotate(q, [0, 1, 0]);
const right = (q: Quat): Vec3 => rotate(q, [1, 0, 0]);
const orbit = (patch: Partial<OrbitView> = {}): OrbitView => ({
  kind: 'orbit', target: 'earth', distanceKm: 40_000, azimuthDeg: 0, elevationDeg: 0, frame: 'inertial', fovDeg: 45, ...patch,
});
const zurich = (patch: Partial<SurfaceView> = {}): SurfaceView => ({
  kind: 'surface', body: 'earth', latDeg: 47.37, lonDeg: 8.54, placeName: 'Zurich', lookAzDeg: 0, lookAltDeg: 0, fovDeg: 60, ...patch,
});
const expectRotation = (q: Quat): void => {
  expect(Math.hypot(...q)).toBeCloseTo(1, 9);
  expect(dot(cross(right(q), up(q)), scale(forward(q), -1))).toBeCloseTo(1, 9);
};

describe('orbit views', () => {
  it('looks at the target from the right distance, in every frame', () => {
    for (const frame of ['inertial', 'sun', 'body'] as const) {
      for (const [azimuthDeg, elevationDeg] of [[0, 0], [123, 40], [-70, -89], [10, 90], [200, -90]]) {
        const pose = cameraPose(orbit({ frame, azimuthDeg, elevationDeg }), T);
        const toEarth = sub(bodyPosition('earth', T), pose.positionKm);
        expect(length(toEarth)).toBeCloseTo(40_000, 3);
        expect(angleBetweenDeg(forward(pose.orientation), toEarth)).toBeLessThan(1e-4);
        expectRotation(pose.orientation);
      }
    }
  });
  it('inertial: azimuth 0 is +X, 90 is -Z, ecliptic north is up', () => {
    const at = (azimuthDeg: number): Vec3 =>
      normalize(sub(cameraPose(orbit({ azimuthDeg }), T).positionKm, bodyPosition('earth', T)));
    expect(angleBetweenDeg(at(0), [1, 0, 0])).toBeLessThan(1e-4);
    expect(angleBetweenDeg(at(90), [0, 0, -1])).toBeLessThan(1e-4);
    expect(up(cameraPose(orbit(), T).orientation)[1]).toBeCloseTo(1, 9);
  });
  it('sun: azimuth 0 has the Sun behind the camera at any date', () => {
    for (const month of [0, 3, 6, 9]) {
      const t = Date.UTC(2025, month, 5), earth = bodyPosition('earth', t);
      const pose = cameraPose(orbit({ frame: 'sun' }), t);
      expect(angleBetweenDeg(sub(pose.positionKm, earth), scale(earth, -1))).toBeLessThan(0.01);
    }
  });
  it('body: azimuth is longitude and elevation is latitude', () => {
    const pose = cameraPose(orbit({ frame: 'body', azimuthDeg: 8.54, elevationDeg: 47.37 }), T);
    const overhead = rotate(bodyOrientation('earth', T), latLonToBody(47.37, 8.54));
    expect(angleBetweenDeg(sub(pose.positionKm, bodyPosition('earth', T)), overhead)).toBeLessThan(1e-4);
  });
  it('can be recovered from a camera position', () => {
    for (const frame of ['inertial', 'sun', 'body'] as const) {
      const view = orbit({ target: 'moon', distanceKm: 9000, frame, azimuthDeg: -140, elevationDeg: 33 });
      const back = orbitViewFrom(cameraPose(view, T).positionKm, 'moon', frame, 45, T);
      expect(back.distanceKm).toBeCloseTo(9000, 2);
      expect(back.azimuthDeg).toBeCloseTo(-140, 4);
      expect(back.elevationDeg).toBeCloseTo(33, 4);
    }
  });
  it('zooms by altitude and never enters the ground', () => {
    expect(zoomOrbit(orbit(), 0.5).distanceKm).toBeCloseTo(6378 + (40_000 - 6378) / 2, -1);
    const low = zoomOrbit(orbit(), 1e-9).distanceKm / BODIES.earth.radiusKm;
    expect(low).toBeCloseTo(1 + LIMITS.orbitMinAltitude, 6);
    expect(zoomOrbit(orbit(), 1e12).distanceKm).toBeLessThan(LIMITS.orbitMaxKm * 1.01);
  });
});

describe('surface views', () => {
  const ground = surfaceFrame('earth', 47.37, 8.54, T);
  it('looks along compass azimuth and altitude, upright', () => {
    const look = (lookAzDeg: number, lookAltDeg: number): Quat => cameraPose(zurich({ lookAzDeg, lookAltDeg }), T).orientation;
    expect(angleBetweenDeg(forward(look(0, 0)), ground.north)).toBeLessThan(1e-5);
    expect(angleBetweenDeg(forward(look(90, 0)), ground.east)).toBeLessThan(1e-5);
    // Facing north, east is on the right.
    expect(angleBetweenDeg(right(look(0, 30)), ground.east)).toBeLessThan(1e-5);
    for (const az of [0, 77, 200]) expect(dot(right(look(az, 50)), ground.up)).toBeCloseTo(0, 9);
  });
  it('stays well defined at the zenith and nadir', () => {
    for (const lookAltDeg of [90, -90]) {
      const { orientation } = cameraPose(zurich({ lookAzDeg: 180, lookAltDeg }), T);
      expectRotation(orientation);
      expect(angleBetweenDeg(forward(orientation), scale(ground.up, Math.sign(lookAltDeg)))).toBeLessThan(1e-5);
      expect(angleBetweenDeg(right(orientation), scale(ground.east, -1))).toBeLessThan(1e-5);
    }
  });
  it('stands on the ground, at eye height', () => {
    const { positionKm, surface } = cameraPose(zurich(), T);
    expect(length(sub(positionKm, ground.positionKm))).toBeCloseTo(0.002, 4);
    expect(surface?.body).toBe('earth');
  });
  it('tracks a body and agrees with its position in the sky', () => {
    const view = zurich({ track: 'moon', lookAzDeg: 5 });
    const pose = cameraPose(view, T);
    expect(angleBetweenDeg(forward(pose.orientation), sub(bodyPosition('moon', T), pose.positionKm))).toBeLessThan(1e-4);
    const sky = skyPosition('moon', view, T), look = lookAngles(view, T);
    expect(wrapDeg(look.lookAzDeg - sky.azDeg)).toBeCloseTo(0, 6);
    expect(look.lookAltDeg).toBeCloseTo(sky.altDeg, 6);
  });
  it('works on the Moon, where the Earth hangs still', () => {
    const view = zurich({ body: 'moon', latDeg: 0.67, lonDeg: 23.47, track: 'earth' });
    const a = lookAngles(view, T), b = lookAngles(view, T + 6 * 3_600_000);
    expect(a.lookAltDeg).toBeGreaterThan(50);
    expect(Math.abs(a.lookAltDeg - b.lookAltDeg)).toBeLessThan(5);
  });
});

describe('other views', () => {
  it('free: uses position and orientation as they are', () => {
    const view: Viewpoint = { kind: 'free', positionKm: [1, 2, 3], orientation: [0, 0, 0, 1], fovDeg: 50 };
    expect(cameraPose(view, T)).toEqual({ positionKm: [1, 2, 3], orientation: [0, 0, 0, 1], fovDeg: 50, surface: null });
  });
  it('galaxy: circles the galactic centre with galactic north up', () => {
    const pose = cameraPose({ kind: 'galaxy', distanceLy: 100_000, azimuthDeg: 30, elevationDeg: 25, fovDeg: 45 }, T);
    expect(angleBetweenDeg(forward(pose.orientation), sub(GALACTIC_CENTRE_KM, pose.positionKm))).toBeLessThan(1e-4);
    expect(dot(up(pose.orientation), GALACTIC_NORTH)).toBeCloseTo(Math.cos(25 * Math.PI / 180), 6);
  });
  it('recognises impossible views', () => {
    expect(isUsablePose(cameraPose(orbit(), T))).toBe(true);
    expect(isUsablePose(cameraPose(orbit({ distanceKm: NaN }), T))).toBe(false);
    expect(isUsablePose(cameraPose(orbit({ fovDeg: 0 }), T))).toBe(false);
  });
});
