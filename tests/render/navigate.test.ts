import { describe, expect, it } from 'vitest';
import { BODIES, bodyPosition } from '../../src/astro';
import { add, length, sub } from '../../src/core/vec';
import type { FreeView, SurfaceView } from '../../src/core/types';
import { LIMITS } from '../../src/render/camera';
import { drag, glide, portraitOf, zoom } from '../../src/render/navigate';
import { paneAt, paneRects } from '../../src/render/panes';
import { project, type Projection } from '../../src/render/labels';

const T = Date.UTC(2025, 5, 1);
const surface: SurfaceView = {
  kind: 'surface', body: 'earth', latDeg: 0, lonDeg: 0, placeName: '', lookAzDeg: 10, lookAltDeg: 80, fovDeg: 60,
};

describe('dragging', () => {
  it('grabs the sky: pulling right looks left, pulling down looks up', () => {
    expect(drag({ ...surface, lookAltDeg: 0 }, 100, 50, 0.1, T)).toMatchObject({ lookAzDeg: 0, lookAltDeg: 5 });
    expect(drag(surface, 0, 1000, 0.1, T)).toMatchObject({ lookAltDeg: 90 });
  });
  it('releases a tracked body without a jump', () => {
    const view = drag({ ...surface, track: 'sun' }, 0, 0, 0.1, T) as SurfaceView;
    expect(view.track).toBeUndefined();
    expect(view.lookAzDeg).not.toBeCloseTo(10, 1);
  });
  it('turns the globe with the hand', () => {
    const view = portraitOf('earth');
    const turned = drag(view, 10, 10, 0.06, T);
    expect(turned).toMatchObject({ kind: 'orbit' });
    if (turned.kind !== 'orbit') return;
    expect(turned.azimuthDeg).toBeLessThan(view.azimuthDeg);
    expect(turned.elevationDeg).toBeGreaterThan(view.elevationDeg);
  });
});

describe('zooming and flying', () => {
  it('keeps the field of view of a telescope within limits', () => {
    expect(zoom(surface, 1e-6)).toMatchObject({ fovDeg: LIMITS.surfaceFovDeg[0] });
    expect(zoom(surface, 1e6)).toMatchObject({ fovDeg: LIMITS.surfaceFovDeg[1] });
  });
  it('does not fly into the ground', () => {
    const earth = bodyPosition('earth', T), r = BODIES.earth.radiusKm;
    let view: FreeView = { kind: 'free', positionKm: add(earth, [0, 0, 3 * r]), orientation: [0, 0, 0, 1], fovDeg: 45 };
    for (let i = 0; i < 100; i++) view = glide(view, [0, 0, -0.2], T);
    expect(length(sub(view.positionKm, earth)) / r).toBeGreaterThan(1.039);
  });
});

describe('panes', () => {
  it('puts columns side by side, and on top of each other on a phone', () => {
    const wide = paneRects('columns', 3, 1281, 700), tall = paneRects('columns', 3, 400, 800);
    expect(wide.map((r) => r.height)).toEqual([700, 700, 700]);
    expect(wide[2].x + wide[2].width).toBe(1281);
    expect(tall.map((r) => r.width)).toEqual([400, 400, 400]);
    expect(tall[2].y + tall[2].height).toBe(800);
    for (let i = 1; i < 3; i++) expect(wide[i].x).toBeGreaterThanOrEqual(wide[i - 1].x + wide[i - 1].width);
  });
  it('keeps the inset inside and clear of the bottom bar', () => {
    for (const [w, h] of [[1440, 900], [390, 844], [844, 390]]) {
      const [main, inset] = paneRects('inset', 2, w, h);
      expect(main).toEqual({ x: 0, y: 0, width: w, height: h });
      expect(inset.x).toBeGreaterThan(0);
      expect(inset.y).toBeGreaterThan(0);
      expect(inset.y + inset.height).toBeLessThanOrEqual(h - 100);
      expect(paneAt([main, inset], inset.x + 5, inset.y + 5)).toBe(1);
      expect(paneAt([main, inset], 1, 1)).toBe(0);
    }
  });
  it('shows a single pane when there is nothing to put next to it', () => {
    expect(paneRects('inset', 1, 800, 600)).toHaveLength(1);
    expect(paneRects('single', 3, 800, 600)).toHaveLength(1);
  });
});

describe('projection', () => {
  const p: Projection = { rect: { x: 100, y: 0, width: 400, height: 200 }, orientation: [0, 0, 0, 1], fovDeg: 90 };
  it('maps directions to pixels', () => {
    expect(project(p, [0, 0, -1])).toEqual([300, 100]);
    const [x, y] = project(p, [0.1, 0.1, -0.1 * 10])!;
    expect(x).toBeCloseTo(310, 6);
    expect(y).toBeCloseTo(90, 6);
    expect(project(p, [0, 0, 1])).toBeNull();
  });
});
