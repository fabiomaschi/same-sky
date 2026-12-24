/**
 * What a step talks about must be in the picture, not cut off and not behind another pane or a
 * title. The camera, the pane layout and the field of view are pure functions, so this needs no
 * browser: the steps are projected at the sizes that the sky really has while a tour runs.
 */
import { describe, expect, test } from 'vitest';
import { apparentSunPosition } from '../../src/render/apparent';
import { BODIES, bodyPosition } from '../../src/astro';
import { defaultState } from '../../src/core/store';
import type { SimState, Vec3 } from '../../src/core/types';
import { add, length, normalize, scale, sub } from '../../src/core/vec';
import { cameraPose, paneRects } from '../../src/render';
import { project } from '../../src/render/labels';
import { paneAt } from '../../src/render/panes';
import { verticalFov } from '../../src/render/view3d';
import { TOURS } from '../../src/tours';
import { resolveStep } from '../../src/tours/resolve';

/** Size of #view beside the card (or above it, on a phone) for common window sizes. */
const SCREENS = [
  { window: '1280x720', width: 900, height: 618 },
  { window: '1366x768', width: 986, height: 666 },
  { window: '390x844', width: 390, height: 365 },
] as const;
/** Pane titles take up to two lines at the top. */
const TITLE_PX = 56;
const HOUR_MS = 3_600_000;

type Screen = (typeof SCREENS)[number];

function resolved(tourId: string, index: number) {
  const state = resolveStep(TOURS.find((t) => t.id === tourId)!, index, defaultState());
  return { ...state, endMs: state.stopAtMs ?? state.timeMs };
}
const indexOf = (tourId: string, title: string): number => {
  const index = TOURS.find((t) => t.id === tourId)!.steps.findIndex((s) => s.title === title);
  if (index < 0) throw new Error(`No step "${title}" in ${tourId}`);
  return index;
};

/** Where a point in space lands on the picture of one pane, and how many pixels one radian is there. */
function onScreen(state: Pick<SimState, 'layout' | 'panes'>, pane: number, screen: Screen, timeMs: number, pointKm: Vec3) {
  const rects = paneRects(state.layout, state.panes.length, screen.width, screen.height);
  const rect = rects[pane]!, { view } = state.panes[pane]!;
  const pose = cameraPose(view, timeMs);
  const fovDeg = verticalFov(view, pose.fovDeg, rect.width / rect.height);
  const offset = sub(pointKm, pose.positionKm);
  const at = project({ rect, orientation: pose.orientation, fovDeg }, normalize(offset));
  if (!at) throw new Error('Behind the camera');
  const pxPerRadian = rect.height / 2 / Math.tan((fovDeg * Math.PI) / 360);
  return { x: at[0], y: at[1], rects, rect, distanceKm: length(offset), pxPerRadian };
}

/** A round body, with its whole disc, belongs to this pane and nothing covers it. */
function expectClear(state: ReturnType<typeof resolved>, pane: number, screen: Screen, timeMs: number, body: 'earth' | 'moon'): void {
  const { x, y, rects, rect, distanceKm, pxPerRadian } = onScreen(state, pane, screen, timeMs, bodyPosition(body, timeMs));
  const radius = (BODIES[body].radiusKm * state.bodyScale / distanceKm) * pxPerRadian;
  const when = `${body} at ${new Date(timeMs).toISOString()}`;
  for (const [cornerX, cornerY] of [[x - radius, y], [x + radius, y], [x, y - radius], [x, y + radius]] as const) {
    expect(paneAt(rects, cornerX, cornerY), when).toBe(pane);
  }
  expect(y - radius, when).toBeGreaterThan(rect.y + TITLE_PX);
}

describe.each(SCREENS)('at $window', (screen) => {
  const first = indexOf('moon-phases', 'One month, seen from above');
  const last = indexOf('moon-phases', 'It is not the shadow of the Earth');
  const steps = Array.from({ length: last - first + 1 }, (_, i) => first + i);

  test.each(steps)('the Moon stays in the picture for the whole orbit, moon-phases step %i', (index) => {
    const state = resolved('moon-phases', index);
    for (let t = state.timeMs; t < state.endMs; t += 6 * HOUR_MS) expectClear(state, 0, screen, t, 'moon');
    expectClear(state, 0, screen, state.endMs, 'moon');
    expectClear(state, 0, screen, state.endMs, 'earth');
  });

  test('the shadow of the Earth is visible out to the orbit of the Moon', () => {
    const state = resolved('moon-phases', last);
    const earth = bodyPosition('earth', state.endMs);
    const awayFromSun = normalize(sub(earth, apparentSunPosition('earth', state.endMs)));
    for (const km of [100_000, 200_000, 300_000, 384_400]) {
      const { x, y, rects } = onScreen(state, 0, screen, state.endMs, add(earth, scale(awayFromSun, km)));
      expect(paneAt(rects, x, y), `${km} km`).toBe(0);
    }
  });

  test('the New Moon that misses: the Moon, the end of its shadow above the Earth, and the Earth', () => {
    const state = resolved('eclipses', indexOf('eclipses', 'Why not every month?'));
    const moon = bodyPosition('moon', state.endMs), earth = bodyPosition('earth', state.endMs);
    for (const pane of [0, 1]) for (const body of ['moon', 'earth'] as const) expectClear(state, pane, screen, state.endMs, body);
    const awayFromSun = normalize(sub(moon, apparentSunPosition('moon', state.endMs)));
    const shadow = onScreen(state, 0, screen, state.endMs, add(moon, scale(awayFromSun, length(sub(earth, moon)))));
    expect(paneAt(shadow.rects, shadow.x, shadow.y)).toBe(0);
    expect(onScreen(state, 0, screen, state.endMs, earth).y - shadow.y).toBeGreaterThan(20);
  });

  test('the midday Sun of Paris and Cape Town is below the pane titles', () => {
    const state = resolved('seasons', indexOf('seasons', 'The same midday, north and south'));
    for (const pane of [0, 1]) {
      const { x, y, rects, rect } = onScreen(state, pane, screen, state.endMs, apparentSunPosition('earth', state.endMs));
      expect(paneAt(rects, x, y)).toBe(pane);
      expect(y).toBeGreaterThan(rect.y + TITLE_PX);
    }
  });
});
