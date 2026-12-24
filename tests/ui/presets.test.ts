import { describe, expect, it } from 'vitest';
import { bodyPosition, nextMoonPhase, skyPosition } from '../../src/astro';
import { defaultState } from '../../src/core/store';
import type { SimState, Vec3 } from '../../src/core/types';
import { conjugate, DEG, rotate, sub } from '../../src/core/vec';
import { MOON_SITES } from '../../src/data';
import { paneRects } from '../../src/render';
import { cameraPose } from '../../src/render/camera';
import { verticalFov } from '../../src/render/view3d';
import { EARTH_AND_MOON, earthFromMoonSite, LOW_INSET_PX, phasesView, withoutEnlargement } from '../../src/ui/presets';
import { DAY } from '../../src/ui/time';
import { hasLeft, type Destination } from '../../src/ui/visit';

describe('the Earth in the sky of the Moon', () => {
  it('says "always" and "never" only where that holds for years', () => {
    for (const site of MOON_SITES) {
      const altitudes = Array.from({ length: 1200 }, (_, i) =>
        skyPosition('earth', { body: 'moon', ...site }, Date.UTC(2026, 0, 1) + i * 1.3 * DAY).altDeg);
      const rises = Math.max(...altitudes) > 0, sets = Math.min(...altitudes) < 0;
      expect([site.name, earthFromMoonSite(site)]).toEqual([site.name, !rises ? 'never' : sets ? 'sometimes' : 'always']);
    }
  });
});

describe('the Moon phase explainer', () => {
  it.each([[1280, 720], [1366, 768], [1024, 768], [1920, 1080], [390, 844], [768, 1024]])(
    'keeps the Earth and the Moon clear of the inset and the bars at %i x %i', (width, height) => {
      const view = phasesView(width, height);
      const inset = paneRects('inset', 2, width, height)[1]!;
      const insetTop = inset.y - (inset.height < LOW_INSET_PX ? 48 : 0);
      const focal = height / 2 / Math.tan(verticalFov(view, view.fovDeg, width / height) / 2 * DEG);
      const start = nextMoonPhase(0, Date.UTC(2027, 0, 1));
      for (let day = 0; day < 60; day += 0.5) {
        const t = start + day * DAY;
        const pose = cameraPose(view, t);
        const onScreen = (p: Vec3): [number, number] => {
          const [x, y, z] = rotate(conjugate(pose.orientation), sub(p, pose.positionKm));
          return [width / 2 + focal * x / -z, height / 2 - focal * y / -z];
        };
        for (const body of ['earth', 'moon'] as const) {
          const [x, y] = onScreen(bodyPosition(body, t));
          const radius = 14;
          expect(x).toBeGreaterThan(radius);
          expect(x).toBeLessThan(width - radius);
          expect(y).toBeGreaterThan(72 + radius);
          expect(y).toBeLessThan(height - 112 - radius);
          expect(x + radius < inset.x || y + radius < insetTop).toBe(true);
        }
      }
    });
  it('goes back to true sizes afterwards, but keeps a size the visitor chose', () => {
    const state: SimState = { ...defaultState(), layout: 'inset', bodyScale: 10 };
    expect(withoutEnlargement(state)).toEqual({ bodyScale: 1 });
    expect(withoutEnlargement({ ...state, bodyScale: 40 })).toEqual({});
  });
});

describe('leaving an event', () => {
  const to: Destination = { timeMs: Date.UTC(2027, 7, 2, 10), view: EARTH_AND_MOON };
  const there: SimState = { ...defaultState(), timeMs: to.timeMs, panes: [{ id: 'main', view: to.view }] };
  it('is another time, another subject or another arrangement, not turning the camera', () => {
    expect(hasLeft(there, to)).toBe(false);
    expect(hasLeft({ ...there, panes: [{ id: 'main', view: { ...EARTH_AND_MOON, azimuthDeg: 5 } }] }, to)).toBe(false);
    expect(hasLeft({ ...there, timeMs: to.timeMs + 3 * DAY }, to)).toBe(true);
    expect(hasLeft({ ...there, panes: [{ id: 'main', view: { ...EARTH_AND_MOON, target: 'mars' } }] }, to)).toBe(true);
    expect(hasLeft({ ...there, layout: 'columns' }, to)).toBe(true);
  });
});
