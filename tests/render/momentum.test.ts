import { describe, expect, it } from 'vitest';
import type { Viewpoint } from '../../src/core/types';
import { Momentum } from '../../src/render/momentum';

const view = (azimuthDeg: number): Viewpoint =>
  ({ kind: 'orbit', target: 'earth', distanceKm: 1e5, azimuthDeg, elevationDeg: 0, frame: 'sun', fovDeg: 45 });

describe('Momentum', () => {
  it('hands out everything it was given, bit by bit, then rests', () => {
    const m = new Momentum();
    m.add({ dx: 100, zoom: 1 });
    let dx = 0, frames = 0;
    for (let step = m.take(0.3); step; step = m.take(0.3)) { dx += step.dx; frames++; }
    expect(dx).toBeCloseTo(100, 0);
    expect(frames).toBeGreaterThan(5);
    expect(frames).toBeLessThan(40);
  });
  it('survives its own changes of the view but not those of others', () => {
    const m = new Momentum(), a = view(1), b = view(2);
    m.attach(a);
    m.add({ dx: 100 });
    m.carryOn(b);
    m.attach(b);
    expect(m.take(0.5)?.dx).toBe(50);
    m.attach(view(2));
    expect(m.take(0.5)).toBeNull();
  });
});
