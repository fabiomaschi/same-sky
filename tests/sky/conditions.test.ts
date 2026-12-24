import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { BODIES, bodyPosition } from '../../src/astro';
import { defaultState } from '../../src/core/store';
import { add, normalize, scale } from '../../src/core/vec';
import type { FrameContext } from '../../src/render/layer';
import { skyConditions } from '../../src/render/sky/conditions';

const timeMs = Date.UTC(2026, 5, 21, 12);
const earth = bodyPosition('earth', timeMs);

/** A camera in flight, at a height above the point where the Sun is overhead (1) or underfoot (-1). */
const inFlight = (heightKm: number, side: 1 | -1): FrameContext => {
  const state = defaultState();
  const cameraKm = add(earth, scale(normalize(earth), -side * (BODIES.earth.radiusKm + heightKm)));
  return {
    timeMs, cameraKm, layers: state.layers, camera: new PerspectiveCamera(55), width: 800, height: 600, pixelRatio: 1, bodyScale: 1,
    pane: { id: 'x', view: { kind: 'free', positionKm: cameraKm, orientation: [0, 0, 0, 1], fovDeg: 55 } },
    surface: null,
  };
};

describe('sky during a flight', () => {
  it('loses its stars on the way down into daylight', () => {
    expect(skyConditions(inFlight(400, 1)).darkness).toBe(1);
    expect(skyConditions(inFlight(0.01, 1)).darkness).toBeLessThan(0.01);
    expect(skyConditions(inFlight(0.01, 1)).milkyWay).toBeLessThan(0.01);
    expect(skyConditions(inFlight(0.01, 1)).limitingMagnitude).toBeLessThan(-3);
  });
  it('keeps them on the way down into the night', () => {
    const space = skyConditions(inFlight(400, -1)), ground = skyConditions(inFlight(0.01, -1));
    expect(ground.darkness).toBeCloseTo(space.darkness);
    expect(ground.limitingMagnitude).toBeCloseTo(space.limitingMagnitude);
  });
});
